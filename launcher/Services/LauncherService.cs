using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;

namespace PirrorismLauncher.Services;

public enum LaunchMode
{
    None,
    Dev,
    Preview,
    AdminOnly,
}

public sealed record ServiceStatus(
    bool AdminRunning,
    int? AdminPort,
    bool SiteRunning,
    int? SitePort,
    LaunchMode Mode,
    bool Busy,
    string BusyText)
{
    public string? FrontUrl => SiteRunning && SitePort is int p ? $"http://127.0.0.1:{p}/" : null;

    public string? AdminUrl => AdminRunning && AdminPort is int p ? $"http://127.0.0.1:{p}/" : null;
}

/// <summary>把 start-blog.bat 的全部逻辑用进程管理重写：探测 Node、装依赖、起后台、起站点、构建预览、开浏览器。</summary>
public sealed class LauncherService
{
    private static readonly Lazy<LauncherService> LazyInstance = new(() => new LauncherService());

    public static LauncherService Instance => LazyInstance.Value;

    private static readonly Regex AnsiRegex = new(@"\x1B\[[0-9;?]*[ -/]*[@-~]", RegexOptions.Compiled);

    private readonly object _gate = new();
    private readonly CancellationTokenSource _lifetime = new();

    private Process? _adminProcess;
    private Process? _siteProcess;
    private int? _adminPort;
    private int? _sitePort;
    private LaunchMode _mode = LaunchMode.None;
    private bool _busy;
    private string _busyText = string.Empty;

    /// <summary>后台是本进程启动的（true）还是复用别人已经在跑的（false）。</summary>
    private bool _adminOwned;

    public AppSettings Settings { get; private set; } = AppSettings.Load();

    public NodeInfo? Node { get; private set; }

    /// <summary>探测 Node 的详细过程，展示在设置页，方便排查。</summary>
    public string NodeReport { get; private set; } = "尚未检测。";

    public event Action<string>? LogReceived;

    public event Action<ServiceStatus>? StatusChanged;

    /// <summary>
    /// 日志历史。页面会随导航重建，日志不能只留在页面里，
    /// 否则去「设置」再回来就空了；这里保留最近若干行，新页面挂载时回放。
    /// </summary>
    private readonly List<string> _logHistory = new();
    private const int MaxLogHistory = 600;

    public IReadOnlyList<string> LogHistory
    {
        get
        {
            lock (_logHistory)
            {
                return _logHistory.ToArray();
            }
        }
    }

    public ServiceStatus Status => new(
        AdminRunning: _adminPort is int ap && (_adminOwned ? IsAlive(_adminProcess) : NetPorts.IsListening(ap)),
        AdminPort: _adminPort,
        SiteRunning: IsAlive(_siteProcess) && _sitePort is not null,
        SitePort: _sitePort,
        Mode: _mode,
        Busy: _busy,
        BusyText: _busyText);

    // ------------------------------------------------------------------ 日志

    private void Log(string message)
    {
        var line = $"[{DateTime.Now:HH:mm:ss}] {message}";
        Emit(line);
    }

    private void Emit(string line)
    {
        lock (_logHistory)
        {
            _logHistory.Add(line);
            if (_logHistory.Count > MaxLogHistory)
            {
                _logHistory.RemoveRange(0, _logHistory.Count - MaxLogHistory);
            }
        }

        LogReceived?.Invoke(line);
    }

    private void PublishStatus() => StatusChanged?.Invoke(Status);

    private void SetBusy(bool busy, string text = "")
    {
        _busy = busy;
        _busyText = text;
        PublishStatus();
    }

    // ------------------------------------------------------------------ Node

    public NodeInfo? RefreshNode()
    {
        Node = NodeLocator.Locate(Settings.NodePath, out var report);
        NodeReport = report;
        if (Node is not null)
        {
            Log($"使用 {Node}");
        }
        else
        {
            Log($"未找到可用的 Node（需要 ≥ {NodeLocator.MinimumVersion}）");
        }

        return Node;
    }

    // ------------------------------------------------------------------ 启动入口

    public async Task<string?> StartAsync(LaunchMode mode)
    {
        if (_busy)
        {
            Log("上一步还没结束，请稍候。");
            return null;
        }

        if (!Settings.HasProject)
        {
            Log($"项目路径无效：{Settings.ProjectPath}");
            Log("请在“设置”里选择博客项目的根目录（应包含 package.json）。");
            return null;
        }

        try
        {
            SetBusy(true, mode switch
            {
                LaunchMode.Dev => "正在启动开发站点…",
                LaunchMode.Preview => "正在构建并预览…",
                LaunchMode.AdminOnly => "正在启动后台服务…",
                _ => "正在启动…",
            });

            if (Node is null && RefreshNode() is null)
            {
                return null;
            }

            await EnsureDependenciesAsync(_lifetime.Token);

            if (mode == LaunchMode.AdminOnly)
            {
                var adminPort = await EnsureAdminAsync(_lifetime.Token);
                if (adminPort is null)
                {
                    return null;
                }

                _mode = LaunchMode.AdminOnly;
                PublishStatus();
                return Status.AdminUrl;
            }

            var admin = await EnsureAdminAsync(_lifetime.Token);
            if (admin is null)
            {
                Log("后台服务没起来，站点仍会启动，但评论区接口不可用。");
            }

            _mode = mode;
            var started = mode == LaunchMode.Dev
                ? await StartDevSiteAsync(admin, _lifetime.Token)
                : await StartPreviewSiteAsync(admin, _lifetime.Token);

            return started ? Status.FrontUrl : null;
        }
        catch (OperationCanceledException)
        {
            Log("操作已取消。");
            return null;
        }
        catch (Exception ex)
        {
            Log($"出错：{ex.Message}");
            return null;
        }
        finally
        {
            SetBusy(false);
        }
    }

    // ------------------------------------------------------------------ 依赖

    private async Task EnsureDependenciesAsync(CancellationToken token)
    {
        if (File.Exists(Settings.AstroModulePath))
        {
            return;
        }

        Log("未检测到 node_modules/astro，先执行 npm install（首次会慢一些）…");
        var code = await RunNpmAsync("install", Settings.ProjectPath, null, TimeSpan.FromMinutes(15), token);
        if (code != 0)
        {
            Log($"npm install 退出码 {code}，如果站点起不来请手动检查依赖。");
        }
    }

    // ------------------------------------------------------------------ 后台

    private async Task<int?> EnsureAdminAsync(CancellationToken token)
    {
        // 已经在跑（本进程启动的，或上次遗留的）直接复用
        if (IsAlive(_adminProcess) && _adminPort is int running && await NetPorts.AdminAliveAsync(running, token))
        {
            _adminOwned = true;
            return running;
        }

        var basePort = Settings.AdminPort;

        if (await NetPorts.AdminAliveAsync(basePort, token))
        {
            Log($"后台服务已在 {basePort} 端口运行，直接复用。");
            _adminPort = basePort;
            _adminOwned = false;
            PublishStatus();
            return basePort;
        }

        int? port;
        if (NetPorts.IsFree(basePort))
        {
            port = basePort;
        }
        else
        {
            Log($"{basePort} 被占用，向后寻找空闲端口…");
            port = NetPorts.FirstFree(basePort + 1);
        }

        if (port is null)
        {
            Log($"从 {basePort} 起连续 30 个端口都被占用。");
            return null;
        }

        if (!File.Exists(Settings.AdminScriptPath))
        {
            Log($"找不到后台脚本：{Settings.AdminScriptPath}");
            return null;
        }

        Log($"启动后台服务（端口 {port}）…");
        _adminProcess = StartProcess(
            fileName: Node!.ExePath,
            arguments: "admin/server.mjs",
            workingDirectory: Settings.ProjectPath,
            extraEnv: new Dictionary<string, string> { ["ADMIN_PORT"] = port.Value.ToString() },
            label: "admin");

        if (_adminProcess is null)
        {
            return null;
        }

        var ok = await NetPorts.WaitUntilAsync(
            () => NetPorts.AdminAliveAsync(port.Value, token),
            TimeSpan.FromSeconds(30),
            TimeSpan.FromMilliseconds(700),
            token);

        if (!ok)
        {
            Log("后台服务 30 秒内没有响应 /api/comments/challenge，可能启动失败。");
            StopProcess(ref _adminProcess, "后台服务");
            return null;
        }

        _adminPort = port;
        _adminOwned = true;
        Log($"后台服务就绪：http://127.0.0.1:{port}/");
        PublishStatus();
        return port;
    }

    // ------------------------------------------------------------------ 站点

    private async Task<bool> StartDevSiteAsync(int? adminPort, CancellationToken token)
    {
        if (IsAlive(_siteProcess) && _sitePort is int existing && NetPorts.IsListening(existing))
        {
            Log($"站点已在 {existing} 端口运行。");
            return true;
        }

        // Astro 7 会记录正在运行的 dev 服务，残留一个就会直接拒绝启动。
        // 这里直接读 .astro\dev.json 回收进程并删掉注册文件，
        // 比 `astro dev stop`（要加载完整配置，实测 11s 起）快得多。
        ClearAstroRegistry("dev.json");
        await WaitPortReleaseAsync(Settings.DevPort, TimeSpan.FromSeconds(3), token);

        var port = PickSitePort(Settings.DevPort, adminPort);
        if (port is null)
        {
            Log($"从 {Settings.DevPort} 起没有可用端口。");
            return false;
        }

        var env = new Dictionary<string, string>();
        if (adminPort is int ap)
        {
            env["PUBLIC_COMMENTS_API"] = $"http://127.0.0.1:{ap}";
        }

        Log($"启动开发站点（端口 {port}）…");
        _siteProcess = StartProcess(
            fileName: "cmd.exe",
            arguments: $"/c npm run dev -- --port {port} --host 127.0.0.1",
            workingDirectory: Settings.ProjectPath,
            extraEnv: env,
            label: "dev",
            nodeOnPath: Node!.Directory);

        if (_siteProcess is null)
        {
            return false;
        }

        _sitePort = port;

        var ok = await NetPorts.WaitListeningAsync(port.Value, TimeSpan.FromSeconds(120), token);
        if (!ok)
        {
            Log("开发站点 120 秒内没有开始监听，请查看上面的日志。");
            StopProcess(ref _siteProcess, "开发站点");
            _sitePort = null;
            PublishStatus();
            return false;
        }

        Log($"开发站点就绪：http://127.0.0.1:{port}/");
        PublishStatus();
        return true;
    }

    private async Task<bool> StartPreviewSiteAsync(int? adminPort, CancellationToken token)
    {
        var env = new Dictionary<string, string>();
        if (adminPort is int ap)
        {
            env["PUBLIC_COMMENTS_API"] = $"http://127.0.0.1:{ap}";
        }

        Log("开始构建（含 Pagefind 索引）…");
        var buildCode = await RunNpmAsync("run build", Settings.ProjectPath, env, TimeSpan.FromMinutes(15), token);
        if (buildCode != 0)
        {
            Log($"构建失败（退出码 {buildCode}），请看上面的报错。");
            return false;
        }

        Log("构建完成。");

        // 清掉可能残留的 preview 注册信息，否则 astro 会报 “Another astro preview server is already running”
        ClearAstroRegistry("preview.json");

        var port = PickSitePort(Settings.PreviewPort, adminPort);
        if (port is null)
        {
            Log($"从 {Settings.PreviewPort} 起没有可用端口。");
            return false;
        }

        Log($"启动预览服务（端口 {port}）…");
        _siteProcess = StartProcess(
            fileName: "cmd.exe",
            arguments: $"/c npm run preview -- --port {port} --host 127.0.0.1",
            workingDirectory: Settings.ProjectPath,
            extraEnv: env,
            label: "preview",
            nodeOnPath: Node!.Directory);

        if (_siteProcess is null)
        {
            return false;
        }

        _sitePort = port;

        var ok = await NetPorts.WaitListeningAsync(port.Value, TimeSpan.FromSeconds(90), token);
        if (!ok)
        {
            Log("预览服务 90 秒内没有开始监听，请查看上面的日志。");
            StopProcess(ref _siteProcess, "预览服务");
            _sitePort = null;
            PublishStatus();
            return false;
        }

        Log($"预览站点就绪：http://127.0.0.1:{port}/");
        PublishStatus();
        return true;
    }

    /// <summary>
    /// 清理 Astro 的服务注册文件（.astro\dev.json / preview.json）：
    /// 先按里面的 pid 结束仍是 node 的残留进程，再删文件。比自己调 astro CLI 快一个数量级。
    /// </summary>
    private void ClearAstroRegistry(string fileName)
    {
        var path = System.IO.Path.Combine(Settings.ProjectPath, ".astro", fileName);
        if (!System.IO.File.Exists(path))
        {
            return;
        }

        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(System.IO.File.ReadAllText(path));
            if (doc.RootElement.TryGetProperty("pid", out var pidElement) && pidElement.TryGetInt32(out var pid) && pid > 0)
            {
                try
                {
                    using var process = System.Diagnostics.Process.GetProcessById(pid);
                    if (string.Equals(process.ProcessName, "node", StringComparison.OrdinalIgnoreCase))
                    {
                        process.Kill(entireProcessTree: true);
                        process.WaitForExit(3000);
                        Log($"已结束残留的 Astro 进程（pid {pid}）");
                    }
                }
                catch (ArgumentException)
                {
                    // pid 不存在，说明已经退出了
                }
            }
        }
        catch (Exception ex)
        {
            Log("读取 Astro 注册文件失败：" + ex.Message);
        }

        try
        {
            System.IO.File.Delete(path);
        }
        catch
        {
            // 删不掉就交给 start 时的报错提示，不阻塞流程
        }
    }

    /// <summary>等端口从“被占用”变成“可绑定”，用于 stop 之后立刻重启。</summary>
    private static async Task WaitPortReleaseAsync(int port, TimeSpan timeout, CancellationToken token)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        while (sw.Elapsed < timeout)
        {
            if (NetPorts.IsFree(port))
            {
                return;
            }

            try
            {
                await Task.Delay(250, token);
            }
            catch (OperationCanceledException)
            {
                return;
            }
        }
    }

    private int? PickSitePort(int basePort, int? adminPort)
    {
        for (var i = 0; i < 30; i++)
        {
            var candidate = basePort + i;
            if (candidate == adminPort)
            {
                continue;
            }

            if (NetPorts.IsFree(candidate))
            {
                return candidate;
            }
        }

        return null;
    }

    // ------------------------------------------------------------------ 进程

    private Process? StartProcess(
        string fileName,
        string arguments,
        string workingDirectory,
        Dictionary<string, string>? extraEnv,
        string label,
        string? nodeOnPath = null)
    {
        var psi = new ProcessStartInfo(fileName, arguments)
        {
            WorkingDirectory = workingDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };

        if (nodeOnPath is not null)
        {
            var path = psi.Environment.TryGetValue("PATH", out var current) && !string.IsNullOrEmpty(current)
                ? current
                : Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
            psi.Environment["PATH"] = nodeOnPath + Path.PathSeparator + path;
        }

        if (extraEnv is not null)
        {
            foreach (var (key, value) in extraEnv)
            {
                psi.Environment[key] = value;
            }
        }

        // 让 npm / astro 的输出不带颜色，日志更干净
        psi.Environment["NO_COLOR"] = "1";
        psi.Environment["FORCE_COLOR"] = "0";

        try
        {
            var process = new Process { StartInfo = psi, EnableRaisingEvents = true };
            process.OutputDataReceived += (_, e) => ForwardLog(label, e.Data);
            process.ErrorDataReceived += (_, e) => ForwardLog(label, e.Data);
            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            return process;
        }
        catch (Exception ex)
        {
            Log($"无法启动 {label}：{ex.Message}");
            return null;
        }
    }

    private void ForwardLog(string label, string? data)
    {
        if (string.IsNullOrWhiteSpace(data))
        {
            return;
        }

        var text = AnsiRegex.Replace(data, string.Empty).TrimEnd();
        if (text.Length == 0)
        {
            return;
        }

        Emit($"[{label}] {text}");
    }

    private async Task<int> RunNpmAsync(
        string arguments,
        string workingDirectory,
        Dictionary<string, string>? extraEnv,
        TimeSpan timeout,
        CancellationToken token,
        bool quiet = false)
    {
        var psi = new ProcessStartInfo("cmd.exe", $"/c npm {arguments}")
        {
            WorkingDirectory = workingDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };

        var nodeDir = Node?.Directory;
        if (nodeDir is not null)
        {
            var path = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
            psi.Environment["PATH"] = nodeDir + Path.PathSeparator + path;
        }

        if (extraEnv is not null)
        {
            foreach (var (key, value) in extraEnv)
            {
                psi.Environment[key] = value;
            }
        }

        psi.Environment["NO_COLOR"] = "1";
        psi.Environment["FORCE_COLOR"] = "0";

        using var process = new Process { StartInfo = psi, EnableRaisingEvents = true };
        process.OutputDataReceived += (_, e) =>
        {
            if (!quiet) ForwardLog("npm", e.Data);
        };
        process.ErrorDataReceived += (_, e) =>
        {
            if (!quiet) ForwardLog("npm", e.Data);
        };

        process.Start();
        process.BeginOutputReadLine();
        process.BeginErrorReadLine();

        using var timeoutCts = new CancellationTokenSource(timeout);
        using var linked = CancellationTokenSource.CreateLinkedTokenSource(token, timeoutCts.Token);

        try
        {
            await process.WaitForExitAsync(linked.Token);
        }
        catch (OperationCanceledException)
        {
            try { process.Kill(true); } catch { }
            throw;
        }

        return process.ExitCode;
    }

    private static bool IsAlive(Process? process)
    {
        try
        {
            return process is not null && !process.HasExited;
        }
        catch
        {
            return false;
        }
    }

    private void StopProcess(ref Process? process, string label)
    {
        if (process is null)
        {
            return;
        }

        try
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
                process.WaitForExit(4000);
            }
        }
        catch
        {
            // 已经退出或不允许结束
        }
        finally
        {
            process.Dispose();
            process = null;
            Log($"已停止{label}。");
        }
    }

    public void StopAll()
    {
        StopProcess(ref _siteProcess, "站点");

        if (_adminOwned)
        {
            StopProcess(ref _adminProcess, "后台服务");
        }
        else if (_adminPort is int externalPort && NetPorts.IsListening(externalPort))
        {
            Log($"后台服务（{externalPort}）不是这个窗口启动的，没有结束它。");
        }

        _sitePort = null;
        _adminPort = null;
        _adminOwned = false;
        _mode = LaunchMode.None;
        PublishStatus();
    }

    public void StopSite()
    {
        StopProcess(ref _siteProcess, "站点");
        _sitePort = null;
        if (_mode is LaunchMode.Dev or LaunchMode.Preview)
        {
            _mode = LaunchMode.AdminOnly;
        }

        PublishStatus();
    }

    /// <summary>打开外部程序（VS Code / IDEA / 资源管理器 / 浏览器）。</summary>
    public void OpenExternal(string target, string? arguments = null)
    {
        try
        {
            if (arguments is null && (target.StartsWith("http", StringComparison.OrdinalIgnoreCase) || Directory.Exists(target)))
            {
                Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
                return;
            }

            if (!File.Exists(target))
            {
                Log($"找不到：{target}");
                return;
            }

            var psi = new ProcessStartInfo(target) { UseShellExecute = true };
            if (arguments is not null)
            {
                psi.Arguments = arguments;
            }

            Process.Start(psi);
        }
        catch (Exception ex)
        {
            Log($"打开 {Path.GetFileName(target)} 失败：{ex.Message}");
        }
    }

    public void ApplySettings(AppSettings settings)
    {
        Settings.CopyFrom(settings);
        Settings.Save();
        Node = null;
        NodeReport = "设置已更新，可重新检测。";
        Log("设置已保存。");
    }
}
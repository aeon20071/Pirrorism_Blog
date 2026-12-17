using System;
using System.Text;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using Microsoft.UI.Xaml.Navigation;
using PirrorismLauncher.Services;

namespace PirrorismLauncher.Views;

public sealed partial class LaunchPage : Page
{
    private const int MaxLogLines = 800;

    private readonly LauncherService _service = LauncherService.Instance;
    private readonly StringBuilder _log = new();
    private int _logLines;
    private bool _attached;

    public LaunchPage()
    {
        InitializeComponent();
    }

    private void Attach()
    {
        if (_attached)
        {
            return;
        }

        _service.LogReceived += OnLogReceived;
        _service.StatusChanged += OnStatusChanged;
        _attached = true;

        // 页面是随导航重建的，先把服务里保留的历史日志回放一遍
        foreach (var line in _service.LogHistory)
        {
            AppendLog(line);
        }

        RenderStatus(_service.Status);

        if (_service.Node is null)
        {
            // 探测 Node 要连着跑几次 node -v，放后台线程，别卡住首屏
            _ = System.Threading.Tasks.Task.Run(() =>
            {
                _service.RefreshNode();
                DispatcherQueue.TryEnqueue(() => RenderStatus(_service.Status));
            });
        }
    }

    private void Detach()
    {
        if (!_attached)
        {
            return;
        }

        _service.LogReceived -= OnLogReceived;
        _service.StatusChanged -= OnStatusChanged;
        _attached = false;
    }

    protected override void OnNavigatedTo(NavigationEventArgs e)
    {
        base.OnNavigatedTo(e);
        Attach();
    }

    protected override void OnNavigatedFrom(NavigationEventArgs e)
    {
        base.OnNavigatedFrom(e);
        Detach();
    }

    // ------------------------------------------------------------------ 日志

    private void OnLogReceived(string line)
    {
        DispatcherQueue.TryEnqueue(() => AppendLog(line));
    }

    private void AppendLog(string line)
    {
        _log.AppendLine(line);
        _logLines++;

        if (_logLines > MaxLogLines)
        {
            var text = _log.ToString();
            var cut = text.Length - text.Length / 2;
            var nextBreak = text.IndexOf('\n', cut);
            _log.Clear();
            _log.Append(nextBreak > 0 ? text.Substring(nextBreak + 1) : text);
            _logLines = _log.ToString().Split('\n').Length;
        }

        LogBox.Text = _log.ToString();
        LogBox.SelectionStart = LogBox.Text.Length;
        LogBox.SelectionLength = 0;
    }

    // ------------------------------------------------------------------ 状态

    private void OnStatusChanged(ServiceStatus status)
    {
        DispatcherQueue.TryEnqueue(() => RenderStatus(status));
    }

    private void RenderStatus(ServiceStatus status)
    {
        BusyRing.IsActive = status.Busy;
        BusyRing.Visibility = status.Busy ? Visibility.Visible : Visibility.Collapsed;
        StopButton.IsEnabled = (status.AdminRunning || status.SiteRunning) && !status.Busy;

        FrontLink.Visibility = status.FrontUrl is null ? Visibility.Collapsed : Visibility.Visible;
        AdminLink.Visibility = status.AdminUrl is null ? Visibility.Collapsed : Visibility.Visible;

        if (status.Busy)
        {
            StatusDot.Fill = (Brush)Application.Current.Resources["SystemFillColorAttentionBrush"];
            StatusTitle.Text = "处理中";
            StatusDetail.Text = string.IsNullOrEmpty(status.BusyText) ? "正在启动…" : status.BusyText;
            return;
        }

        switch (status.Mode)
        {
            case LaunchMode.Dev when status.FrontUrl is not null:
                StatusDot.Fill = (Brush)Application.Current.Resources["SystemFillColorSuccessBrush"];
                StatusTitle.Text = "开发站点运行中";
                StatusDetail.Text = $"前台 {status.FrontUrl}　·　后台 {status.AdminUrl ?? "未启动"}";
                break;

            case LaunchMode.Preview when status.FrontUrl is not null:
                StatusDot.Fill = (Brush)Application.Current.Resources["SystemFillColorSuccessBrush"];
                StatusTitle.Text = "预览站点运行中";
                StatusDetail.Text = $"前台 {status.FrontUrl}　·　后台 {status.AdminUrl ?? "未启动"}";
                break;

            case LaunchMode.AdminOnly when status.AdminUrl is not null:
                StatusDot.Fill = (Brush)Application.Current.Resources["SystemFillColorSuccessBrush"];
                StatusTitle.Text = "后台服务运行中";
                StatusDetail.Text = $"后台 {status.AdminUrl}";
                break;

            default:
                StatusDot.Fill = (Brush)Application.Current.Resources["SystemFillColorNeutralBrush"];
                StatusTitle.Text = "未运行";
                StatusDetail.Text = "选一个模式开始，日志会显示在下面。";
                break;
        }
    }

    // ------------------------------------------------------------------ 操作

    private async void OnStartDev(object sender, RoutedEventArgs e) => await LaunchAsync(LaunchMode.Dev);

    private async void OnStartPreview(object sender, RoutedEventArgs e) => await LaunchAsync(LaunchMode.Preview);

    private async void OnStartAdmin(object sender, RoutedEventArgs e) => await LaunchAsync(LaunchMode.AdminOnly);

    private async System.Threading.Tasks.Task LaunchAsync(LaunchMode mode)
    {
        Notice.IsOpen = false;

        if (!_service.Settings.HasProject)
        {
            ShowNotice("项目路径不对，请到“设置”里指定博客根目录。", InfoBarSeverity.Error);
            return;
        }

        var url = await _service.StartAsync(mode);

        if (url is null)
        {
            ShowNotice("没启动成功，请看下面日志里的报错。", InfoBarSeverity.Error);
            return;
        }

        if (_service.Settings.AutoOpenBrowser)
        {
            NetPorts.OpenUrl(url);

            if (mode != LaunchMode.AdminOnly && _service.Status.AdminUrl is string adminUrl)
            {
                NetPorts.OpenUrl(adminUrl);
            }
        }

        ShowNotice(mode switch
        {
            LaunchMode.Dev => "开发站点已就绪。",
            LaunchMode.Preview => "构建完成，预览站点已就绪。",
            _ => "后台服务已就绪。",
        }, InfoBarSeverity.Success);
    }

    private void ShowNotice(string message, InfoBarSeverity severity)
    {
        Notice.Severity = severity;
        Notice.Message = message;
        Notice.IsOpen = true;
    }

    private void OnStopAll(object sender, RoutedEventArgs e)
    {
        _service.StopAll();
        ShowNotice("已停止全部服务。", InfoBarSeverity.Informational);
    }

    private void OnOpenSite(object sender, RoutedEventArgs e)
    {
        if (_service.Status.FrontUrl is string url)
        {
            NetPorts.OpenUrl(url);
            return;
        }

        ShowNotice("站点还没启动。", InfoBarSeverity.Warning);
    }

    private void OnOpenAdmin(object sender, RoutedEventArgs e)
    {
        if (_service.Status.AdminUrl is string url)
        {
            NetPorts.OpenUrl(url);
            return;
        }

        ShowNotice("后台还没启动。", InfoBarSeverity.Warning);
    }

    private void OnOpenCode(object sender, RoutedEventArgs e)
    {
        var path = _service.Settings.VSCodePath;
        if (!System.IO.File.Exists(path))
        {
            ShowNotice($"找不到 VS Code：{path}，可在“设置”里修改路径。", InfoBarSeverity.Warning);
            return;
        }

        _service.OpenExternal(path, $"\"{_service.Settings.ProjectPath}\"");
    }

    private void OnOpenIdea(object sender, RoutedEventArgs e)
    {
        var path = _service.Settings.IdeaPath;
        if (!System.IO.File.Exists(path))
        {
            ShowNotice($"找不到 IDEA：{path}，可在“设置”里修改路径。", InfoBarSeverity.Warning);
            return;
        }

        _service.OpenExternal(path, $"\"{_service.Settings.ProjectPath}\"");
    }

    private void OnOpenFolder(object sender, RoutedEventArgs e)
    {
        if (!System.IO.Directory.Exists(_service.Settings.ProjectPath))
        {
            ShowNotice("项目目录不存在，请到“设置”里改。", InfoBarSeverity.Warning);
            return;
        }

        _service.OpenExternal(_service.Settings.ProjectPath);
    }

    // ------------------------------------------------------------------ 卡片悬停

    private void OnCardPointerEntered(object sender, Microsoft.UI.Xaml.Input.PointerRoutedEventArgs e)
    {
        if (sender is Border card)
        {
            card.Background = (Brush)Application.Current.Resources["CardBackgroundFillColorSecondaryBrush"];
        }
    }

    private void OnCardPointerExited(object sender, Microsoft.UI.Xaml.Input.PointerRoutedEventArgs e)
    {
        if (sender is Border card)
        {
            card.Background = (Brush)Application.Current.Resources["CardBackgroundFillColorDefaultBrush"];
        }
    }
}
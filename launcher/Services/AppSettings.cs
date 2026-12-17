using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PirrorismLauncher.Services;

/// <summary>启动器的可持久化设置，存放在 %LOCALAPPDATA%\PirrorismLauncher\settings.json。</summary>
public sealed class AppSettings
{
    public string ProjectPath { get; set; } = @"X:\Coder\Java\Pirrorism_Blog";

    /// <summary>手动指定的 node.exe 路径，为空时自动探测。</summary>
    public string? NodePath { get; set; }

    public int DevPort { get; set; } = 4321;

    public int PreviewPort { get; set; } = 4331;

    public int AdminPort { get; set; } = 4322;

    public string VSCodePath { get; set; } = @"X:\Programs\Microsoft\Microsoft VS Code\bin\code.cmd";

    public string IdeaPath { get; set; } = @"X:\Programs\JetBrains\IntelliJ IDEA 2025.2.1\bin\idea64.exe";

    /// <summary>服务就绪后自动用默认浏览器打开页面。</summary>
    public bool AutoOpenBrowser { get; set; } = true;

    // ---------- 持久化 ----------

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.Never,
    };

    public static string SettingsDirectory =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PirrorismLauncher");

    public static string SettingsFile => Path.Combine(SettingsDirectory, "settings.json");

    public static AppSettings Load()
    {
        try
        {
            if (File.Exists(SettingsFile))
            {
                var json = File.ReadAllText(SettingsFile);
                var loaded = JsonSerializer.Deserialize<AppSettings>(json, JsonOptions);
                if (loaded is not null)
                {
                    return loaded;
                }
            }
        }
        catch
        {
            // 设置文件损坏时退回默认值，不阻断启动。
        }

        return new AppSettings();
    }

    public void Save()
    {
        try
        {
            Directory.CreateDirectory(SettingsDirectory);
            File.WriteAllText(SettingsFile, JsonSerializer.Serialize(this, JsonOptions));
        }
        catch
        {
            // 忽略写入失败（例如目录只读），不影响本次会话。
        }
    }

    public AppSettings Clone() => (AppSettings)MemberwiseClone();

    public void CopyFrom(AppSettings other)
    {
        ProjectPath = other.ProjectPath;
        NodePath = other.NodePath;
        DevPort = other.DevPort;
        PreviewPort = other.PreviewPort;
        AdminPort = other.AdminPort;
        VSCodePath = other.VSCodePath;
        IdeaPath = other.IdeaPath;
        AutoOpenBrowser = other.AutoOpenBrowser;
    }

    // ---------- 派生值 ----------

    public string AdminScriptPath => Path.Combine(ProjectPath, "admin", "server.mjs");

    public string PackageJsonPath => Path.Combine(ProjectPath, "package.json");

    public string AstroModulePath => Path.Combine(ProjectPath, "node_modules", "astro", "package.json");

    public bool HasProject => Directory.Exists(ProjectPath) && File.Exists(PackageJsonPath);
}
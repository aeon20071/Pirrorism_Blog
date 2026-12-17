using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;

namespace PirrorismLauncher.Services;

public sealed record NodeInfo(string ExePath, Version Version)
{
    public string Directory => Path.GetDirectoryName(ExePath) ?? string.Empty;

    public string NpmPath => Path.Combine(Directory, "npm.cmd");

    public override string ToString() => $"Node {Version} · {ExePath}";
}

/// <summary>按 start-blog.bat 的顺序探测可用的 Node（要求 ≥ 22.23.4）。</summary>
public static class NodeLocator
{
    public static readonly Version MinimumVersion = new(22, 23, 4);

    public static NodeInfo? Locate(string? preferredPath, out string report)
    {
        var log = new List<string>();
        var candidates = new List<string>();

        if (!string.IsNullOrWhiteSpace(preferredPath))
        {
            candidates.Add(preferredPath!);
            log.Add($"设置中指定的 Node：{preferredPath}");
        }

        // 1) PATH
        var fromPath = SearchPath("node.exe");
        if (fromPath is not null)
        {
            candidates.Add(fromPath);
            log.Add($"PATH 中找到：{fromPath}");
        }

        // 2) 常见安装位置
        var programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        var programFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);

        foreach (var candidate in new[]
                 {
                     Path.Combine(programFiles, "nodejs", "node.exe"),
                     Path.Combine(programFilesX86, "nodejs", "node.exe"),
                     Path.Combine(localAppData, "Programs", "nodejs", "node.exe"),
                 })
        {
            if (File.Exists(candidate))
            {
                candidates.Add(candidate);
            }
        }

        // 3) WorkBuddy 自带的 Node（目录名形如 22.23.4-6，取版本最大者）
        var workBuddyRoot = Path.Combine(userProfile, ".workbuddy", "binaries", "node", "versions");
        foreach (var dir in EnumerateVersionDirectories(workBuddyRoot))
        {
            var exe = Path.Combine(dir, "node.exe");
            if (File.Exists(exe))
            {
                candidates.Add(exe);
            }
        }

        // 4) nvm for Windows
        var nvmRoot = Path.Combine(appData, "nvm");
        foreach (var dir in EnumerateVersionDirectories(nvmRoot))
        {
            var exe = Path.Combine(dir, "node.exe");
            if (File.Exists(exe))
            {
                candidates.Add(exe);
            }
        }

        NodeInfo? best = null;
        foreach (var exe in candidates.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var version = ReadVersion(exe);
            if (version is null)
            {
                log.Add($"跳过（无法读取版本）：{exe}");
                continue;
            }

            if (version < MinimumVersion)
            {
                log.Add($"跳过（{version} 低于 {MinimumVersion}）：{exe}");
                continue;
            }

            var info = new NodeInfo(exe, version);
            if (best is null || version > best.Version)
            {
                best = info;
            }

            log.Add($"可用：{info}");
        }

        if (best is null)
        {
            log.Add($"没有找到 ≥ {MinimumVersion} 的 Node。请安装 Node 22.23.4 或更新版本，或在“设置”里手动指定 node.exe。");
        }

        report = string.Join(Environment.NewLine, log);
        return best;
    }

    private static IEnumerable<string> EnumerateVersionDirectories(string root)
    {
        if (!Directory.Exists(root))
        {
            yield break;
        }

        string[] dirs;
        try
        {
            dirs = Directory.GetDirectories(root);
        }
        catch
        {
            yield break;
        }

        // 目录名以版本号开头，按版本号从大到小排序
        foreach (var dir in dirs
                     .Select(d => (Dir: d, Version: ParseVersionPrefix(Path.GetFileName(d))))
                     .Where(x => x.Version is not null)
                     .OrderByDescending(x => x.Version)
                     .Select(x => x.Dir))
        {
            yield return dir;
        }
    }

    private static Version? ParseVersionPrefix(string name)
    {
        var match = Regex.Match(name, @"^(\d+)\.(\d+)\.(\d+)");
        if (!match.Success)
        {
            return null;
        }

        return new Version(
            int.Parse(match.Groups[1].Value),
            int.Parse(match.Groups[2].Value),
            int.Parse(match.Groups[3].Value));
    }

    private static string? SearchPath(string fileName)
    {
        var paths = (Environment.GetEnvironmentVariable("PATH") ?? string.Empty)
            .Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries);

        foreach (var raw in paths)
        {
            try
            {
                var candidate = Path.Combine(raw.Trim('"'), fileName);
                if (File.Exists(candidate))
                {
                    return candidate;
                }
            }
            catch
            {
                // 路径非法则忽略
            }
        }

        return null;
    }

    public static Version? ReadVersion(string exePath)
    {
        try
        {
            var psi = new ProcessStartInfo(exePath, "-v")
            {
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            };

            using var process = Process.Start(psi);
            if (process is null)
            {
                return null;
            }

            var output = process.StandardOutput.ReadToEnd();
            if (!process.WaitForExit(8000))
            {
                try { process.Kill(true); } catch { }
                return null;
            }

            var match = Regex.Match(output, @"v?(\d+)\.(\d+)\.(\d+)");
            if (!match.Success)
            {
                return null;
            }

            return new Version(
                int.Parse(match.Groups[1].Value),
                int.Parse(match.Groups[2].Value),
                int.Parse(match.Groups[3].Value));
        }
        catch
        {
            return null;
        }
    }
}
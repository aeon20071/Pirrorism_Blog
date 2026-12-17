using System;
using System.IO;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Navigation;
using PirrorismLauncher.Services;
using Windows.Storage.Pickers;

namespace PirrorismLauncher.Views;

public sealed partial class SettingsPage : Page
{
    private readonly LauncherService _service = LauncherService.Instance;

    public SettingsPage()
    {
        InitializeComponent();
    }

    protected override void OnNavigatedTo(NavigationEventArgs e)
    {
        base.OnNavigatedTo(e);
        LoadFromSettings();
        UpdateNodeHint();
    }

    private void LoadFromSettings()
    {
        var settings = _service.Settings;
        ProjectBox.Text = settings.ProjectPath;
        NodeBox.Text = settings.NodePath ?? string.Empty;
        DevPortBox.Value = settings.DevPort;
        PreviewPortBox.Value = settings.PreviewPort;
        AdminPortBox.Value = settings.AdminPort;
        CodeBox.Text = settings.VSCodePath;
        IdeaBox.Text = settings.IdeaPath;
        AutoOpenSwitch.IsOn = settings.AutoOpenBrowser;
        ValidateProject();
    }

    private void UpdateNodeHint()
    {
        NodeReportText.Text = _service.NodeReport;
        NodeHint.Text = _service.Node is null
            ? $"未找到可用的 Node（需要 ≥ {NodeLocator.MinimumVersion}）"
            : $"当前使用 {_service.Node.Version} · {_service.Node.ExePath}";
    }

    private void ValidateProject()
    {
        var path = ProjectBox.Text.Trim();
        if (!Directory.Exists(path))
        {
            ProjectHint.Text = "这个目录不存在。";
            return;
        }

        ProjectHint.Text = File.Exists(Path.Combine(path, "package.json"))
            ? "已识别到 package.json。"
            : "目录里没有 package.json，可能不是博客根目录。";
    }

    private void OnBrowseProject(object sender, RoutedEventArgs e)
    {
        _ = PickFolderAsync();
    }

    private async System.Threading.Tasks.Task PickFolderAsync()
    {
        try
        {
            var picker = new FolderPicker();
            picker.FileTypeFilter.Add("*");
            WinRT.Interop.InitializeWithWindow.Initialize(
                picker,
                WinRT.Interop.WindowNative.GetWindowHandle(App.MainWindow));

            var folder = await picker.PickSingleFolderAsync();
            if (folder is not null)
            {
                ProjectBox.Text = folder.Path;
                ValidateProject();
            }
        }
        catch (Exception ex)
        {
            ProjectHint.Text = $"无法打开选择器：{ex.Message}";
        }
    }

    private void OnBrowseNode(object sender, RoutedEventArgs e)
    {
        _ = PickFileAsync("node.exe", path => NodeBox.Text = path, null);
    }

    private void OnBrowseCode(object sender, RoutedEventArgs e)
    {
        _ = PickFileAsync("code.cmd", path => CodeBox.Text = path, null);
    }

    private void OnBrowseIdea(object sender, RoutedEventArgs e)
    {
        _ = PickFileAsync("idea64.exe", path => IdeaBox.Text = path, null);
    }

    private async System.Threading.Tasks.Task PickFileAsync(string filter, Action<string> apply, Action<string>? onError)
    {
        try
        {
            var picker = new FileOpenPicker();
            var extension = Path.GetExtension(filter);
            if (!string.IsNullOrEmpty(extension))
            {
                picker.FileTypeFilter.Add(extension);
            }

            picker.FileTypeFilter.Add("*");
            WinRT.Interop.InitializeWithWindow.Initialize(
                picker,
                WinRT.Interop.WindowNative.GetWindowHandle(App.MainWindow));

            var file = await picker.PickSingleFileAsync();
            if (file is not null)
            {
                apply(file.Path);
            }
        }
        catch (Exception ex)
        {
            onError?.Invoke(ex.Message);
        }
    }

    private void OnRecheckNode(object sender, RoutedEventArgs e)
    {
        // 让探测读取输入框里刚填的路径
        _service.Settings.NodePath = string.IsNullOrWhiteSpace(NodeBox.Text) ? null : NodeBox.Text.Trim();
        _service.RefreshNode();
        UpdateNodeHint();
    }

    private void OnSave(object sender, RoutedEventArgs e)
    {
        var draft = _service.Settings.Clone();
        draft.ProjectPath = ProjectBox.Text.Trim();
        draft.NodePath = string.IsNullOrWhiteSpace(NodeBox.Text) ? null : NodeBox.Text.Trim();
        draft.DevPort = (int)DevPortBox.Value;
        draft.PreviewPort = (int)PreviewPortBox.Value;
        draft.AdminPort = (int)AdminPortBox.Value;
        draft.VSCodePath = CodeBox.Text.Trim();
        draft.IdeaPath = IdeaBox.Text.Trim();
        draft.AutoOpenBrowser = AutoOpenSwitch.IsOn;

        _service.ApplySettings(draft);
        ValidateProject();
        UpdateNodeHint();
    }

    private void OnReset(object sender, RoutedEventArgs e)
    {
        var defaults = new AppSettings();
        ProjectBox.Text = defaults.ProjectPath;
        NodeBox.Text = string.Empty;
        DevPortBox.Value = defaults.DevPort;
        PreviewPortBox.Value = defaults.PreviewPort;
        AdminPortBox.Value = defaults.AdminPort;
        CodeBox.Text = defaults.VSCodePath;
        IdeaBox.Text = defaults.IdeaPath;
        AutoOpenSwitch.IsOn = defaults.AutoOpenBrowser;
        ValidateProject();
    }
}
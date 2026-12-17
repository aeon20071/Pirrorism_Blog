using System;
using Microsoft.UI;
using Microsoft.UI.Composition.SystemBackdrops;
using Microsoft.UI.Windowing;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using PirrorismLauncher.Services;
using PirrorismLauncher.Views;
using Windows.Graphics;

namespace PirrorismLauncher;

public sealed partial class MainWindow : Window
{
    private bool _allowClose;

    public MainWindow()
    {
        InitializeComponent();

        Title = "Pirrorism Blog 启动器";
        ExtendsContentIntoTitleBar = true;
        SetTitleBar(AppTitleBar);
        ConfigureTitleBarButtons();
        ApplyBackdrop();
        SizeWindow();

        ContentFrame.Navigate(typeof(LaunchPage));

        AppWindow.Closing += OnAppWindowClosing;
    }

    private void ApplyBackdrop()
    {
        try
        {
            if (MicaController.IsSupported())
            {
                // BaseAlt 的对比度更适合有小卡片的内容型界面
                SystemBackdrop = new MicaBackdrop { Kind = MicaKind.BaseAlt };
            }
            else
            {
                RootGrid.Background = (Brush)Application.Current.Resources["ApplicationPageBackgroundThemeBrush"];
            }
        }
        catch
        {
            RootGrid.Background = (Brush)Application.Current.Resources["ApplicationPageBackgroundThemeBrush"];
        }
    }

    private void ConfigureTitleBarButtons()
    {
        var titleBar = AppWindow.TitleBar;
        titleBar.ButtonBackgroundColor = Colors.Transparent;
        titleBar.ButtonInactiveBackgroundColor = Colors.Transparent;
        titleBar.ButtonHoverBackgroundColor = Windows.UI.Color.FromArgb(24, 255, 255, 255);
        titleBar.ButtonPressedBackgroundColor = Windows.UI.Color.FromArgb(36, 255, 255, 255);
    }

    private void SizeWindow()
    {
        try
        {
            // AppWindow 的尺寸是物理像素，按当前 DPI 换算成逻辑尺寸，否则高缩放下窗口会显得很挤
            var hwnd = WinRT.Interop.WindowNative.GetWindowHandle(this);
            var scale = GetDpiForWindow(hwnd) / 96.0;
            if (scale <= 0)
            {
                scale = 1.0;
            }

            var work = Microsoft.UI.Windowing.DisplayArea.GetFromWindowId(AppWindow.Id, Microsoft.UI.Windowing.DisplayAreaFallback.Primary).WorkArea;
            var width = (int)Math.Min(1040 * scale, work.Width - 80 * scale);
            var height = (int)Math.Min(800 * scale, work.Height - 60 * scale);

            AppWindow.ResizeClient(new SizeInt32(width, height));
            AppWindow.Move(new PointInt32(
                work.X + Math.Max(0, (work.Width - width - (int)(16 * scale)) / 2),
                work.Y + Math.Max(0, (work.Height - height - (int)(16 * scale)) / 2)));
        }
        catch
        {
            try
            {
                AppWindow.Resize(new SizeInt32(1400, 1000));
            }
            catch
            {
                // 尺寸调整失败不影响使用
            }
        }
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr hwnd);

    private void OnNavLaunchChecked(object sender, RoutedEventArgs e)
    {
        Navigate(typeof(LaunchPage));
    }

    private void OnNavSettingsChecked(object sender, RoutedEventArgs e)
    {
        Navigate(typeof(SettingsPage));
    }

    private void Navigate(Type page)
    {
        if (ContentFrame is null || ContentFrame.CurrentSourcePageType == page)
        {
            return;
        }

        ContentFrame.Navigate(page, null, new Microsoft.UI.Xaml.Media.Animation.EntranceNavigationTransitionInfo());
    }

    private bool _paneCollapsed;

    private void OnTogglePane(object sender, RoutedEventArgs e)
    {
        _paneCollapsed = !_paneCollapsed;
        ToolTipService.SetToolTip(PaneToggle, _paneCollapsed ? "展开侧栏" : "收起侧栏");
        PaneToggleIcon.Glyph = _paneCollapsed ? "\uE700" : "\uE76B";

        // 文字先消失再收宽度；展开时反过来，避免中途被裁切
        if (_paneCollapsed)
        {
            NavLaunchLabel.Visibility = Visibility.Collapsed;
            NavSettingsLabel.Visibility = Visibility.Collapsed;
            SideFoot.Visibility = Visibility.Collapsed;
            // 收起时把内边距收紧，图标才能落在 48 宽的正中间
            SideBar.Padding = new Thickness(6, 2, 6, 12);
            PaneToggle.Width = 36;
            PaneToggle.Height = 36;
            NavLaunch.Padding = new Thickness(10, 0, 10, 0);
            NavSettings.Padding = new Thickness(10, 0, 10, 0);
        }
        else
        {
            NavLaunchLabel.Visibility = Visibility.Visible;
            NavSettingsLabel.Visibility = Visibility.Visible;
            SideFoot.Visibility = Visibility.Visible;
            SideBar.Padding = new Thickness(8, 2, 8, 12);
            PaneToggle.Width = 40;
            PaneToggle.Height = 40;
            NavLaunch.Padding = new Thickness(14, 0, 14, 0);
            NavSettings.Padding = new Thickness(14, 0, 14, 0);
        }

        var ease = new Microsoft.UI.Xaml.Media.Animation.CubicEase
        {
            EasingMode = Microsoft.UI.Xaml.Media.Animation.EasingMode.EaseOut,
        };

        var width = new Microsoft.UI.Xaml.Media.Animation.DoubleAnimation
        {
            To = _paneCollapsed ? 48 : 216,
            Duration = TimeSpan.FromMilliseconds(200),
            EnableDependentAnimation = true,
            EasingFunction = ease,
        };
        Microsoft.UI.Xaml.Media.Animation.Storyboard.SetTarget(width, SideBar);
        Microsoft.UI.Xaml.Media.Animation.Storyboard.SetTargetProperty(width, "Width");

        var fade = new Microsoft.UI.Xaml.Media.Animation.DoubleAnimation
        {
            To = _paneCollapsed ? 0 : 1,
            Duration = TimeSpan.FromMilliseconds(_paneCollapsed ? 80 : 160),
            EnableDependentAnimation = true,
        };
        Microsoft.UI.Xaml.Media.Animation.Storyboard.SetTarget(fade, NavLaunchLabel);
        Microsoft.UI.Xaml.Media.Animation.Storyboard.SetTargetProperty(fade, "Opacity");

        var board = new Microsoft.UI.Xaml.Media.Animation.Storyboard();
        board.Children.Add(width);
        board.Children.Add(fade);
        board.Begin();
    }

    private async void OnAppWindowClosing(AppWindow sender, AppWindowClosingEventArgs args)
    {
        if (_allowClose)
        {
            return;
        }

        var service = LauncherService.Instance;
        var status = service.Status;
        if (!status.AdminRunning && !status.SiteRunning)
        {
            return;
        }

        args.Cancel = true;

        var dialog = new ContentDialog
        {
            XamlRoot = RootGrid.XamlRoot,
            Title = "还开着服务",
            Content = "关闭窗口会一并停止前台站点和后台服务。",
            PrimaryButtonText = "关闭并停止",
            CloseButtonText = "取消",
            DefaultButton = ContentDialogButton.Close,
        };

        var result = await dialog.ShowAsync();
        if (result == ContentDialogResult.Primary)
        {
            _allowClose = true;
            service.StopAll();
            Close();
        }
    }
}
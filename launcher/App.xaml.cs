using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.UI.Xaml;

namespace PirrorismLauncher;

public partial class App : Application
{
    public static Window? MainWindow { get; private set; }

    private Window? _window;

    public App()
    {
        InitializeComponent();

        UnhandledException += OnUnhandledException;
        AppDomain.CurrentDomain.UnhandledException += (_, e) => WriteCrash(e.ExceptionObject as Exception, "AppDomain");
        TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            WriteCrash(e.Exception, "TaskScheduler");
            e.SetObserved();
        };
    }

    protected override void OnLaunched(LaunchActivatedEventArgs args)
    {
        try
        {
            _window = new MainWindow();
            MainWindow = _window;
            _window.Activate();
        }
        catch (Exception ex)
        {
            WriteCrash(ex, "OnLaunched");
            throw;
        }
    }

    private void OnUnhandledException(object sender, Microsoft.UI.Xaml.UnhandledExceptionEventArgs e)
    {
        WriteCrash(e.Exception, "XamlUnhandled");
    }

    /// <summary>崩溃信息写到 %LOCALAPPDATA%\PirrorismLauncher\crash.log，方便排查无窗口的退出。</summary>
    internal static void WriteCrash(Exception? ex, string source)
    {
        try
        {
            Directory.CreateDirectory(Services.AppSettings.SettingsDirectory);
            var path = Path.Combine(Services.AppSettings.SettingsDirectory, "crash.log");
            File.AppendAllText(
                path,
                $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {source}{Environment.NewLine}{ex}{Environment.NewLine}{Environment.NewLine}");
        }
        catch
        {
            // 记录失败就算了，不掩盖原始异常
        }
    }
}
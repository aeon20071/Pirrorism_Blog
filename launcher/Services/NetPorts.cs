using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;

namespace PirrorismLauncher.Services;

public static class NetPorts
{
    private static readonly HttpClient Http = new()
    {
        Timeout = TimeSpan.FromSeconds(2.5),
    };

    /// <summary>端口是否可绑定（即当前没有被占用）。</summary>
    public static bool IsFree(int port)
    {
        try
        {
            var listener = new TcpListener(IPAddress.Loopback, port);
            listener.Start();
            listener.Stop();
            return true;
        }
        catch (SocketException)
        {
            return false;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>从 start 开始向后找第一个空闲端口，最多尝试 span 个。</summary>
    public static int? FirstFree(int start, int span = 30)
    {
        for (var i = 0; i < span; i++)
        {
            var port = start + i;
            if (port > 65535)
            {
                break;
            }

            if (IsFree(port))
            {
                return port;
            }
        }

        return null;
    }

    /// <summary>端口是否已经能建立 TCP 连接（服务已监听）。</summary>
    public static bool IsListening(int port)
    {
        try
        {
            using var client = new TcpClient();
            var task = client.ConnectAsync(IPAddress.Loopback, port);
            if (!task.Wait(700))
            {
                return false;
            }

            return client.Connected;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>后台服务是否已经在跑：/api/comments/challenge 返回 200。</summary>
    public static async Task<bool> AdminAliveAsync(int port, CancellationToken token = default)
    {
        try
        {
            using var response = await Http.GetAsync($"http://127.0.0.1:{port}/api/comments/challenge", token);
            return response.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>反复探测直到条件成立或超时。</summary>
    public static async Task<bool> WaitUntilAsync(
        Func<Task<bool>> probe,
        TimeSpan timeout,
        TimeSpan interval,
        CancellationToken token = default)
    {
        var deadline = Stopwatch.StartNew();
        while (deadline.Elapsed < timeout)
        {
            token.ThrowIfCancellationRequested();
            if (await probe())
            {
                return true;
            }

            try
            {
                await Task.Delay(interval, token);
            }
            catch (OperationCanceledException)
            {
                return false;
            }
        }

        return false;
    }

    public static Task<bool> WaitListeningAsync(int port, TimeSpan timeout, CancellationToken token = default) =>
        WaitUntilAsync(() => Task.FromResult(IsListening(port)), timeout, TimeSpan.FromMilliseconds(700), token);

    /// <summary>打开默认浏览器。</summary>
    public static void OpenUrl(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
            // 打开浏览器失败不影响服务运行
        }
    }
}
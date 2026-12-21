// 站点标识导出器
//
// 用法（在仓库根目录执行）：
//   dotnet run --project scripts/brand-icons -- <源图.png> [#0F6CBD]
//
// 源图要求：方形、单色或渐变标记，背景可以是透明也可以是纯白（会自动反推 alpha）。
// 输出：
//   public/brand/mark-white.png     白色标记（透明底，叠在品牌方块里用）
//   public/brand/icon-{16,32,48,180,192,512}.png   品牌色圆角方块 + 白色标记
//   public/favicon.ico              16–256 多尺寸
//   admin/ui/brand-mark.png         后台侧栏 / 登录卡的标记
//   admin/ui/brand-icon.png         后台标签页图标
//   launcher/Assets/app.ico         启动器 exe 图标
//   launcher/Assets/mark-tile.png   启动器标题栏的方块

using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

var source = args.Length > 0 ? args[0] : throw new ArgumentException("缺少源图路径");
var brand = args.Length > 1 ? ParseColor(args[1]) : Color.FromArgb(0x0F, 0x6C, 0xBD);
var root = FindRepoRoot();
Console.WriteLine($"源图 {source}");
Console.WriteLine($"品牌色 #{brand.R:X2}{brand.G:X2}{brand.B:X2}");

var master = BuildMaster(source);
Console.WriteLine($"母版 {master.Width}x{master.Height}");

var publicBrand = Path.Combine(root, "public", "brand");
Directory.CreateDirectory(publicBrand);
Directory.CreateDirectory(Path.Combine(root, "launcher", "Assets"));
Directory.CreateDirectory(Path.Combine(root, "admin", "ui"));

Save(Scale(master, 256), Path.Combine(publicBrand, "mark-white.png"));

foreach (var size in new[] { 16, 32, 48, 180, 192, 512 })
    Save(Tile(master, size, brand), Path.Combine(publicBrand, $"icon-{size}.png"));

var icoSizes = new[] { 16, 20, 24, 32, 40, 48, 64, 128, 256 };
var tiles = icoSizes.ToDictionary(s => s, s => Tile(master, s, brand));
WriteIco(tiles, Path.Combine(root, "public", "favicon.ico"));
WriteIco(tiles, Path.Combine(root, "launcher", "Assets", "app.ico"));
foreach (var tile in tiles.Values) tile.Dispose();

Save(Tile(master, 96, brand), Path.Combine(root, "launcher", "Assets", "mark-tile.png"));
Save(Scale(master, 96), Path.Combine(root, "admin", "ui", "brand-mark.png"));
Save(Tile(master, 64, brand), Path.Combine(root, "admin", "ui", "brand-icon.png"));

Console.WriteLine("完成");

// ---------- 导出 ----------

// 裁到标记外框、补成正方形，得到“白色标记 + 原始 alpha”的母版。
// 源图若是白底，用亮度反推 alpha；已带 alpha 的直接用。
static Bitmap BuildMaster(string path)
{
    using var src = new Bitmap(path);
    var rect = new Rectangle(0, 0, src.Width, src.Height);
    using var work = src.Clone(rect, PixelFormat.Format32bppArgb);

    bool opaque = src.PixelFormat is PixelFormat.Format24bppRgb or PixelFormat.Format32bppRgb
        || src.PixelFormat is PixelFormat.Format32bppArgb && HasOpaqueOnly(work);

    var data = work.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int stride = data.Stride, w = src.Width, h = src.Height;
    byte[] buf = new byte[stride * h];
    Marshal.Copy(data.Scan0, buf, 0, buf.Length);

    int minX = w, minY = h, maxX = -1, maxY = -1;
    for (int y = 0; y < h; y++)
    {
        int row = y * stride;
        for (int x = 0; x < w; x++)
        {
            int i = row + x * 4;
            double a = opaque
                ? Math.Clamp((255.0 - Math.Min(buf[i], Math.Min(buf[i + 1], buf[i + 2]))) / 205.0, 0, 1)
                : buf[i + 3] / 255.0;
            buf[i] = buf[i + 1] = buf[i + 2] = 255;
            buf[i + 3] = (byte)Math.Round(a * 255);
            if (a > 0.03)
            {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    Marshal.Copy(buf, 0, data.Scan0, buf.Length);
    work.UnlockBits(data);

    if (maxX < 0) throw new Exception("源图里没找到不透明/非白的像素，检查一下图对不对");

    int bw = maxX - minX + 1, bh = maxY - minY + 1, side = Math.Max(bw, bh);
    var canvas = new Bitmap(side, side, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(canvas))
    {
        g.Clear(Color.Transparent);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.CompositingQuality = CompositingQuality.HighQuality;
        g.DrawImage(work, new Rectangle((side - bw) / 2, (side - bh) / 2, bw, bh), new Rectangle(minX, minY, bw, bh), GraphicsUnit.Pixel);
    }
    return canvas;
}

static bool HasOpaqueOnly(Bitmap bmp)
{
    for (int y = 0; y < bmp.Height; y += 7)
        for (int x = 0; x < bmp.Width; x += 7)
            if (bmp.GetPixel(x, y).A < 250) return false;
    return true;
}

static Bitmap Scale(Bitmap master, int size)
{
    int supersample = size <= 56 ? 4 : 1;
    var big = DrawScaled(master, size * supersample);
    if (supersample == 1) return big;
    var small = DrawScaled(big, size);
    big.Dispose();
    return small;
}

static Bitmap DrawScaled(Bitmap src, int size)
{
    var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
    using var g = Graphics.FromImage(bmp);
    g.Clear(Color.Transparent);
    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
    g.CompositingQuality = CompositingQuality.HighQuality;
    g.SmoothingMode = SmoothingMode.AntiAlias;
    g.DrawImage(src, new Rectangle(0, 0, size, size));
    return bmp;
}

// 品牌色圆角方块 + 白色标记。标记占比按尺寸做光学修正：小图标留更多余量。
static Bitmap Tile(Bitmap master, int size, Color brand)
{
    var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
    using var g = Graphics.FromImage(bmp);
    g.Clear(Color.Transparent);
    g.SmoothingMode = SmoothingMode.AntiAlias;
    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
    g.CompositingQuality = CompositingQuality.HighQuality;

    using (var path = Rounded(new RectangleF(0, 0, size, size), Math.Max(2f, size * 0.225f)))
    using (var brush = new SolidBrush(brand))
        g.FillPath(brush, path);

    float ratio = size <= 24 ? 0.62f : size <= 48 ? 0.68f : 0.75f;
    int mark = Math.Max(6, (int)Math.Round(size * ratio));
    using var m = Scale(master, mark);
    g.DrawImage(m, new Rectangle((size - mark) / 2, (size - mark) / 2, mark, mark));
    return bmp;
}

static GraphicsPath Rounded(RectangleF r, float radius)
{
    var p = new GraphicsPath();
    float d = radius * 2;
    p.AddArc(r.X, r.Y, d, d, 180, 90);
    p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
    p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
    p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
    p.CloseFigure();
    return p;
}

static void Save(Bitmap bmp, string path)
{
    bmp.Save(path, ImageFormat.Png);
    Console.WriteLine($"{Path.GetRelativePath(FindRepoRoot(), path)}  {new FileInfo(path).Length} B");
}

// 多尺寸 ICO：≤64 用 32bpp BMP（兼容性最好），≥128 用 PNG 压缩
static void WriteIco(Dictionary<int, Bitmap> images, string path)
{
    var entries = images.OrderBy(k => k.Key)
        .Select(kv => (size: kv.Key, data: kv.Key <= 64 ? ToDib(kv.Value) : ToPng(kv.Value)))
        .ToList();

    using var fs = new FileStream(path, FileMode.Create, FileAccess.Write);
    using var bw = new BinaryWriter(fs);
    bw.Write((short)0);
    bw.Write((short)1);
    bw.Write((short)entries.Count);
    int offset = 6 + 16 * entries.Count;
    foreach (var (size, data) in entries)
    {
        bw.Write((byte)(size >= 256 ? 0 : size));
        bw.Write((byte)(size >= 256 ? 0 : size));
        bw.Write((byte)0);
        bw.Write((byte)0);
        bw.Write((short)1);
        bw.Write((short)32);
        bw.Write(data.Length);
        bw.Write(offset);
        offset += data.Length;
    }
    foreach (var (_, data) in entries) bw.Write(data);
    Console.WriteLine($"{Path.GetRelativePath(FindRepoRoot(), path)}  {new FileInfo(path).Length} B");
}

static byte[] ToPng(Bitmap bmp)
{
    using var ms = new MemoryStream();
    bmp.Save(ms, ImageFormat.Png);
    return ms.ToArray();
}

static byte[] ToDib(Bitmap bmp)
{
    int w = bmp.Width, h = bmp.Height;
    using var ms = new MemoryStream();
    using var bw = new BinaryWriter(ms);
    bw.Write(40);
    bw.Write(w);
    bw.Write(h * 2);
    bw.Write((short)1);
    bw.Write((short)32);
    bw.Write(0);
    bw.Write(w * h * 4);
    bw.Write(0);
    bw.Write(0);
    bw.Write(0);
    bw.Write(0);

    var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    byte[] px = new byte[w * h * 4];
    Marshal.Copy(data.Scan0, px, 0, px.Length);
    bmp.UnlockBits(data);

    int stride = w * 4;
    for (int y = h - 1; y >= 0; y--) bw.Write(px, y * stride, stride);
    bw.Write(new byte[((w + 31) / 32) * 4 * h]); // AND 掩码
    bw.Flush();
    return ms.ToArray();
}

static Color ParseColor(string hex)
{
    var v = hex.TrimStart('#');
    return Color.FromArgb(
        Convert.ToInt32(v[..2], 16),
        Convert.ToInt32(v[2..4], 16),
        Convert.ToInt32(v[4..6], 16));
}

// 从当前目录往上找 astro.config.mjs，定位仓库根
static string FindRepoRoot()
{
    var dir = new DirectoryInfo(Environment.CurrentDirectory);
    while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "astro.config.mjs")))
        dir = dir.Parent;
    return dir?.FullName ?? Environment.CurrentDirectory;
}

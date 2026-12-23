/**
 * 媒体处理管线（图片部分）。
 *
 * 构建期的 scripts/media-optimize.mjs 已经把正文图片转成 640/960/1440 三档 WebP，
 * 但它只管 `/media/images` 下、宽度 ≥ 760 的图，而且是"全量预处理"。
 * 这里补的是另一个场景：在后台里对某几张图当场做决定 —— 压一下、转 WebP、
 * 出几档宽度，然后立刻看到省了多少。
 *
 * 输出在原目录旁边（`shot.webp` / `shot-960.webp`），不删原件：
 * 路径稳定，Markdown 里换不换引用由你决定。
 * 勾了「覆盖原图」才会原地重编码，格式不变、文件名不变，引用一律不用改。
 *
 * 视频没有做：转码要 ffmpeg，本机没装，硬塞一个假进度条不如直说。
 */
import { statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { resolveMediaPath, relativeToMedia } from './media.mjs';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const SKIP_EXTS = new Set(['.svg', '.gif']);
const DEFAULT_WIDTHS = [640, 960, 1440];
const MAX_FILES = 40;

let sharpModule = null;
async function sharp() {
  if (sharpModule) return sharpModule;
  try {
    sharpModule = (await import('sharp')).default;
  } catch {
    throw new Error('本机没装 sharp，先 npm install 再试');
  }
  return sharpModule;
}

const clamp = (n, min, max, fallback) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.round(v)));
};

/** 磁盘路径 → 前台能用的 /media/... 路径（变体落在 public/media 下，路径天然可访问） */
const publicPathOf = (absPath) => `/media/${relativeToMedia(absPath)}`;

/** 原格式原地重编码：JPEG 用 mozjpeg，PNG 只提压缩等级不动颜色 */
async function reencode(absPath, ext, quality) {
  const s = await sharp();
  const input = s(absPath, { failOn: 'none' });
  if (ext === '.jpg' || ext === '.jpeg') {
    return input.jpeg({ quality, mozjpeg: true }).toBuffer();
  }
  if (ext === '.png') {
    return input.png({ compressionLevel: 9, effort: 8 }).toBuffer();
  }
  if (ext === '.webp') {
    return input.webp({ quality, effort: 5 }).toBuffer();
  }
  if (ext === '.avif') {
    return input.avif({ quality, effort: 4 }).toBuffer();
  }
  return null;
}

export async function optimizeImages({ targets = [], quality = 82, widths = DEFAULT_WIDTHS, replace = false } = {}) {
  const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean).slice(0, MAX_FILES);
  if (!list.length) throw new Error('没有选中文件');

  const q = clamp(quality, 40, 96, 82);
  const sizes = [...new Set((Array.isArray(widths) ? widths : DEFAULT_WIDTHS).map((w) => clamp(w, 200, 4000, 0)))]
    .filter(Boolean)
    .sort((a, b) => a - b);

  const s = await sharp();
  const items = [];
  let before = 0;
  let after = 0;
  let createdCount = 0;

  for (const target of list) {
    const item = { path: target, name: basename(target), before: 0, after: 0, created: [] };
    try {
      const abs = resolveMediaPath(target);
      const ext = extname(abs).toLowerCase();
      const beforeSize = statSync(abs).size;
      item.before = beforeSize;

      if (SKIP_EXTS.has(ext)) throw new Error('SVG 与动图不做有损压缩');
      if (!IMAGE_EXTS.has(ext)) throw new Error('只处理 jpg / png / webp / avif');

      const meta = await s(abs).metadata();
      if ((meta.pages ?? 1) > 1) throw new Error('动图跳过');
      if (!meta.width) throw new Error('读不出尺寸');

      const stem = basename(abs, extname(abs));
      const dir = dirname(abs);

      /* 1. 全尺寸 WebP：JPEG/PNG 转一份，原图还在 */
      if (ext !== '.webp') {
        const webpAbs = join(dir, `${stem}.webp`);
        const info = await s(abs)
          .webp({ quality: q, effort: 5 })
          .toFile(webpAbs);
        item.created.push({ path: publicPathOf(webpAbs), size: info.size, width: info.width });
        item.after = info.size;
      }

      /* 2. 宽度档：只往小了做，放大没有意义 */
      for (const width of sizes) {
        if (width >= meta.width * 0.92) continue;
        const outAbs = join(dir, `${stem}-${width}.webp`);
        const info = await s(abs)
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: q, effort: 5 })
          .toFile(outAbs);
        item.created.push({ path: publicPathOf(outAbs), size: info.size, width: info.width });
        if (!item.after) item.after = info.size;
      }

      /* 3. 覆盖原图：格式与文件名都不变，引用不用改 */
      if (replace) {
        const buffer = await reencode(abs, ext, q);
        if (buffer && buffer.length < beforeSize) {
          await writeFile(abs, buffer);
          item.replaced = true;
          item.after = buffer.length;
        } else if (buffer) {
          item.replaced = false;
          item.note = '重编码没能变小，原件保留';
        }
      }

      item.saved = Math.max(0, item.before - (item.after || item.before));
      item.ratio = item.before ? Math.round((item.saved / item.before) * 100) : 0;
      createdCount += item.created.length;
      before += item.before;
      after += item.after || item.before;
    } catch (err) {
      item.error = err.message;
    }
    items.push(item);
  }

  const saved = Math.max(0, before - after);
  return {
    quality: q,
    widths: sizes,
    replace: Boolean(replace),
    items,
    totals: {
      count: items.filter((i) => !i.error).length,
      failed: items.filter((i) => i.error).length,
      before,
      after,
      saved,
      ratio: before ? Math.round((saved / before) * 100) : 0,
      created: createdCount,
    },
  };
}

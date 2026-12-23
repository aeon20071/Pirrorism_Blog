/**
 * 图片响应式管线（构建前置脚本）。
 *
 * 做什么：
 *   把 public/media/images 下的照片按 640 / 960 / 1440 三档转成 WebP，落到
 *   public/media/variants/，并写一份清单 src/lib/generated/media-variants.json。
 *   清单同时给两处用：
 *     - 正文里的 Markdown 图片：src/lib/rehype-responsive-images.mjs 加 srcset
 *     - 组件里的封面图：src/lib/images.ts 生成 srcset
 *
 * 为什么前置而不是构建期：
 *   原图全是 4K 截图（单张 800KB+），每次构建都现转 50 张太慢。这里按
 *   源文件的 mtime + 体积做缓存，只有改过的图才重转，正常一次 < 1s。
 *
 * 产出目录与清单都不进 git（见 .gitignore）：它们是可再生的构建产物，
 * 每次 predev / prebuild 会自动补齐。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC_DIR = join(ROOT, 'public', 'media', 'images');
const OUT_DIR = join(ROOT, 'public', 'media', 'variants');
const MANIFEST = join(ROOT, 'src', 'lib', 'generated', 'media-variants.json');
const CACHE = join(ROOT, 'node_modules', '.cache', 'media-opt.json');

/** 三档宽度：手机 / 平板与窄窗 / 桌面正文最大宽度 */
const WIDTHS = [640, 960, 1440];
/** 小于这个宽度的图没必要出多档，直接用原图 */
const MIN_WIDTH = 760;
const EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/** 与 astro.config.mjs 的 base 同源，保证 srcset 里的路径在子路径部署下也对 */
const BASE = (() => {
  const raw = process.env.BASE_PATH || '/';
  const trimmed = `/${raw.replace(/^\/+|\/+$/g, '')}`;
  return trimmed === '/' ? '/' : `${trimmed}/`;
})();

const readJson = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
};

const cache = readJson(CACHE, {});
const nextCache = {};
const items = {};
const usedNames = new Map();

const files = existsSync(SRC_DIR)
  ? readdirSync(SRC_DIR).filter((name) => EXTS.has(extname(name).toLowerCase()))
  : [];

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

let converted = 0;
let reused = 0;
let bytesIn = 0;
let bytesOut = 0;

for (const name of files) {
  const abs = join(SRC_DIR, name);
  const stat = statSync(abs);
  const key = `/media/images/${name}`;
  const stamp = `${Math.round(stat.mtimeMs)}:${stat.size}`;

  /* 文件名不带扩展名当主键；万一撞名（images 下理论上不会）加个短哈希区分 */
  const stem = basename(name, extname(name));
  const hash = Buffer.from(name).toString('base64url').slice(0, 4);
  const prefix = usedNames.has(stem) ? `${stem}-${hash}` : stem;
  usedNames.set(stem, true);

  const cached = cache[key];
  /* 缓存里存的是 { stamp, entry }，变体挂在 entry 上 —— 别直接读 cached.variants，
     那样永远为空，等于每次 predev / prebuild 都把 35 张图重转一遍 */
  const cachedVariants = cached?.entry?.variants ?? [];
  const allExist =
    cached?.stamp === stamp &&
    cachedVariants.length > 0 &&
    cachedVariants.every((v) => existsSync(join(OUT_DIR, basename(v.src))));

  if (allExist) {
    nextCache[key] = cached;
    items[key] = cached.entry;
    reused += 1;
    if (cached.entry) {
      bytesIn += stat.size;
      for (const v of cached.entry.variants) {
        bytesOut += statSync(join(OUT_DIR, basename(v.src))).size;
      }
    }
    continue;
  }

  let meta;
  try {
    meta = await sharp(abs).metadata();
  } catch (error) {
    console.warn(`  跳过 ${name}：${error.message}`);
    continue;
  }

  /* 太小的图、带透明通道的插画、动图都不适合盲目转 WebP，保持原样 */
  if (!meta.width || meta.width < MIN_WIDTH || (meta.pages ?? 1) > 1) {
    nextCache[key] = { stamp, entry: null };
    continue;
  }

  const targets = WIDTHS.filter((width) => width < meta.width * 0.92);
  if (!targets.length) {
    nextCache[key] = { stamp, entry: null };
    continue;
  }

  const variants = [];
  for (const width of targets) {
    const outName = `${prefix}-${width}.webp`;
    const outAbs = join(OUT_DIR, outName);
    const info = await sharp(abs)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(outAbs);
    variants.push({ w: info.width, h: info.height, src: `${BASE}media/variants/${outName}` });
    bytesOut += info.size;
  }

  const entry = { w: meta.width, h: meta.height, variants };
  items[key] = entry;
  nextCache[key] = { stamp, entry };
  bytesIn += stat.size;
  converted += 1;
}

/* 清单目录可能还不存在（首次） */
mkdirSync(join(ROOT, 'src', 'lib', 'generated'), { recursive: true });
writeFileSync(
  MANIFEST,
  `${JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), items }, null, 1)}\n`,
  'utf8',
);
mkdirSync(join(ROOT, 'node_modules', '.cache'), { recursive: true });
writeFileSync(CACHE, JSON.stringify(nextCache), 'utf8');

const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
if (converted || reused) {
  console.log(
    `图片管线：${files.length} 张原图，本次转 ${converted} 张 / 复用 ${reused} 张，` +
      `可下发体积 ${mb(bytesOut)}（原始 ${mb(bytesIn)}）`,
  );
}

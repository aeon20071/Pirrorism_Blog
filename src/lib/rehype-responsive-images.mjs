/**
 * Markdown 正文图片 → 响应式图片（rehype 插件）。
 *
 * 管线分两半：
 *   1. `scripts/media-optimize.mjs` 在 prebuild / predev 里把 public/media 下的原图
 *      转出 640 / 960 / 1440 三档 WebP，并写一份清单到 src/lib/generated/media-variants.json；
 *   2. 这里在渲染 Markdown 时读那份清单，给 `<img>` 补 srcset / sizes / 宽高。
 *
 * 为什么不在组件里做：正文是 Markdown 里的 `![](...)`，没有组件可包；
 * 而 Astro 的 <Image> 只认 import 过的图片，认不了 public 下的静态路径。
 *
 * 清单不存在时插件什么都不做（正文还是原图），所以脚本挂了不会把构建弄坏。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MANIFEST_PATH = fileURLToPath(
  new URL('./generated/media-variants.json', import.meta.url),
);

/** 正文最大宽度约 720px（post.css 的 --post-measure），两侧留白随视口收缩 */
const SIZES = '(max-width: 760px) calc(100vw - 3rem), 720px';

let manifest;
const load = () => {
  if (manifest !== undefined) return manifest;
  try {
    manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  } catch {
    manifest = null;
  }
  return manifest;
};

/** 把 src 归一成清单里的键：去掉首尾空白、查询串和 base 前缀 */
const keyOf = (src) => {
  if (!src) return '';
  const clean = String(src).trim().split(/[?#]/)[0];
  if (/^(https?:)?\/\//.test(clean) || clean.startsWith('data:')) return '';
  return clean.replace(/^\.?\//, '/');
};

/** 深度遍历 hast 树 */
const walk = (node, visit) => {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'element') visit(node);
  for (const child of node.children ?? []) walk(child, visit);
};

export default function rehypeResponsiveImages(options = {}) {
  // 子路径部署（GitHub Pages 项目页）时，清单里的 /media/… 必须补上 base，
  // 否则 srcset 里一张都取不到，整组候选作废，浏览器退回原图甚至空图。
  const base = String(options.base ?? '/').replace(/\/+$/, '');
  const withBase = (p) => {
    const value = String(p);
    if (!base || !value.startsWith('/')) return value;
    // 幂等：清单若已经带前缀（旧版本或旧缓存写过），不再重复加
    if (value === base || value.startsWith(`${base}/`)) return value;
    return `${base}${value}`;
  };

  return (tree) => {
    const map = load()?.items;
    if (!map) return;

    walk(tree, (node) => {
      if (node.tagName !== 'img') return;
      const props = node.properties ?? {};
      const entry = map[keyOf(props.src)];
      if (!entry?.variants?.length) return;

      // 先按原始路径查清单，查到之后再补前缀，顺序不能反
      props.src = withBase(props.src);
      props.srcset = entry.variants.map((v) => `${withBase(v.src)} ${v.w}w`).join(', ');
      props.sizes = SIZES;
      /* 原始宽高写进去，浏览器才能在图片到达前把版面占住，避免正文跳动 */
      if (entry.w) props.width = entry.w;
      if (entry.h) props.height = entry.h;
      if (!props.loading) props.loading = 'lazy';
      if (!props.decoding) props.decoding = 'async';
    });
  };
}

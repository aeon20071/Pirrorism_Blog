/**
 * 图片清单查询（构建期）。
 *
 * 清单由 scripts/media-optimize.mjs 生成：每个原图对应三档 WebP。
 * 正文图片走 rehype 插件，组件里的封面图走这里 —— 两处读同一份清单，
 * 尺寸和路径不会各说各话。
 */
import manifest from '@/lib/generated/media-variants.json';
import { asset } from '@/lib/url';

interface Variant {
  w: number;
  h: number;
  src: string;
}

interface Entry {
  w: number;
  h: number;
  variants: Variant[];
}

const ITEMS = ((manifest as { items?: Record<string, Entry> }).items ?? {}) as Record<
  string,
  Entry
>;

/** 归一成清单的键：去查询串、去开头的 ./ 或 / */
const keyOf = (src: string) => src.trim().split(/[?#]/)[0].replace(/^\.?\//, '/');

/**
 * 给一个封面路径找 srcset。
 * 找不到（小图、SVG、还没跑脚本）返回 null，调用方退回普通 <img>。
 */
export function responsiveImage(
  src: string | undefined,
  sizes: string,
): { srcset: string; sizes: string } | null {
  if (!src) return null;
  const entry = ITEMS[keyOf(src)];
  if (!entry?.variants?.length) return null;
  return {
    // 清单里的变体是相对站点根的路径，子路径部署（base）时必须补前缀，
    // 否则浏览器会因为 srcset 里没有一张能取到而整个 srcset 失效、退回原图。
    srcset: entry.variants.map((v) => `${asset(v.src)} ${v.w}w`).join(', '),
    sizes,
  };
}

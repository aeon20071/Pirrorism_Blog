/**
 * 主题色 → 品牌色阶（带类型的前台入口）。
 *
 * 真正的计算在 brand-core.mjs：后台 `node admin/server.mjs` 与构建脚本
 * 都要用同一份，不能有两套台阶。这里只负责把 JS 的导出套上类型。
 */

import {
  brandCss as css,
  brandMetaColors as meta,
  brandRamp as ramp,
  DEFAULT_THEME_COLOR as DEFAULT,
  hexToHsl as hsl,
  normalizeHex as norm,
} from './brand-core.mjs';

export type { BrandRamp } from './brand-core.mjs';

export const DEFAULT_THEME_COLOR: string = DEFAULT;
export const normalizeHex: (input: string) => string = norm;
export const hexToHsl: (hex: string) => { h: number; s: number; l: number } = hsl;
export const brandRamp: (themeColor: string) => import('./brand-core.mjs').BrandRamp = ramp;
export const brandCss: (
  themeColor: string,
  options?: { force?: boolean },
) => string = css;
export const brandMetaColors: (themeColor: string) => { light: string; dark: string } = meta;

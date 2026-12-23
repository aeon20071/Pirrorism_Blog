/** brand-core.mjs 的类型声明：前台按 TS 用，后台与脚本直接吃 JS。 */

export interface BrandRamp {
  light: Record<string, string>;
  dark: Record<string, string>;
}

export const DEFAULT_THEME_COLOR: string;
export function normalizeHex(input: string): string;
export function hexToHsl(hex: string): { h: number; s: number; l: number };
export function brandRamp(themeColor: string): BrandRamp;
export function brandCss(themeColor: string, options?: { force?: boolean }): string;
export function brandMetaColors(themeColor: string): { light: string; dark: string };

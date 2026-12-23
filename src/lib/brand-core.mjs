/**
 * 主题色 → 品牌色阶（纯 JS 版，前台、后台、构建脚本共用同一份）。
 *
 * 这里不能写 TypeScript：本地后台是 `node admin/server.mjs` 直接跑的，
 * 没有构建步骤，TS 进不去。类型声明放在同目录的 brand-core.d.ts，
 * 前台从 src/lib/brand.ts 拿到带类型的再导出。
 *
 * Fluent 2 的品牌色不是「一个色 + 自动变深浅」，而是一整组 token：
 * 背景三档、浅底三档、前景四档、描边四档，还要分深浅两套。后台只让作者选
 * 一个颜色，这里就按 HSL 的明度台阶把它展开成那组 token。
 *
 * 默认色 #0f6cbd 直接沿用 fluent-tokens.css 里手调的官方色阶（注入一遍
 * 反而可能偏色），只有改成别的颜色时才覆盖变量。
 */

export const DEFAULT_THEME_COLOR = '#0f6cbd';

const clamp = (n, min = 0, max = 100) => Math.min(max, Math.max(min, n));

export function normalizeHex(input) {
  const raw = String(input || '').trim();
  const short = /^#?([0-9a-f]{3})$/i.exec(raw);
  if (short) {
    return `#${short[1]
      .split('')
      .map((c) => c + c)
      .join('')}`.toLowerCase();
  }
  const full = /^#?([0-9a-f]{6})$/i.exec(raw);
  return full ? `#${full[1]}`.toLowerCase() : DEFAULT_THEME_COLOR;
}

export function hexToHsl(hex) {
  const value = normalizeHex(hex).slice(1);
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

const hsl = (h, s, l) => `hsl(${h.toFixed(1)} ${clamp(s).toFixed(1)}% ${clamp(l).toFixed(1)}%)`;

/** 「OnLight」是画在浅底上的品牌字，深色页里仍然要够深才看得见 */
const dlSafe = (l) => Math.min(46, Math.max(30, l));

/** 一个颜色 → 两套品牌 token */
export function brandRamp(themeColor) {
  const { h, s, l } = hexToHsl(themeColor);
  // 中性灰的 s 是 0，按 0 处理会把色阶变成一片灰，给一个下限
  const sat = Math.max(s, 24);

  const light = {
    '--colorBrandBackground': hsl(h, sat, l),
    '--colorBrandBackgroundHover': hsl(h, sat, l - 5),
    '--colorBrandBackgroundPressed': hsl(h, sat, l - 13),
    '--colorBrandBackgroundSelected': hsl(h, sat, l - 9),
    '--colorBrandBackgroundStatic': hsl(h, sat, l),
    '--colorBrandBackground2': hsl(h, Math.min(sat, 72), 95.5),
    '--colorBrandBackground2Hover': hsl(h, Math.min(sat, 72), 91),
    '--colorBrandBackground2Pressed': hsl(h, Math.min(sat, 72), 84),
    '--colorBrandBackground3Static': hsl(h, sat, l - 8),
    '--colorBrandBackground4Static': hsl(h, sat, l - 14),
    '--colorBrandBackgroundInverted': '#ffffff',
    '--colorBrandBackgroundInvertedHover': hsl(h, Math.min(sat, 72), 91),
    '--colorBrandBackgroundInvertedPressed': hsl(h, Math.min(sat, 72), 84),
    '--colorBrandBackgroundInvertedSelected': hsl(h, Math.min(sat, 72), 91),
    '--colorBrandForeground1': hsl(h, sat, l),
    '--colorBrandForeground2': hsl(h, sat, l - 8),
    '--colorBrandForeground2Hover': hsl(h, sat, l - 12),
    '--colorBrandForeground2Pressed': hsl(h, sat, l - 20),
    '--colorBrandForegroundLink': hsl(h, sat, l - 6),
    '--colorBrandForegroundLinkHover': hsl(h, sat, l - 12),
    '--colorBrandForegroundLinkPressed': hsl(h, sat, l - 18),
    '--colorBrandForegroundLinkSelected': hsl(h, sat, l - 6),
    '--colorBrandForegroundInverted': hsl(h, sat, l),
    '--colorBrandForegroundInvertedHover': hsl(h, sat, l - 8),
    '--colorBrandForegroundInvertedPressed': hsl(h, sat, l - 16),
    '--colorBrandForegroundOnLight': hsl(h, sat, l),
    '--colorBrandForegroundOnLightHover': hsl(h, sat, l - 8),
    '--colorBrandForegroundOnLightPressed': hsl(h, sat, l - 16),
    '--colorBrandForegroundOnLightSelected': hsl(h, sat, l - 10),
    '--colorBrandStroke1': hsl(h, sat, l),
    '--colorBrandStroke2': hsl(h, Math.min(sat, 55), 72),
    '--colorBrandStroke2Hover': hsl(h, Math.min(sat, 60), 58),
    '--colorBrandStroke2Pressed': hsl(h, Math.min(sat, 65), 45),
    '--colorBrandStroke2Contrast': hsl(h, Math.min(sat, 55), 72),
    '--colorCompoundBrandBackground': hsl(h, sat, l),
    '--colorCompoundBrandBackgroundHover': hsl(h, sat, l - 5),
    '--colorCompoundBrandBackgroundPressed': hsl(h, sat, l - 10),
    '--colorCompoundBrandForeground1': hsl(h, sat, l),
    '--colorCompoundBrandForeground1Hover': hsl(h, sat, l - 5),
    '--colorCompoundBrandForeground1Pressed': hsl(h, sat, l - 10),
    '--colorCompoundBrandStroke': hsl(h, sat, l),
    '--colorCompoundBrandStrokeHover': hsl(h, sat, l - 5),
    '--colorCompoundBrandStrokePressed': hsl(h, sat, l - 10),
  };

  const dark = {
    '--colorBrandBackground': hsl(h, Math.min(sat, 82), 34),
    '--colorBrandBackgroundHover': hsl(h, Math.min(sat, 82), 39),
    '--colorBrandBackgroundPressed': hsl(h, Math.min(sat, 82), 26),
    '--colorBrandBackgroundSelected': hsl(h, Math.min(sat, 82), 42),
    '--colorBrandBackgroundStatic': hsl(h, Math.min(sat, 82), 34),
    '--colorBrandBackground2': hsl(h, Math.min(sat, 62), 13),
    '--colorBrandBackground2Hover': hsl(h, Math.min(sat, 62), 18),
    '--colorBrandBackground2Pressed': hsl(h, Math.min(sat, 62), 23),
    '--colorBrandBackground3Static': hsl(h, Math.min(sat, 82), 28),
    '--colorBrandBackground4Static': hsl(h, Math.min(sat, 82), 22),
    '--colorBrandBackgroundInverted': '#ffffff',
    '--colorBrandBackgroundInvertedHover': hsl(h, Math.min(sat, 62), 18),
    '--colorBrandBackgroundInvertedPressed': hsl(h, Math.min(sat, 62), 23),
    '--colorBrandBackgroundInvertedSelected': hsl(h, Math.min(sat, 62), 18),
    '--colorBrandForeground1': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorBrandForeground2': hsl(h, Math.min(sat + 10, 92), 70),
    '--colorBrandForeground2Hover': hsl(h, Math.min(sat + 8, 90), 78),
    '--colorBrandForeground2Pressed': hsl(h, Math.min(sat + 6, 88), 92),
    '--colorBrandForegroundLink': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorBrandForegroundLinkHover': hsl(h, Math.min(sat + 10, 92), 70),
    '--colorBrandForegroundLinkPressed': hsl(h, Math.min(sat + 6, 88), 92),
    '--colorBrandForegroundLinkSelected': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorBrandForegroundInverted': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorBrandForegroundInvertedHover': hsl(h, Math.min(sat + 10, 92), 70),
    '--colorBrandForegroundInvertedPressed': hsl(h, Math.min(sat + 8, 90), 78),
    '--colorBrandForegroundOnLight': hsl(h, sat, dlSafe(l)),
    '--colorBrandForegroundOnLightHover': hsl(h, sat, dlSafe(l) - 6),
    '--colorBrandForegroundOnLightPressed': hsl(h, sat, dlSafe(l) - 14),
    '--colorBrandForegroundOnLightSelected': hsl(h, sat, dlSafe(l) - 8),
    '--colorBrandStroke1': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorBrandStroke2': hsl(h, Math.min(sat + 8, 88), 72),
    '--colorBrandStroke2Hover': hsl(h, Math.min(sat + 6, 86), 80),
    '--colorBrandStroke2Pressed': hsl(h, Math.min(sat, 82), 40),
    '--colorBrandStroke2Contrast': hsl(h, Math.min(sat + 8, 88), 72),
    '--colorCompoundBrandBackground': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorCompoundBrandBackgroundHover': hsl(h, Math.min(sat + 12, 94), 68),
    '--colorCompoundBrandBackgroundPressed': hsl(h, Math.min(sat + 16, 96), 54),
    '--colorCompoundBrandForeground1': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorCompoundBrandForeground1Hover': hsl(h, Math.min(sat + 12, 94), 68),
    '--colorCompoundBrandForeground1Pressed': hsl(h, Math.min(sat + 16, 96), 54),
    '--colorCompoundBrandStroke': hsl(h, Math.min(sat + 14, 96), 62),
    '--colorCompoundBrandStrokeHover': hsl(h, Math.min(sat + 12, 94), 68),
    '--colorCompoundBrandStrokePressed': hsl(h, Math.min(sat + 16, 96), 54),
  };

  return { light, dark };
}

/**
 * 生成注入用的 CSS 文本；默认色返回空串，交回官方色阶。
 * force=true 时连默认色也老老实实算一遍 —— 节日主题要用它，
 * 哪怕某个节日正好挑了 Fluent 的默认蓝，也得按节日色覆盖站点自己改过的颜色。
 */
export function brandCss(themeColor, { force = false } = {}) {
  if (!force && normalizeHex(themeColor) === DEFAULT_THEME_COLOR) return '';
  const { light, dark } = brandRamp(themeColor);
  const block = (vars) =>
    Object.entries(vars)
      .map(([k, v]) => `    ${k}: ${v};`)
      .join('\n');
  /* 选择器写成 html:root / html.dark，比 token 文件里的 :root / .dark
     各高一档，注入顺序就不影响覆盖结果了。 */
  return `html:root {\n${block(light)}\n  }\n  html.dark,\n  html[data-theme="dark"] {\n${block(dark)}\n  }`;
}

const hslToHex = (value) => {
  const match = /^hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)$/.exec(String(value));
  if (!match) return normalizeHex(value);
  const h = Number(match[1]) / 360;
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;
  const k = (n) => (n + h * 12) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (n) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
};

/**
 * 浏览器地址栏用的 theme-color：亮色取品牌底色，深色取深色模式那一档。
 * 默认色直接用 Fluent 官方值，和 token 文件保持一致。
 */
export function brandMetaColors(themeColor) {
  const hex = normalizeHex(themeColor);
  if (hex === DEFAULT_THEME_COLOR) return { light: '#0f6cbd', dark: '#115ea3' };
  const ramp = brandRamp(hex);
  return {
    light: hslToHex(ramp.light['--colorBrandBackground']),
    dark: hslToHex(ramp.dark['--colorBrandBackground']),
  };
}

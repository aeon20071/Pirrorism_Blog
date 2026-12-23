/**
 * 界面风格（设计语言）的切换口径。
 *
 * 现在的站点是 Fluent 2。这一层不是「再写三套皮肤」，而是先把接口摆好：
 *
 *   1. 站点只记住一个 id（data/design.json 里的 active），构建时写到 <html data-design>，
 *      运行时再取 /brand/design.json 对一次，所以后台一改、前台刷新就换，不用重新构建。
 *   2. 每套风格只允许改一组「设计变量」（--design-*），组件里不写死圆角、阴影、曲线。
 *      某个风格还没实现时，它的 CSS 文件是空的，变量落回 Fluent 2 的基线，
 *      站点不会烂掉，只是看起来仍然是 Fluent 2 —— 这就是「脚手架」状态。
 *   3. 这套目录（id / 名字 / 契约）写在这里，后台读同一份，别处不再复制一份。
 *
 * 新增一套风格要动的地方，只有三处：
 *   - 本文件加一条 DESIGN_SYSTEMS；
 *   - src/styles/design/<id>.css 里 [data-design='<id>'] 覆写 --design-* 变量；
 *   - src/styles/design/index.css 里 @import 那一行。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 默认风格：也是所有风格的兜底 */
export const DEFAULT_DESIGN = 'fluent2';

/**
 * 设计变量契约。任何一套风格都要把这几个填上，组件只读这些名字。
 * 名字用 kebab-case，写进 CSS 变量时前面加 --design-。
 */
export const DESIGN_TOKENS = [
  'radius-control', // 按钮 / 输入框圆角
  'radius-card', // 卡片 / 面板圆角
  'elevation-card', // 卡片的阴影（整条 box-shadow）
  'elevation-flyout', // 浮层 / 弹窗的阴影
  'motion-standard', // 常规过渡曲线
  'motion-enter', // 入场曲线
  'state-hover', // 悬停叠色（一层半透明前景）
  'state-pressed', // 按下叠色
  'font-ui', // 界面字体栈
];

export const DESIGN_SYSTEMS = [
  {
    id: 'fluent2',
    name: 'Fluent 2',
    org: 'Microsoft',
    status: 'ready',
    blurb: '当前实现。4/8px 圆角、Segoe UI Variable、Acrylic 与 Mica 材质，动效走 Fluent 曲线。',
    note: '基线就是它：其余风格未实现时全部落回这一套变量。',
  },
  {
    id: 'material3',
    name: 'Material 3',
    org: 'Google',
    status: 'scaffold',
    blurb: '动态取色 + tonal palette，state layer 叠色，卡片圆角更大、层次靠色调而不是描边。',
    note: '接口已留：src/styles/design/material3.css 里按契约填变量即可，组件不用动。',
  },
  {
    id: 'oneui',
    name: 'One UI',
    org: 'Samsung',
    status: 'scaffold',
    blurb: '大标题压顶、内容下沉，控件更松、圆角更软，强调单手可达的下半屏操作区。',
    note: '接口已留：src/styles/design/oneui.css 里按契约填变量即可。',
  },
  {
    id: 'liquidglass',
    name: 'Liquid Glass',
    org: 'Apple',
    status: 'scaffold',
    blurb: '玻璃折射与厚度高光、连续圆角，浮层靠背景模糊和边缘高光分层，而不是投影。',
    note: '接口已留：src/styles/design/liquidglass.css 里按契约填变量即可。',
  },
];

const byId = new Map(DESIGN_SYSTEMS.map((item) => [item.id, item]));

export const isDesignId = (id) => byId.has(String(id || '').trim());

/** 认不出来的 id 一律落回默认风格，不让一个错字把站点搞成无样式 */
export function resolveDesign(id) {
  const key = String(id || '').trim();
  return byId.get(key) ?? byId.get(DEFAULT_DESIGN);
}

export function designSystem(id) {
  return resolveDesign(id);
}

/** 后台下拉 / 卡片用的清单（不带实现细节，只带展示字段） */
export const designOptions = () =>
  DESIGN_SYSTEMS.map(({ id, name, org, status, blurb, note }) => ({ id, name, org, status, blurb, note }));

export const designFile = (root = process.cwd()) => join(root, 'data', 'design.json');

/** 读站点当前选择；文件缺失或损坏都当默认值，不阻塞构建 */
export function readDesign(file = designFile()) {
  if (!existsSync(file)) return { version: 1, active: DEFAULT_DESIGN };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return { version: 1, active: resolveDesign(parsed?.active).id };
  } catch {
    return { version: 1, active: DEFAULT_DESIGN };
  }
}

/** 运行时快照：前台只关心 active，其余字段留给后台和调试 */
export function buildDesignPayload(active, { now = new Date() } = {}) {
  const current = resolveDesign(active);
  return {
    version: 1,
    active: current.id,
    ready: current.status === 'ready',
    updatedAt: now.toISOString(),
    tokens: DESIGN_TOKENS,
    systems: designOptions(),
  };
}

/**
 * 构建时快照。放进 .mjs 而不是 .ts：Astro 解析 `@/lib/design` 时会先命中
 * design.mjs，导出放在这里两边才拿得到同一份（dev 与 build 行为一致）。
 * 页面只拿它给 <html data-design> 一个初值，运行时还会用 /brand/design.json 校正。
 */
export const designSelection = readDesign();

export const design = resolveDesign(designSelection.active);

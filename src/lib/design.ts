/**
 * 界面风格的前台入口（带类型）。
 *
 * 目录、判定与构建时快照都在 design.mjs：构建脚本、后台、前台共用一份，避免两边对不上。
 * 这个文件只做 re-export —— 因为 `@/lib/design` 会优先命中 design.mjs，
 * 真正的导出必须写在 .mjs 里；这里留着是为了让 `import type { ... } from '@/lib/design'` 有类型可用。
 */
export type {
  DesignPayload,
  DesignSelection,
  DesignStatus,
  DesignSystem,
} from './design.mjs';

export {
  DEFAULT_DESIGN,
  DESIGN_SYSTEMS,
  DESIGN_TOKENS,
  buildDesignPayload,
  design,
  designFile,
  designOptions,
  designSelection,
  designSystem,
  isDesignId,
  readDesign,
  resolveDesign,
} from './design.mjs';

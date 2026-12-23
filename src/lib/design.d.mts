/** src/lib/design.mjs 的类型声明，写法与 announcements.d.mts 一致 */

export type DesignStatus = 'ready' | 'scaffold';

export interface DesignSystem {
  id: string;
  name: string;
  org: string;
  status: DesignStatus;
  blurb: string;
  note: string;
}

export interface DesignSelection {
  version: number;
  active: string;
}

export interface DesignPayload {
  version: number;
  active: string;
  ready: boolean;
  updatedAt: string;
  tokens: string[];
  systems: DesignSystem[];
}

export const DEFAULT_DESIGN: string;
export const DESIGN_TOKENS: string[];
export const DESIGN_SYSTEMS: DesignSystem[];
export const isDesignId: (id: unknown) => boolean;
export const resolveDesign: (id: unknown) => DesignSystem;
export const designSystem: (id: unknown) => DesignSystem;
export const designOptions: () => DesignSystem[];
export const designFile: (root?: string) => string;
export const readDesign: (file?: string) => DesignSelection;
export const buildDesignPayload: (
  active: unknown,
  options?: { now?: Date },
) => DesignPayload;
export const designSelection: DesignSelection;
export const design: DesignSystem;

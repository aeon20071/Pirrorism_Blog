/** festivals.mjs 的类型声明：前台 Astro 组件只用到目录本身。 */

export type FestivalEffect = 'snow' | 'rain' | 'none';
export type FestivalMode = 'auto' | 'off' | 'fixed';

export interface FestivalDef {
  id: string;
  name: string;
  note: string;
  dates: string;
  color: string;
  effect: FestivalEffect;
  mark: string;
  annual?: [string, string][];
  windows?: () => [string, string][];
}

export interface FestivalEntry {
  id: string;
  name: string;
  note: string;
  dates: string;
  color: string;
  effect: FestivalEffect;
  mark: string;
  enabled: boolean;
  annual: [string, string][];
  windows: [string, string][];
  css: string;
  meta: { light: string; dark: string };
}

export interface FestivalPayload {
  enabled: boolean;
  mode: FestivalMode;
  fixed: string;
  catalog: FestivalEntry[];
  generatedAt: string;
}

export const FESTIVALS: FestivalDef[];
export const FESTIVAL_EFFECTS: FestivalEffect[];
export const FESTIVAL_MODES: FestivalMode[];
export function normalizeConfig(
  raw?: Record<string, unknown>,
): { enabled: boolean; mode: FestivalMode; fixed: string; overrides: Record<string, unknown> };
export function matchFestival(item: FestivalEntry, date?: Date): boolean;
export function buildFestivalPayload(
  rawConfig?: Record<string, unknown>,
  options?: { now?: Date },
): FestivalPayload;
export function resolveFestival(payload: FestivalPayload | null, date?: Date): FestivalEntry | null;
export function nextOccurrence(item: FestivalEntry, from?: Date): string | null;

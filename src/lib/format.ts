/** 格式化与估算类的小工具，无依赖。 */

const FULL_DATE = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const SHORT_DATE = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 2026年12月14日 */
export function formatDate(date: Date): string {
  return FULL_DATE.format(date);
}

/** 2026/12/14 */
export function formatShortDate(date: Date): string {
  return SHORT_DATE.format(date);
}

/** 2026-12-14，用于 <time datetime> */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * 估算阅读时长（分钟）。
 * 中文字符按 400 字/分钟，西文单词按 220 词/分钟，取两者之和。
 */
export function readingMinutes(body = ''): number {
  const cjk = (body.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const words = body
    .replace(/[\u4e00-\u9fff]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(cjk / 400 + words / 220));
}

/** 从路径里取文件名，用作附件的缺省标题 */
export function fileName(src: string): string {
  const clean = src.split(/[?#]/)[0] ?? src;
  const parts = clean.split('/');
  return decodeURIComponent(parts[parts.length - 1] ?? clean);
}

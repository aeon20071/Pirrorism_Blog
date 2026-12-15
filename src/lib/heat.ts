/**
 * 阅读数 / 评论数：构建时从 data/ 里读。
 *
 * 文章页每次打开都会打一次评论服务的 /api/views（见 PostLayout 的脚本），
 * 累计数落在 data/views.json；评论数直接数 comments.json 里 approved 的条数。
 * 所以「热度」排序是构建时快照：重新 build 一次就刷新，不需要前端算。
 *
 * data/ 在 .gitignore 里，全新克隆没有这两个文件时一律按 0 处理，
 * 排序自动退回按时间，页面不会因为缺数据报错。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Heat {
  views: number;
  comments: number;
}

/** /posts/foo/、posts/foo、foo 都归一到 foo（文章集合里 post.id 的形态） */
export function normalizePostId(raw: string): string {
  return String(raw || '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/^posts\//, '');
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    if (!existsSync(file)) return null;
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

let cached: Record<string, Heat> | null = null;

/** 全部文章的 {阅读数, 评论数}，键是 post.id */
export function getHeat(): Record<string, Heat> {
  if (cached) return cached;

  const root = process.cwd();
  const map: Record<string, Heat> = {};
  const bump = (rawId: string, field: keyof Heat, value: number) => {
    const id = normalizePostId(rawId);
    if (!id) return;
    const entry = (map[id] ??= { views: 0, comments: 0 });
    entry[field] += value;
  };

  const views = readJson(join(root, 'data', 'views.json'));
  if (views && typeof views.posts === 'object' && views.posts) {
    for (const [id, value] of Object.entries(views.posts as Record<string, unknown>)) {
      // v1 存的是数字；v2 存 { total, days }，两种都要认
      const raw = typeof value === 'number' ? value : Number((value as { total?: unknown })?.total);
      if (Number.isFinite(raw) && raw > 0) bump(id, 'views', Math.floor(raw));
    }
  }

  const store = readJson(join(root, 'data', 'comments.json'));
  const list = Array.isArray(store?.comments) ? (store!.comments as Array<Record<string, unknown>>) : [];
  for (const comment of list) {
    if (comment.status !== 'approved') continue;
    bump(String(comment.postSlug || ''), 'comments', 1);
  }

  cached = map;
  return map;
}

/** 单篇的计数，没有记录时返回 0/0 */
export function heatOf(id: string): Heat {
  return getHeat()[normalizePostId(id)] ?? { views: 0, comments: 0 };
}

/** 1200 → 1.2k，让卡片上的数字不占地方 */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}w`;
}

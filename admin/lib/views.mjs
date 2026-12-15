/**
 * 阅读量统计。
 *
 * 静态站点没有数据库，也不想接第三方统计（GA / 百度统计在国内既慢又要 Cookie 横幅），
 * 所以在评论服务里顺手记一笔：每篇文章一个累计数，落在 data/views.json。
 *
 * 去重规则：同一个 IP 对同一篇文章，6 小时内只算一次。
 * 去重表只放内存（重启会清空），落盘的只有累计数 —— 文件不会随访客数量膨胀。
 * 构建时 `src/lib/heat.ts` 会读这个文件，把「阅读最多」排进静态页面。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DATA_DIR = join(paths.root, 'data');
const STORE = join(DATA_DIR, 'views.json');

/** 同一 IP 同一篇的计时间隔 */
const DEDUPE_MS = 6 * 60 * 60 * 1000;
/** 只接受像文章路径的 slug，挡住乱七八糟的写入 */
const SLUG_RE = /^\/?[\w\-./]{1,200}$/;

let cache = null;
const seen = new Map();

const emptyStore = () => ({ version: 1, posts: {} });

export function readViews() {
  if (cache) return cache;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(STORE)) {
    cache = emptyStore();
    return cache;
  }
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    const posts = {};
    for (const [slug, value] of Object.entries(parsed.posts || {})) {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) posts[slug] = Math.floor(n);
    }
    cache = { version: 1, posts };
  } catch {
    const broken = `${STORE}.broken-${Date.now()}`;
    try {
      rename(STORE, broken);
    } catch {
      /* ignore */
    }
    cache = emptyStore();
  }
  return cache;
}

async function persist() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(readViews(), null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
}

/** 归一化：/posts/foo/ 与 posts/foo 视为同一篇 */
export function normalizeSlug(raw) {
  const slug = String(raw || '').trim();
  if (!SLUG_RE.test(slug)) return null;
  const clean = slug.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!clean.startsWith('posts/')) return null;
  return `/${clean}`;
}

/**
 * 记一次阅读。返回这篇文章的最新阅读数。
 * 命中去重时仍然返回数字，让页面能显示真实累计值。
 */
export async function addView({ slug, ipHash }) {
  const key = normalizeSlug(slug);
  if (!key) return null;

  const store = readViews();
  const now = Date.now();

  // 过期的去重记录顺手清掉，避免内存里堆一年前的 IP
  if (seen.size > 5000) {
    for (const [k, ts] of seen) if (now - ts > DEDUPE_MS) seen.delete(k);
  }

  const seenKey = `${ipHash || 'anon'}:${key}`;
  const last = seen.get(seenKey);
  if (last && now - last < DEDUPE_MS) {
    return { slug: key, views: store.posts[key] || 0, counted: false };
  }

  seen.set(seenKey, now);
  store.posts[key] = (store.posts[key] || 0) + 1;
  await persist();
  return { slug: key, views: store.posts[key], counted: true };
}

/** 全部阅读数，键是 /posts/xxx 形式 */
export function viewCounts() {
  return { ...readViews().posts };
}

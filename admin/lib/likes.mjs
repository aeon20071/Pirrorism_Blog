/**
 * 文章点赞。
 *
 * 和阅读量（views.mjs）同一套思路：静态站没有数据库，就在评论服务里顺手记一笔，
 * 落在 data/likes.json。区别只在去重 —— 阅读是「同一 IP 6 小时内算一次」，
 * 点赞是「同一 IP 对同一篇只算一次」，永久有效，所以每条要留 IP 哈希。
 *
 * 存储（v1）：
 *   { version: 1, posts: { '/posts/foo': { total: 12, days: { '2026-12-23': 3 }, ips: ['ab12…'] } } }
 *
 * IP 哈希是请求里已经算好的（requestProfile），这里不碰原始 IP；
 * 每篇最多留 MAX_IPS 条，超了就不再记（总数照加），避免文件随访客无限膨胀。
 *
 * 前端还有一层 localStorage：同一个人点过之后按钮就是按下的状态，
 * 服务端这层是防止「清缓存再点一次」把数字刷上去。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DATA_DIR = join(paths.root, 'data');
const STORE = join(DATA_DIR, 'likes.json');

const MAX_IPS = 2000;
const KEEP_DAYS = 400;
const SLUG_RE = /^\/?[\w\-./]{1,200}$/;

let cache = null;

const emptyStore = () => ({ version: 1, posts: {} });
const dayKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);

export function normalizeSlug(raw) {
  const slug = String(raw || '').trim();
  if (!SLUG_RE.test(slug)) return null;
  const clean = slug.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!clean.startsWith('posts/')) return null;
  return `/${clean}`;
}

function normalizeEntry(value) {
  if (!value || typeof value !== 'object') return null;
  const total = Number(value.total);
  if (!Number.isFinite(total) || total < 0) return null;
  const days = {};
  for (const [date, n] of Object.entries(value.days || {})) {
    const count = Number(n);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(count) && count > 0) days[date] = Math.floor(count);
  }
  const ips = Array.isArray(value.ips) ? value.ips.filter((ip) => typeof ip === 'string' && ip.length <= 64) : [];
  return { total: Math.floor(total), days, ips };
}

export function readLikes() {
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
      const entry = normalizeEntry(value);
      if (entry) posts[slug] = entry;
    }
    cache = { version: 1, posts };
  } catch {
    try {
      rename(STORE, `${STORE}.broken-${Date.now()}`);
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
  await writeFile(tmp, `${JSON.stringify(readLikes(), null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
}

/** 全部文章的点赞数，键是 /posts/xxx */
export function likeCounts() {
  const out = {};
  for (const [slug, entry] of Object.entries(readLikes().posts)) out[slug] = entry.total;
  return out;
}

export function likeCount(slug) {
  const key = normalizeSlug(slug);
  if (!key) return null;
  return readLikes().posts[key]?.total || 0;
}

/**
 * 点一次赞。同一 IP 已经点过就只回数字（counted=false），不报错 ——
 * 多端登录的同一个人不该看到「你作弊」。
 */
export async function addLike({ slug, ipHash }) {
  const key = normalizeSlug(slug);
  if (!key) return null;

  const store = readLikes();
  const now = Date.now();
  const entry = (store.posts[key] ||= { total: 0, days: {}, ips: [] });
  const who = String(ipHash || '').slice(0, 64);

  if (who && entry.ips.includes(who)) {
    return { slug: key, likes: entry.total, counted: false };
  }

  entry.total += 1;
  const today = dayKey(now);
  entry.days[today] = (entry.days[today] || 0) + 1;

  if (who && entry.ips.length < MAX_IPS) entry.ips.push(who);

  const cutoff = dayKey(now - KEEP_DAYS * 86400000);
  for (const date of Object.keys(entry.days)) if (date < cutoff) delete entry.days[date];

  await persist();
  return { slug: key, likes: entry.total, counted: true };
}

export const likesPath = () => STORE;

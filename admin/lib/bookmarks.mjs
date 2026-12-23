/**
 * 博主收藏夹。
 *
 * 收藏分两种人：
 *   - 博主（后台登录着）：收藏写进 data/bookmarks.json，前台 /bookmarks/ 读它，
 *     换设备、换浏览器都还在，因为数据在项目里、由后台服务提供。
 *   - 访客：浏览器不允许网页替他打开「添加书签」，所以前台只给一条
 *     Ctrl / ⌘ + D 的提示，收藏落在浏览器自己的书签里，不上传、不落盘。
 *
 * 所以这个文件只服务「本人」：写入必须带后台会话，读取也只在会话有效时
 * 才返回条目，别人拿到的是空列表。
 *
 * 与评论一样：一个 JSON 文件 + 原子写（tmp + rename），没有数据库。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DATA_DIR = join(paths.root, 'data');
const STORE = join(DATA_DIR, 'bookmarks.json');

const emptyStore = () => ({ version: 1, items: [] });

let cache = null;

const ensureDir = () => mkdirSync(DATA_DIR, { recursive: true });

const text = (value, max) => String(value ?? '').trim().slice(0, max);

const normalizeItem = (raw) => {
  const slug = text(raw?.slug, 120);
  if (!slug) return null;
  const minutes = Number(raw?.minutes);
  return {
    slug,
    title: text(raw?.title, 160),
    category: text(raw?.category, 40),
    date: text(raw?.date, 20),
    minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0,
    at: Number(raw?.at) || Date.now(),
  };
};

function readStore() {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    cache = {
      version: 1,
      items: (Array.isArray(parsed.items) ? parsed.items : []).map(normalizeItem).filter(Boolean),
    };
  } catch {
    if (existsSync(STORE)) {
      // 文件坏了留个备份再重建，别让收藏把服务带崩
      try {
        rename(STORE, `${STORE}.broken-${Date.now()}`);
      } catch {
        /* ignore */
      }
    }
    cache = emptyStore();
  }
  return cache;
}

async function persist() {
  ensureDir();
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(readStore(), null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
}

/** 新的在前；同一篇只留一条 */
export function listBookmarks() {
  return [...readStore().items].sort((a, b) => b.at - a.at);
}

export function hasBookmark(slug) {
  return readStore().items.some((item) => item.slug === slug);
}

/** on=true 收进来（已有就只更新标题等元信息），on=false 移掉 */
export async function setBookmark(raw, on) {
  const item = normalizeItem(raw);
  if (!item) return { error: '缺少文章标识' };
  const store = readStore();
  const index = store.items.findIndex((entry) => entry.slug === item.slug);
  if (on) {
    if (index >= 0) store.items[index] = { ...store.items[index], ...item, at: store.items[index].at };
    else store.items.unshift(item);
  } else if (index >= 0) {
    store.items.splice(index, 1);
  }
  await persist();
  return { slug: item.slug, bookmarked: on, items: listBookmarks() };
}

export async function clearBookmarks() {
  const store = readStore();
  store.items = [];
  await persist();
  return { items: [] };
}

export const bookmarksPath = () => STORE;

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

const emptyStore = () => ({ version: 1, collections: [], items: [] });

let cache = null;

const ensureDir = () => mkdirSync(DATA_DIR, { recursive: true });

const text = (value, max) => String(value ?? '').trim().slice(0, max);

/** 书单 id：只留小写字母、数字和连字符，前台拿来当锚点 */
const normalizeCollectionId = (raw) =>
  String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const normalizeCollection = (raw) => {
  const id = normalizeCollectionId(raw?.id || raw?.title);
  if (!id) return null;
  return {
    id,
    title: text(raw?.title, 60) || id,
    lead: text(raw?.lead, 160),
  };
};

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
    collection: normalizeCollectionId(raw?.collection),
    at: Number(raw?.at) || Date.now(),
  };
};

function readStore() {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    const collections = (Array.isArray(parsed.collections) ? parsed.collections : [])
      .map(normalizeCollection)
      .filter(Boolean);
    const ids = new Set(collections.map((c) => c.id));
    cache = {
      version: 1,
      collections,
      items: (Array.isArray(parsed.items) ? parsed.items : [])
        .map(normalizeItem)
        .filter(Boolean)
        // 书单被删掉之后，残留的 collection 指向一个不存在的组 —— 归到「未分组」
        .map((item) => (item.collection && !ids.has(item.collection) ? { ...item, collection: '' } : item)),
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

/** 书单（收藏的分组），按手动顺序 */
export function listCollections() {
  return readStore().collections.map((c) => ({ ...c }));
}

export function hasBookmark(slug) {
  return readStore().items.some((item) => item.slug === slug);
}

/** on=true 收进来（已有就只更新标题等元信息），on=false 移掉 */
export async function setBookmark(raw, on) {
  const item = normalizeItem(raw);
  if (!item) return { error: '缺少文章标识' };
  // 没传 collection 就别覆盖已有分组：文章页点收藏只带标题和日期
  if (!Object.prototype.hasOwnProperty.call(raw ?? {}, 'collection')) delete item.collection;
  const store = readStore();
  const index = store.items.findIndex((entry) => entry.slug === item.slug);
  if (on) {
    if (index >= 0) store.items[index] = { ...store.items[index], ...item, at: store.items[index].at };
    else store.items.unshift({ ...item, collection: item.collection || '' });
  } else if (index >= 0) {
    store.items.splice(index, 1);
  }
  await persist();
  return {
    slug: item.slug,
    bookmarked: on,
    items: listBookmarks(),
    collections: listCollections(),
  };
}

/** 给某一篇换书单；collection 传空字符串就是移回「未分组」 */
export async function setBookmarkCollection(slug, collection) {
  const store = readStore();
  const item = store.items.find((entry) => entry.slug === slug);
  if (!item) return { error: '这篇还不在收藏里' };
  const id = normalizeCollectionId(collection);
  if (id && !store.collections.some((c) => c.id === id)) return { error: '书单不存在' };
  item.collection = id;
  await persist();
  return { slug, collection: id, items: listBookmarks(), collections: listCollections() };
}

/** 整份书单覆盖写：后台与前台「管理书单」都用它,顺序即展示顺序 */
export async function saveCollections(list) {
  const store = readStore();
  const seen = new Set();
  const collections = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 60) : []) {
    const item = normalizeCollection(raw);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    collections.push(item);
  }
  store.collections = collections;
  const ids = new Set(collections.map((c) => c.id));
  for (const item of store.items) if (item.collection && !ids.has(item.collection)) item.collection = '';
  await persist();
  return { collections: listCollections(), items: listBookmarks() };
}

export async function clearBookmarks() {
  const store = readStore();
  store.items = [];
  await persist();
  return { items: [] };
}

export const bookmarksPath = () => STORE;

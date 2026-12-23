/**
 * 公告的读写。
 *
 * 和收藏、评论一样的路数：一个 JSON 文件当唯一真相，没有数据库。
 *   - 真相在 data/announcements.json；
 *   - 每次保存/删除都重写 public/brand/announcements.json，首页刷新即生效；
 *   - 已经构建过 dist/ 的话顺手写一份，preview 也能看到。
 *
 * 判断「哪条该置顶」的逻辑在 src/lib/announcements.mjs，后台不另立一套。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

import {
  buildAnnouncementPayload,
  normalizeAnnouncement,
  normalizeList,
  sortAnnouncements,
} from '../../src/lib/announcements.mjs';

const root = process.cwd();

export const STORE = join(root, 'data', 'announcements.json');

const emptyStore = () => ({ version: 1, items: [] });

let cache = null;

const ensureDir = () => mkdirSync(dirname(STORE), { recursive: true });

function readStore() {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    cache = { version: 1, items: normalizeList(parsed.items) };
  } catch {
    if (existsSync(STORE)) {
      // 坏了先留个备份，别让一条公告把后台带崩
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

async function writeJson(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await rename(tmp, file);
}

async function persist() {
  ensureDir();
  await writeJson(STORE, readStore());
}

/** 运行时那份：public/brand/announcements.json（+ dist 里的副本） */
export function runtimeTargets() {
  const files = [join(root, 'public', 'brand', 'announcements.json')];
  if (existsSync(join(root, 'dist'))) {
    files.push(join(root, 'dist', 'brand', 'announcements.json'));
  }
  return files;
}

export async function publishAnnouncements(items = listAnnouncements()) {
  const payload = buildAnnouncementPayload(items);
  const written = [];
  for (const file of runtimeTargets()) {
    await writeJson(file, payload);
    written.push(relative(root, file).split(sep).join('/'));
  }
  return { payload, files: written };
}

export function listAnnouncements() {
  return sortAnnouncements(readStore().items);
}

export function getAnnouncement(id) {
  return readStore().items.find((item) => item.id === id) || null;
}

/** 新建或更新；没有 id 就新建，返回最终落盘的那条 */
export async function saveAnnouncement(raw = {}) {
  const now = new Date().toISOString();
  const item = normalizeAnnouncement({
    ...raw,
    id: raw.id,
    createdAt: raw.createdAt,
    updatedAt: now,
  });
  if (!item) return { error: '先写个标题' };
  if (item.startAt && item.endAt && Date.parse(item.startAt) >= Date.parse(item.endAt)) {
    return { error: '结束时间要晚于开始时间' };
  }

  const store = readStore();
  const index = store.items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) {
    item.createdAt = store.items[index].createdAt || item.createdAt;
    store.items[index] = item;
  } else {
    store.items.unshift(item);
  }
  await persist();
  const published = await publishAnnouncements();
  return {
    item,
    created: index < 0,
    items: listAnnouncements(),
    files: published.files,
  };
}

export async function removeAnnouncement(id) {
  const store = readStore();
  const index = store.items.findIndex((entry) => entry.id === id);
  if (index < 0) return { error: '没有这条公告' };
  const [removed] = store.items.splice(index, 1);
  await persist();
  const published = await publishAnnouncements();
  return { removed, items: listAnnouncements(), files: published.files };
}

/** 后台页面要的数据：列表 + 每条的状态 + 运行时文件写到了哪儿 */
export function announcementOverview(now = new Date()) {
  const items = listAnnouncements();
  const payload = buildAnnouncementPayload(items, { now });
  return {
    now: now.toISOString(),
    items: payload.items.map((item) => ({
      ...item,
      updatedAt: items.find((entry) => entry.id === item.id)?.updatedAt || '',
    })),
    files: runtimeTargets().map((file) => relative(root, file).split(sep).join('/')),
    store: relative(root, STORE).split(sep).join('/'),
  };
}

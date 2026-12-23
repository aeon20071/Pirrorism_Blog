/**
 * 公告：数据结构、时间窗与状态判定。
 *
 * 这一份是后台和前台共用的「口径」：
 *   - 后台写 data/announcements.json，发布时重写成 public/brand/announcements.json；
 *   - 首页读运行时那份 JSON，按当前时间判断哪条该置顶（所以时间一到自动下线，
 *     不用重新构建）；
 *   - 归档页在构建时直接读 data/ 里的源文件，把新旧公告都摊成列表。
 *
 * 判断规则只有一条：pinned 为真、且 now 落在 [startAt, endAt) 里，才算「正在公告」。
 * 两个时间都可以留空，留空就是不限。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 正文最多这么多字，首页卡片和后台表单都按这个卡 */
export const BODY_LIMIT = 600;

const text = (value, max) => String(value ?? '').trim().slice(0, max);

/** 时间统一成 `YYYY-MM-DDTHH:mm`，datetime-local 给什么就存什么 */
const stamp = (value) => {
  const raw = text(value, 25);
  if (!raw) return '';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const id = (value) => {
  const raw = text(value, 32).replace(/[^a-zA-Z0-9-]/g, '');
  return raw || Math.random().toString(36).slice(2, 10);
};

/** 白名单字段，多余的一律丢掉；后台、前端、构建三处都过这一道 */
export function normalizeAnnouncement(raw = {}) {
  const title = text(raw.title, 80);
  if (!title) return null;
  const item = {
    id: id(raw.id),
    title,
    body: text(raw.body, BODY_LIMIT),
    image: text(raw.image, 300),
    url: text(raw.url, 500),
    urlLabel: text(raw.urlLabel, 24),
    pinned: raw.pinned !== false,
    startAt: stamp(raw.startAt),
    endAt: stamp(raw.endAt),
    createdAt: text(raw.createdAt, 25) || new Date().toISOString(),
    updatedAt: text(raw.updatedAt, 25) || new Date().toISOString(),
  };
  return item;
}

export const normalizeList = (list) =>
  (Array.isArray(list) ? list : []).map(normalizeAnnouncement).filter(Boolean);

const ms = (value) => {
  const t = Date.parse(value || '');
  return Number.isFinite(t) ? t : null;
};

/** live = 正在置顶；scheduled = 还没到时间；ended = 过点了；off = 手动不置顶 */
export function announcementState(item, now = new Date()) {
  if (!item || item.pinned === false) return 'off';
  const at = now.getTime();
  const from = ms(item.startAt);
  const to = ms(item.endAt);
  if (from !== null && at < from) return 'scheduled';
  if (to !== null && at >= to) return 'ended';
  return 'live';
}

export const isLive = (item, now = new Date()) => announcementState(item, now) === 'live';

/** 正在公告的排前面，其余按创建时间从新到旧 */
export function sortAnnouncements(items, now = new Date()) {
  const order = { live: 0, scheduled: 1, off: 2, ended: 3 };
  return [...items].sort(
    (a, b) =>
      (order[announcementState(a, now)] ?? 9) - (order[announcementState(b, now)] ?? 9) ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export const liveAnnouncements = (items, now = new Date()) =>
  items.filter((item) => isLive(item, now));

/** 运行时那份 JSON 的形状：带上状态，前台不用再算一遍规则以外的东西 */
export function buildAnnouncementPayload(items, { now = new Date() } = {}) {
  return {
    version: 1,
    updatedAt: now.toISOString(),
    items: sortAnnouncements(items, now).map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      image: item.image,
      url: item.url,
      urlLabel: item.urlLabel,
      pinned: item.pinned,
      startAt: item.startAt,
      endAt: item.endAt,
      createdAt: item.createdAt,
      state: announcementState(item, now),
    })),
  };
}

/**
 * 构建时读源文件。归档页用这一份：不受「只取 live」的限制，
 * 旧公告也留在列表里，只是状态标成已结束。
 */
export function readAnnouncementFile(file = join(process.cwd(), 'data', 'announcements.json')) {
  if (!existsSync(file)) return [];
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return normalizeList(parsed.items);
  } catch {
    return [];
  }
}

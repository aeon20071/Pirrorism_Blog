/**
 * 阅读量统计。
 *
 * 静态站点没有数据库，也不想接第三方统计（GA / 百度统计在国内既慢又要 Cookie 横幅），
 * 所以在评论服务里顺手记一笔，落在 data/views.json。
 *
 * 存储结构（v2）：
 *   { version: 2, posts: { '/posts/foo': { total: 42, days: { '2026-12-15': 3 } } } }
 * v1 只有累计数（posts 里直接是数字），读取时自动升级，不需要手工迁移。
 *
 * 去重规则：同一个 IP 对同一篇文章，6 小时内只算一次。
 * 去重表只放内存（重启会清空），落盘的只有计数 —— 文件不会随访客数量膨胀。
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
/** 每日明细保留天数，再老的日子直接丢掉，避免文件无限长 */
const KEEP_DAYS = 400;

let cache = null;
const seen = new Map();

const emptyStore = () => ({ version: 2, posts: {} });

const dayKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);

/** v1 的数字 / v2 的对象，统一成 { total, days } */
function normalizeEntry(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? { total: Math.floor(value), days: {} } : null;
  }
  if (!value || typeof value !== 'object') return null;
  const total = Number(value.total);
  if (!Number.isFinite(total) || total < 0) return null;
  const days = {};
  for (const [date, n] of Object.entries(value.days || {})) {
    const count = Number(n);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(count) && count > 0) {
      days[date] = Math.floor(count);
    }
  }
  return { total: Math.floor(total), days };
}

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
      const entry = normalizeEntry(value);
      if (entry) posts[slug] = entry;
    }
    cache = { version: 2, posts };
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
 * 记一次阅读。命中去重时仍然返回累计值，让页面能显示真实数字。
 */
export async function addView({ slug, ipHash }) {
  const key = normalizeSlug(slug);
  if (!key) return null;

  const store = readViews();
  const now = Date.now();
  const entry = (store.posts[key] ||= { total: 0, days: {} });

  // 过期的去重记录顺手清掉，避免内存里堆一年前的 IP
  if (seen.size > 5000) {
    for (const [k, ts] of seen) if (now - ts > DEDUPE_MS) seen.delete(k);
  }

  const seenKey = `${ipHash || 'anon'}:${key}`;
  const last = seen.get(seenKey);
  if (last && now - last < DEDUPE_MS) {
    return { slug: key, views: entry.total, counted: false };
  }

  seen.set(seenKey, now);
  const today = dayKey(now);
  entry.total += 1;
  entry.days[today] = (entry.days[today] || 0) + 1;

  // 只留最近 KEEP_DAYS 天
  const cutoff = dayKey(now - KEEP_DAYS * 86400000);
  for (const date of Object.keys(entry.days)) if (date < cutoff) delete entry.days[date];

  await persist();
  return { slug: key, views: entry.total, counted: true };
}

/** 全部阅读数，键是 /posts/xxx 形式、值是数字（前台 /api/heat 用） */
export function viewCounts() {
  const out = {};
  for (const [slug, entry] of Object.entries(readViews().posts)) out[slug] = entry.total;
  return out;
}

/** 近 n 天每天的总阅读（补零，保证曲线连续） */
export function dailyTotals(days = 30) {
  const store = readViews();
  const out = [];
  const today = new Date(`${dayKey()}T00:00:00Z`).getTime();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = dayKey(today - i * 86400000);
    let count = 0;
    for (const entry of Object.values(store.posts)) count += entry.days[date] || 0;
    out.push({ date, count });
  }
  return out;
}

/* ------------------------------ 趋势 ------------------------------ */

const DAY_MS = 86400000;
const todayMs = () => new Date(`${dayKey()}T00:00:00Z`).getTime();
const shiftDay = (ms, n) => dayKey(ms + n * DAY_MS);

/** 全部文章的每日合计，只建一次给各个窗口复用 */
function dayMap() {
  const map = new Map();
  for (const entry of Object.values(readViews().posts)) {
    for (const [date, count] of Object.entries(entry.days)) {
      map.set(date, (map.get(date) || 0) + count);
    }
  }
  return map;
}

/** [from, to] 闭区间求和 */
function sumRange(map, from, to) {
  let sum = 0;
  for (const [date, count] of map) if (date >= from && date <= to) sum += count;
  return sum;
}

const RANGES = {
  '30d': { label: '近 30 天', short: '30 天', days: 30, unit: 'day', prev: '前 30 天' },
  quarter: { label: '近 90 天', short: '本季度', days: 90, unit: 'week', prev: '前 90 天' },
  year: { label: '近 12 个月', short: '近一年', days: 365, unit: 'month', prev: '前一年' },
};

/**
 * 趋势数据：按天 / 按周 / 按月分桶，并把「环比」「同比」一起算出来。
 *
 * 环比 = 紧挨着的上一个等长窗口；同比 = 去年同一段日期。
 * 去年同期本来就没建站的话，`yoy` 是 0 而不是负增长 —— 前端据此显示「无记录」，
 * 不硬算一个 -100%。
 */
export function trendReport(range = '30d') {
  const conf = RANGES[range] || RANGES['30d'];
  const map = dayMap();
  const end = todayMs();
  const points = [];
  let currentFrom;
  let prevFrom;

  if (conf.unit === 'month') {
    const now = new Date(end);
    const firstOfMonth = (offset) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    const months = Array.from({ length: 12 }, (_, i) => firstOfMonth(i - 11));
    for (const start of months) {
      const key = start.toISOString().slice(0, 7);
      const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
      const from = start.toISOString().slice(0, 10);
      const to = dayKey(next.getTime() - DAY_MS);
      points.push({
        key,
        label: `${start.getUTCMonth() + 1}月`,
        full: key,
        count: sumRange(map, from, to),
      });
    }
    currentFrom = months[0].toISOString().slice(0, 10);
    prevFrom = firstOfMonth(-23).toISOString().slice(0, 10);
  } else {
    const length = conf.days;
    const step = conf.unit === 'week' ? 7 : 1;
    for (let offset = length - step; offset >= 0; offset -= step) {
      const fromMs = end - offset * DAY_MS;
      const toMs = Math.min(end, fromMs + (step - 1) * DAY_MS);
      const from = dayKey(fromMs);
      const to = dayKey(toMs);
      points.push({
        key: from,
        label: from.slice(5).replace('-', '/'),
        full: step === 1 ? from : `${from} ~ ${to}`,
        count: sumRange(map, from, to),
      });
    }
    currentFrom = dayKey(end - (length - 1) * DAY_MS);
    prevFrom = dayKey(end - (length * 2 - 1) * DAY_MS);
  }

  const prevTo = dayKey(new Date(`${currentFrom}T00:00:00Z`).getTime() - DAY_MS);
  const current = sumRange(map, currentFrom, dayKey(end));
  const prev = sumRange(map, prevFrom, prevTo);

  // 同比：同一天往后退一年；2 月 29 日会落到 3 月 1 日，窗口长度基本不变
  const lastYear = (date) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    return dayKey(d.getTime());
  };
  const yoyFrom = lastYear(currentFrom);
  const yoyTo = lastYear(dayKey(end));
  const yoy = sumRange(map, yoyFrom, yoyTo);

  const pct = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null);

  return {
    range: RANGES[range] ? range : '30d',
    label: conf.label,
    unit: conf.unit,
    days: conf.days,
    points,
    sums: {
      current,
      prev,
      prevLabel: conf.prev,
      yoy,
      yoyLabel: '去年同期',
      delta: pct(current, prev),
      deltaYoy: pct(current, yoy),
    },
    spans: { from: currentFrom, to: dayKey(end), prevFrom, prevTo, yoyFrom, yoyTo },
  };
}

/** 后台「数据」页要的全部指标 */
export function viewsReport({ days = 30, range = '30d' } = {}) {
  const store = readViews();
  const daily = dailyTotals(days);
  const today = dayKey();
  const sumFrom = (from) => daily.filter((d) => d.date >= from).reduce((n, d) => n + d.count, 0);
  const last7From = dayKey(Date.now() - 6 * 86400000);
  const last30From = dayKey(Date.now() - 29 * 86400000);

  const posts = Object.entries(store.posts)
    .map(([slug, entry]) => {
      let recent = 0;
      for (const [date, n] of Object.entries(entry.days)) if (date >= last30From) recent += n;
      return { slug, total: entry.total, today: entry.days[today] || 0, last30: recent };
    })
    .sort((a, b) => b.total - a.total);

  const total = posts.reduce((n, p) => n + p.total, 0);

  return {
    totals: {
      views: total,
      today: daily[daily.length - 1]?.count || 0,
      last7: sumFrom(last7From),
      last30: sumFrom(last30From),
      posts: posts.length,
      avg: posts.length ? Math.round(total / posts.length) : 0,
    },
    trend: trendReport(range),
    daily,
    posts,
  };
}

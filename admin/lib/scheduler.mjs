/**
 * 定时构建。
 *
 * 之前「发布」全靠手点：写完、留草稿、日期填后天，然后后天得自己想起去点构建。
 * 这里把这件事交给后台进程 —— 它本来就常驻，每天到点在同一个进程里检查一次：
 *
 *   草稿 + 勾了「到点自动发布」 + 发布日期 ≤ 今天  →  改成发布状态  →  跑一次构建
 *
 * 为什么要有 scheduled 这个开关，而不是"所有草稿到点都发"：
 * 草稿里常年躺着没写完的残篇，日期往往是随手填的。没有显式标记就自动发布，
 * 哪天开了定时构建，等于把垃圾桶倒在了首页上。所以只认明确勾过的那几篇。
 *
 * 默认关闭。开启前你会先看到「现在有几篇到点」的列表，不让它悄悄发东西。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';
import { listPosts, readPost, savePost } from './content.mjs';
import { startBuild } from './ops.mjs';

const STORE = join(paths.root, 'data', 'scheduler.json');
const DEFAULT_TIME = '08:00';
const MAX_LOG = 24;

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const defaults = () => ({
  version: 1,
  enabled: false,
  time: DEFAULT_TIME,
  lastRun: '',
  lastCheckAt: '',
  log: [],
});

const normalizeTime = (value) => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  if (!m) return DEFAULT_TIME;
  return `${pad(Number(m[1]))}:${m[2]}`;
};

export function readScheduler() {
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    return {
      ...defaults(),
      ...parsed,
      time: normalizeTime(parsed.time),
      log: Array.isArray(parsed.log) ? parsed.log.slice(0, MAX_LOG) : [],
    };
  } catch {
    return defaults();
  }
}

async function writeScheduler(config) {
  mkdirSync(join(paths.root, 'data'), { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
}

export async function saveScheduler(patch = {}) {
  const current = readScheduler();
  const next = {
    ...current,
    enabled: patch.enabled === undefined ? current.enabled : Boolean(patch.enabled),
    time: patch.time === undefined ? current.time : normalizeTime(patch.time),
  };
  await writeScheduler(next);
  return next;
}

/** 到点的草稿：勾了「到点自动发布」、日期已到或已过，还挂着草稿 */
export function duePosts(now = new Date()) {
  const today = dayKey(now);
  return listPosts({ includeDraft: true })
    .filter((p) => p.draft && p.scheduled && p.pubDate && p.pubDate <= today)
    .map((p) => ({ slug: p.slug, title: p.title, pubDate: p.pubDate, category: p.category }));
}

/** 下一次会检查的时间：今天还没到点就是今天，否则明天 */
export function nextRunAt(config = readScheduler(), now = new Date()) {
  const [h, m] = config.time.split(':').map(Number);
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return target.toISOString();
}

let running = false;

/**
 * 跑一次：把到点的草稿转正，有东西变化才构建。
 * force = 手动点「现在检查」时绕过 enabled 与时间判断。
 */
export async function runScheduler({ force = false, reason = 'auto' } = {}) {
  if (running) return { skipped: '已经在跑了' };
  const config = readScheduler();
  const now = new Date();
  const today = dayKey(now);

  if (!force) {
    if (!config.enabled) return { skipped: '定时构建没开' };
    if (config.lastRun === today) return { skipped: '今天已经跑过了' };
    const [h, m] = config.time.split(':').map(Number);
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    if (now.getTime() < target.getTime()) return { skipped: `还没到 ${config.time}` };
  }

  running = true;
  try {
    const due = duePosts(now);
    const published = [];
    for (const item of due) {
      const post = readPost(item.slug);
      if (!post) continue;
      await savePost(item.slug, {
        /* scheduled 要一起撤掉，否则体检会报「定时标记无效」 */
        frontmatter: { ...post.frontmatter, draft: false, scheduled: false, updatedDate: today },
        body: post.body,
      });
      published.push({ slug: item.slug, title: post.frontmatter.title || item.slug });
    }

    const build = published.length ? startBuild() : null;
    const entry = {
      at: new Date().toISOString(),
      reason,
      published,
      build: Boolean(build),
      note: published.length ? `发布 ${published.length} 篇并开始构建` : '没有到点的草稿',
    };

    const next = {
      ...config,
      lastRun: force && !config.enabled ? config.lastRun : today,
      lastCheckAt: entry.at,
      log: [entry, ...config.log].slice(0, MAX_LOG),
    };
    await writeScheduler(next);
    return { ...entry, due };
  } finally {
    running = false;
  }
}

export function schedulerStatus() {
  const config = readScheduler();
  return {
    config,
    nextRunAt: nextRunAt(config),
    now: new Date().toISOString(),
    due: duePosts(),
    store: existsSync(STORE),
  };
}

let timer = null;

/** 后台进程起来时挂上：每分钟问一次，跑不跑由 runScheduler 里的时间判断决定 */
export function startScheduler() {
  if (timer) return;
  const tick = () => {
    void runScheduler({ reason: 'auto' }).catch((err) => {
      console.error('[admin] 定时构建出错：', err.message);
    });
  };
  timer = setInterval(tick, 60 * 1000);
  // 启动后 8 秒先探一次：顺手把「今天已经过点但没跑」的补上
  setTimeout(tick, 8000);
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

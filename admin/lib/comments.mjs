/**
 * 自建评论：存储、审核、验证码、地区与设备识别。
 *
 * 为什么不用 giscus：iframe + GitHub OAuth 在国内既慢又不可用，样式也只能靠
 * 覆盖 iframe 内部（还经常被 GitHub 自己的样式压掉）。这里改成「静态页 + 本服务」：
 *   - 站点是静态的，评论数据存在 data/comments.json（不进 git）；
 *   - 页面只负责渲染，读写都打 /api/comments；
 *   - 审核策略 auto / manual 可切，后台有独立的评论管理页。
 *
 * 没有数据库、没有第三方依赖：一个 JSON 文件 + 原子写（tmp + rename）。
 */
import { createHmac, randomUUID, createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DATA_DIR = join(paths.root, 'data');
const STORE = join(DATA_DIR, 'comments.json');
const CONFIG = join(DATA_DIR, 'comments.config.json');

/** 验证码签名用；没配就退回后台密码，都没有则用固定串（本机场景够用） */
const SECRET =
  process.env.COMMENT_SECRET || process.env.ADMIN_PASSWORD || 'pirrorism-comments-local';

const CAPTCHA_TTL = 5 * 60 * 1000;
const MAX_LEN = { name: 24, email: 120, content: 2000, site: 80 };

/* ------------------------------ 存储 ------------------------------ */

const emptyStore = () => ({ version: 1, comments: [] });

let cache = null;

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

export function readStore() {
  if (cache) return cache;
  ensureDir();
  if (!existsSync(STORE)) {
    cache = emptyStore();
    return cache;
  }
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    cache = {
      version: parsed.version || 1,
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
    };
  } catch {
    // 文件坏了不能让整个服务起不来：留个备份再重建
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
  ensureDir();
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(readStore(), null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
}

/* ------------------------------ 设置 ------------------------------ */

const defaultConfig = () => ({
  /** auto：过一遍启发式就自动通过；manual：一律先待审 */
  moderation: 'manual',
  /** 评论者填了网址才显示；关掉就当没填 */
  allowSite: true,
});

let configCache = null;

export function getConfig() {
  if (configCache) return configCache;
  ensureDir();
  if (!existsSync(CONFIG)) {
    configCache = defaultConfig();
    return configCache;
  }
  try {
    configCache = { ...defaultConfig(), ...JSON.parse(readFileSync(CONFIG, 'utf8')) };
  } catch {
    configCache = defaultConfig();
  }
  return configCache;
}

export async function saveConfig(patch = {}) {
  const next = { ...getConfig() };
  if (patch.moderation === 'auto' || patch.moderation === 'manual') next.moderation = patch.moderation;
  if (typeof patch.allowSite === 'boolean') next.allowSite = patch.allowSite;
  configCache = next;
  ensureDir();
  const tmp = `${CONFIG}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  await rename(tmp, CONFIG);
  return next;
}

/* ------------------------------ 地区 / 设备 ------------------------------ */

const COUNTRY_CN = {
  CN: '中国',
  HK: '中国香港',
  MO: '中国澳门',
  TW: '中国台湾',
  JP: '日本',
  KR: '韩国',
  SG: '新加坡',
  MY: '马来西亚',
  TH: '泰国',
  VN: '越南',
  PH: '菲律宾',
  ID: '印度尼西亚',
  IN: '印度',
  US: '美国',
  CA: '加拿大',
  GB: '英国',
  DE: '德国',
  FR: '法国',
  NL: '荷兰',
  RU: '俄罗斯',
  AU: '澳大利亚',
  NZ: '新西兰',
  BR: '巴西',
  AE: '阿联酋',
  TR: '土耳其',
};

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  const raw = forwarded || req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
  return String(raw).replace(/^::ffff:/, '');
}

/** 只保留到 /24 或 /64，够定位到地区，又不会把完整地址存下来 */
function maskIp(ip) {
  if (!ip) return '';
  if (ip === '::1') return '::1';
  if (ip.includes(':')) return `${ip.split(':').slice(0, 3).join(':')}:…`;
  const parts = ip.split('.');
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
  return ip;
}

/**
 * 地区：优先用反向代理给的国家码（Cloudflare / Vercel / 自建 Nginx 都能给），
 * 其次用可选的地区库接口（COMMENT_GEO_API，例如 https://ipapi.co/{ip}/json/）。
 * 都没有就返回「未知地区」——不做瞎猜，宁可留白。
 */
export async function regionOf(req) {
  const code = String(
    req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country'] || '',
  ).toUpperCase();
  if (code && code !== 'XX') return COUNTRY_CN[code] || code;

  const ip = clientIp(req);
  if (!ip || ip === '::1' || ip.startsWith('127.') || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return '本机';
  }

  const template = process.env.COMMENT_GEO_API;
  if (!template) return '未知地区';
  try {
    const url = template.replace('{ip}', encodeURIComponent(ip));
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return '未知地区';
    const data = await res.json();
    const city = data.city || data.region || data.country_name || '';
    return city ? String(city).slice(0, 40) : '未知地区';
  } catch {
    return '未知地区';
  }
}

export function deviceOf(ua = '') {
  const s = String(ua);
  const browser =
    /Edg\//.test(s) ? 'Edge'
    : /OPR\/|Opera/.test(s) ? 'Opera'
    : /Firefox\//.test(s) ? 'Firefox'
    : /Chrome\//.test(s) ? 'Chrome'
    : /Safari\//.test(s) ? 'Safari'
    : '';

  const os =
    /Windows NT 10/.test(s) ? 'Windows'
    : /Windows/.test(s) ? 'Windows'
    : /iPhone|iPad|iPod/.test(s) ? 'iOS'
    : /Android/.test(s) ? 'Android'
    : /Mac OS X/.test(s) ? 'macOS'
    : /Linux/.test(s) ? 'Linux'
    : '';

  const form =
    /iPad|Tablet/.test(s) ? '平板'
    : /Mobile|iPhone|Android.*Mobile/.test(s) ? '手机'
    : '桌面';

  // 版本号只取主版本，避免把完整 UA 指纹存下来
  const m = /(?:Chrome|Firefox|Edg|OPR|Version)\/(\d+)/.exec(s);
  return { browser: m ? `${browser} ${m[1]}` : browser, os, form };
}

export function requestProfile(req) {
  const ip = clientIp(req);
  return {
    ip: maskIp(ip),
    ipHash: createHash('sha256').update(`${ip}|pirrorism`).digest('hex').slice(0, 16),
    device: deviceOf(req.headers['user-agent']),
  };
}

/* ------------------------------ 验证码 ------------------------------ */

const b64 = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  return createHmac('sha256', SECRET).update(payload).digest('base64url').slice(0, 24);
}

export function makeChallenge() {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 1 + Math.floor(Math.random() * 9);
  const plus = Math.random() > 0.35;
  const answer = plus ? a + b : Math.abs(a - b);
  const question = plus ? `${a} + ${b} = ?` : `${Math.max(a, b)} − ${Math.min(a, b)} = ?`;
  const id = randomUUID().slice(0, 8);
  const exp = Date.now() + CAPTCHA_TTL;
  const token = `${id}.${exp}.${sign(`${id}|${answer}|${exp}`)}`;
  return { id, question, token, ttl: CAPTCHA_TTL };
}

export function verifyChallenge(token, answer) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return false;
  const [id, exp, sig] = parts;
  if (Number(exp) < Date.now()) return false;
  const value = Number(String(answer || '').trim());
  if (!Number.isFinite(value)) return false;
  return sign(`${id}|${value}|${exp}`) === sig;
}

/* ------------------------------ 反垃圾 ------------------------------ */

const SPAM_WORDS = [
  '加微信',
  '加qq',
  '代开发票',
  '博彩',
  '菠菜',
  '赌场',
  '棋牌',
  '时时彩',
  '首存',
  '返水',
  '办理证件',
  '办证',
  '刷单',
  '兼职日结',
  '点击领取',
  '免费送',
  'viagra',
  'casino',
  'loan',
];

export function looksSpam({ name = '', content = '' }) {
  const text = `${name} ${content}`.toLowerCase();
  if (SPAM_WORDS.some((w) => text.includes(w))) return '命中垃圾词';
  const links = (content.match(/https?:\/\//gi) || []).length;
  if (links > 3) return '链接过多';
  // 一整段没有一个汉字/字母，多半是符号灌水
  if (!/[\p{L}\p{N}]/u.test(content)) return '内容无意义';
  if (content.trim().length < 2) return '内容过短';
  return '';
}

/* 每 IP 的发送频率：10 分钟内最多 3 条，1 分钟最多 1 条 */
const recent = new Map();

export function rateLimited(ipHash) {
  const now = Date.now();
  const list = (recent.get(ipHash) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.set(ipHash, list);
  if (list.some((t) => now - t < 60 * 1000)) return true;
  if (list.length >= 3) return true;
  return false;
}

function noteSent(ipHash) {
  const list = recent.get(ipHash) || [];
  list.push(Date.now());
  recent.set(ipHash, list);
}

/* ------------------------------ 读写评论 ------------------------------ */

export function clean(value, max) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

export async function addComment(input) {
  const store = readStore();
  const config = getConfig();
  const spamReason = looksSpam(input);
  const status = spamReason ? 'spam' : config.moderation === 'auto' ? 'approved' : 'pending';

  const comment = {
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    postSlug: clean(input.postSlug, 120),
    postTitle: clean(input.postTitle, 160),
    parentId: input.parentId ? clean(input.parentId, 24) : null,
    name: clean(input.name, MAX_LEN.name) || '匿名读者',
    email: clean(input.email, MAX_LEN.email).toLowerCase(),
    site: config.allowSite ? clean(input.site, MAX_LEN.site) : '',
    content: clean(input.content, MAX_LEN.content),
    createdAt: new Date().toISOString(),
    status,
    spamReason,
    isAdmin: Boolean(input.isAdmin),
    ip: input.ip || '',
    ipHash: input.ipHash || '',
    region: input.region || '未知地区',
    device: input.device || { browser: '浏览器', os: '未知系统', form: '桌面' },
  };

  // 管理员回复直接过审
  if (comment.isAdmin) comment.status = 'approved';

  store.comments.push(comment);
  await persist();
  if (!comment.isAdmin) noteSent(comment.ipHash);
  return comment;
}

export function allComments() {
  return [...readStore().comments].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function findComment(id) {
  return readStore().comments.find((c) => c.id === id) || null;
}

export async function setStatus(id, status) {
  if (!['pending', 'approved', 'spam'].includes(status)) throw new Error('状态不合法');
  const store = readStore();
  const target = store.comments.find((c) => c.id === id);
  if (!target) return null;
  target.status = status;
  target.spamReason = status === 'spam' ? target.spamReason || '人工标记' : '';
  // 通过父评论时，把它的回复一起放出来
  if (status === 'approved') {
    store.comments.forEach((c) => {
      if (c.parentId === id && c.status === 'pending') c.status = 'approved';
    });
  }
  await persist();
  return target;
}

export async function removeComment(id) {
  const store = readStore();
  const before = store.comments.length;
  const ids = new Set([id]);
  // 连带删掉它的回复
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of store.comments) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  store.comments = store.comments.filter((c) => !ids.has(c.id));
  await persist();
  return before - store.comments.length;
}

function publicShape(c) {
  return {
    id: c.id,
    parentId: c.parentId,
    name: c.name,
    site: c.site,
    content: c.content,
    createdAt: c.createdAt,
    isAdmin: c.isAdmin,
    region: c.region,
    device: c.device,
  };
}

/** 某个页面下已通过的评论，按父子组织成两层（楼中楼只做一层，够用且不失控） */
export function publicThread(postSlug, { page = 1, size = 20 } = {}) {
  const approved = readStore()
    .comments.filter((c) => c.postSlug === postSlug && c.status === 'approved')
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

  const roots = approved.filter((c) => !c.parentId || !approved.some((p) => p.id === c.parentId));
  const total = roots.length;
  const totalAll = approved.length;
  const start = (page - 1) * size;
  const slice = roots.slice(start, start + size);

  const items = slice.map((root) => {
    const replies = approved
      .filter((c) => c.parentId === root.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      .map(publicShape);
    return { ...publicShape(root), replies };
  });

  return {
    items,
    total,
    totalAll,
    page,
    size,
    hasMore: start + slice.length < total,
    replyCount: totalAll - total,
  };
}

export function countsByPost() {
  const map = new Map();
  for (const c of readStore().comments) {
    if (c.status !== 'approved') continue;
    map.set(c.postSlug, (map.get(c.postSlug) || 0) + 1);
  }
  return map;
}

export function pendingCount() {
  return readStore().comments.filter((c) => c.status === 'pending').length;
}

/** 后台列表：带文章标题、按状态筛 */
export function adminList({ status = '', q = '' } = {}) {
  let list = allComments();
  if (status) list = list.filter((c) => c.status === status);
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter((c) =>
      [c.name, c.email, c.content, c.postTitle, c.postSlug].join(' ').toLowerCase().includes(needle),
    );
  }
  const stats = { all: 0, pending: 0, approved: 0, spam: 0 };
  for (const c of readStore().comments) {
    stats.all += 1;
    stats[c.status] = (stats[c.status] || 0) + 1;
  }
  return { items: list, stats, config: getConfig() };
}

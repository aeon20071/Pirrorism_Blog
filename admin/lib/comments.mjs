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
  // 引流 / 联系方式
  '加微信',
  '微信号',
  '加qq',
  '加vx',
  '加v信',
  '私聊',
  'telegram',
  'whatsapp',
  '扫码加',
  // 广告 / 灰产
  '代开发票',
  '办理证件',
  '办证',
  '代考',
  '刷单',
  '兼职日结',
  '日赚',
  '月入过万',
  '点击领取',
  '免费领取',
  '优惠券群',
  '引流',
  '外链',
  'seo优化',
  '代理加盟',
  // 赌博 / 金融
  '博彩',
  '菠菜',
  '赌场',
  '棋牌',
  '时时彩',
  '六合彩',
  '首存',
  '返水',
  '套现',
  '贷款',
  'viagra',
  'casino',
  'loan',
];

/** 一次性邮箱：不是为了判死，只是给「垃圾」多一条依据 */
const DISPOSABLE_MAIL = [
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'temp-mail.org',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
];

/** 链接：完整 URL、www、以及裸域名都算，避免只写 `spam.top` 就绕过 */
const LINK_RE = /(https?:\/\/|www\.)[^\s]+|\b[\w-]+\.(?:com|cn|net|org|top|xyz|vip|cc|io|me|shop|site|info|biz)\b/gi;

export function looksSpam({ name = '', content = '', site = '', email = '' }) {
  const text = `${name} ${content} ${site}`.toLowerCase();
  if (SPAM_WORDS.some((w) => text.includes(w))) return '命中垃圾词';

  const links = (content.match(LINK_RE) || []).length;
  if (links > 2) return '链接过多';

  // 手机号 / QQ 号，且上下文在讲联系方式
  if (/(?:\+?86[-\s]?)?1[3-9]\d{9}/.test(content)) return '疑似手机号';
  if (/\b\d{5,11}\b/.test(content) && /(qq|微信|联系|私信)/i.test(text)) return '疑似联系方式';

  // 同一个字符连刷十几个，典型灌水
  if (/(.)\1{14,}/u.test(content)) return '重复灌水';

  // 一整段没有一个汉字/字母，多半是符号灌水
  if (!/[\p{L}\p{N}]/u.test(content)) return '内容无意义';
  if (content.trim().length < 2) return '内容过短';

  const domain = String(email).split('@')[1] || '';
  if (domain && DISPOSABLE_MAIL.includes(domain)) return '临时邮箱';
  return '';
}

/** 去掉空白与标点后比对，防止「同一句话换几个标点」刷屏 */
const normalizeText = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .slice(0, 200);

/* ------------------------------ 限流 / 自动拉黑 ------------------------------ */

/**
 * 限流状态落盘：内存版一重启就清零，等于给刷评论的人免费重开一局。
 * 结构很小，直接放在 data/comments.throttle.json，与评论数据同目录。
 */
const THROTTLE = join(DATA_DIR, 'comments.throttle.json');
const LIMIT = {
  /** 同一 IP：1 分钟 1 条、10 分钟 3 条 */
  burstWindow: 60 * 1000,
  burstMax: 1,
  window: 10 * 60 * 1000,
  windowMax: 3,
  /** 反复触发限流 / 被判垃圾：拉黑 30 分钟 */
  blockFor: 30 * 60 * 1000,
  hardThreshold: 3,
  /** 全站兜底：1 小时最多 40 条，防止多 IP 轮着刷把服务压住 */
  globalWindow: 60 * 60 * 1000,
  globalMax: 40,
};

let throttle = null;

function readThrottle() {
  if (throttle) return throttle;
  ensureDir();
  if (!existsSync(THROTTLE)) {
    throttle = { version: 1, ips: {}, global: [] };
    return throttle;
  }
  try {
    const parsed = JSON.parse(readFileSync(THROTTLE, 'utf8'));
    throttle = {
      version: 1,
      ips: parsed.ips && typeof parsed.ips === 'object' ? parsed.ips : {},
      global: Array.isArray(parsed.global) ? parsed.global : [],
    };
  } catch {
    throttle = { version: 1, ips: {}, global: [] };
  }
  return throttle;
}

async function persistThrottle() {
  ensureDir();
  const tmp = `${THROTTLE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(readThrottle(), null, 2)}\n`, 'utf8');
  await rename(tmp, THROTTLE);
}

const prune = (list, span) => {
  const now = Date.now();
  return list.filter((t) => now - t < span);
};

/**
 * 能不能发。返回 { ok } 或 { ok:false, reason, retryAfter }。
 * reason 直接给用户看，不暴露内部阈值细节。
 */
export async function checkLimit(ipHash) {
  const store = readThrottle();
  const now = Date.now();
  const rec = store.ips[ipHash] || { hits: [], strikes: [], blockedUntil: 0 };

  if (rec.blockedUntil && rec.blockedUntil > now) {
    return {
      ok: false,
      reason: '这个地址暂时被限制发言了，过一会儿再来',
      retryAfter: Math.ceil((rec.blockedUntil - now) / 1000),
    };
  }

  rec.hits = prune(rec.hits, LIMIT.window);
  rec.strikes = prune(rec.strikes, 60 * 60 * 1000);
  store.global = prune(store.global, LIMIT.globalWindow);
  store.ips[ipHash] = rec;

  if (store.global.length >= LIMIT.globalMax) {
    return { ok: false, reason: '评论太频繁了，歇一会儿再来', retryAfter: 600 };
  }
  if (rec.hits.some((t) => now - t < LIMIT.burstWindow)) {
    return { ok: false, reason: '发得太快了，一分钟后再试', retryAfter: 60 };
  }
  if (rec.hits.length >= LIMIT.windowMax) {
    return { ok: false, reason: '十分钟内已经发了好几条，歇一会儿再试', retryAfter: 300 };
  }
  return { ok: true };
}

/** 记一次成功写入（不管最终是 pending 还是 approved） */
export async function noteAccepted(ipHash) {
  const store = readThrottle();
  const rec = store.ips[ipHash] || { hits: [], strikes: [], blockedUntil: 0 };
  rec.hits = prune(rec.hits, LIMIT.window);
  rec.hits.push(Date.now());
  store.ips[ipHash] = rec;
  store.global = prune(store.global, LIMIT.globalWindow);
  store.global.push(Date.now());
  await persistThrottle();
}

/** 记一次违规：限流还硬发、或内容被判垃圾，累计到阈值就自动拉黑 */
export async function noteViolation(ipHash, { reason = '' } = {}) {
  const store = readThrottle();
  const rec = store.ips[ipHash] || { hits: [], strikes: [], blockedUntil: 0 };
  rec.strikes = prune(rec.strikes, 60 * 60 * 1000);
  rec.strikes.push(Date.now());
  if (rec.strikes.length >= LIMIT.hardThreshold) {
    rec.blockedUntil = Date.now() + LIMIT.blockFor;
    rec.strikes = [];
  }
  store.ips[ipHash] = rec;
  await persistThrottle();
  return reason;
}

/** 兼容旧调用：只回答「限流了吗」，不落盘 */
export function rateLimited(ipHash) {
  const rec = readThrottle().ips[ipHash];
  if (!rec) return false;
  const now = Date.now();
  if (rec.blockedUntil && rec.blockedUntil > now) return true;
  const hits = prune(rec.hits || [], LIMIT.window);
  return hits.some((t) => now - t < LIMIT.burstWindow) || hits.length >= LIMIT.windowMax;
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

  // 重复内容：同一个人反复贴同一段，或全站短时间内出现一模一样的文本
  const fingerprint = normalizeText(input.content);
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const duplicated =
    fingerprint.length >= 8 &&
    store.comments.some(
      (c) =>
        new Date(c.createdAt).getTime() > dayAgo &&
        normalizeText(c.content) === fingerprint &&
        (c.ipHash === input.ipHash || c.status !== 'spam'),
    );

  // 提交过快：页面还没看完就发，基本是脚本（也给复制粘贴留了 1.5 秒）
  const tooFast =
    Number(input.loadedAt) > 0 && Date.now() - Number(input.loadedAt) < 1500;

  const spamReason = looksSpam(input) || (duplicated ? '重复内容' : '') || (tooFast ? '提交过快' : '');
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
    /* 置顶只由博主在前台/后台点，新评论一律不置顶 */
    pinned: false,
    pinnedAt: '',
  };

  // 管理员回复直接过审
  if (comment.isAdmin) comment.status = 'approved';

  store.comments.push(comment);
  await persist();
  if (!comment.isAdmin) {
    await noteAccepted(comment.ipHash);
    if (spamReason) await noteViolation(comment.ipHash, { reason: spamReason });
  }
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

/**
 * 置顶 / 取消置顶。只有顶层评论能置顶：楼中楼跟着父级排，
 * 单独把一条回复拎到顶部没有语义，也会把「回复谁」搞乱。
 */
export async function setPinned(id, pinned) {
  const store = readStore();
  const target = store.comments.find((c) => c.id === id);
  if (!target) return null;
  if (target.parentId && pinned) throw new Error('楼中楼不能单独置顶，置顶它所在的楼层即可');
  target.pinned = Boolean(pinned);
  target.pinnedAt = pinned ? new Date().toISOString() : '';
  await persist();
  return target;
}

export async function removeComment(id) {  const store = readStore();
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

/* ------------------------------ 点赞 / 举报 / 编辑 ------------------------------ */

/**
 * 点赞开关。只记 IP 哈希，不记明文；每层（评论或回复）各自独立计数。
 * 只有已通过的评论能被点赞，避免把待审内容顶上去。
 */
export async function toggleLike(id, ipHash) {
  const store = readStore();
  const target = store.comments.find((c) => c.id === id);
  if (!target || target.status !== 'approved') return null;
  const who = ipHash || 'anon';
  if (!Array.isArray(target.likeIps)) target.likeIps = [];
  const at = target.likeIps.indexOf(who);
  if (at >= 0) {
    target.likeIps.splice(at, 1);
  } else {
    if (target.likeIps.length >= 5000) return { id, likes: target.likeIps.length, liked: false };
    target.likeIps.push(who);
  }
  await persist();
  return { id, likes: target.likeIps.length, liked: at < 0 };
}

/**
 * 举报。同一个人只能举报一次；累计 3 次先把已通过的评论退回待审，
 * 由你在后台决定保留还是删除 —— 不做自动删除，避免被人恶意刷掉正常评论。
 */
export async function reportComment(id, { ipHash, reason = '' } = {}) {
  const store = readStore();
  const target = store.comments.find((c) => c.id === id);
  if (!target || target.status === 'spam') return null;
  const who = ipHash || 'anon';
  if (!Array.isArray(target.reports)) target.reports = [];
  if (target.reports.some((r) => r.ipHash === who)) {
    return { id, reports: target.reports.length, already: true, status: target.status };
  }
  target.reports.push({ ipHash: who, reason: clean(reason, 120), at: new Date().toISOString() });
  if (target.reports.length >= 3 && target.status === 'approved') target.status = 'pending';
  await persist();
  return { id, reports: target.reports.length, already: false, status: target.status };
}

/** 后台改内容（错字、去掉不该出现的链接），不改变审核状态 */
export async function editComment(id, { content, name } = {}) {
  const store = readStore();
  const target = store.comments.find((c) => c.id === id);
  if (!target) return null;
  if (content !== undefined) {
    const next = clean(content, MAX_LEN.content);
    if (!next) throw new Error('内容不能为空');
    target.content = next;
  }
  if (name !== undefined) {
    const next = clean(name, MAX_LEN.name);
    if (!next) throw new Error('昵称不能为空');
    target.name = next;
  }
  target.editedAt = new Date().toISOString();
  await persist();
  return target;
}

/** 批量操作：approve / spam / delete，返回实际影响的条数 */
export async function bulkComments(action, ids = []) {
  const list = [...new Set(ids.map((id) => String(id || '')).filter(Boolean))].slice(0, 200);
  if (!list.length) return { affected: 0 };
  let affected = 0;
  if (action === 'delete') {
    for (const id of list) {
      if (findComment(id)) affected += await removeComment(id);
    }
    return { affected };
  }
  const status = action === 'approve' ? 'approved' : action === 'spam' ? 'spam' : null;
  if (!status) throw new Error('不支持的批量操作');
  for (const id of list) {
    const updated = await setStatus(id, status);
    if (updated) affected += 1;
  }
  return { affected };
}

function publicShape(c, ipHash = '') {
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
    pinned: Boolean(c.pinned),
    likes: Array.isArray(c.likeIps) ? c.likeIps.length : 0,
    liked: Boolean(ipHash) && Array.isArray(c.likeIps) && c.likeIps.includes(ipHash),
  };
}

/**
 * 某个页面下已通过的评论，按父子组织成两层（楼中楼只做一层，够用且不失控）。
 * 置顶的楼层排在最前面：它们也在分页里，只是永远先出现。
 */
export function publicThread(postSlug, { page = 1, size = 20, ipHash = '' } = {}) {
  const approved = readStore()
    .comments.filter((c) => c.postSlug === postSlug && c.status === 'approved')
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

  const roots = approved.filter((c) => !c.parentId || !approved.some((p) => p.id === c.parentId));
  const pinnedFirst = [...roots].sort((a, b) => {
    const pin = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pin) return pin;
    /* 都置顶时，后置顶的更靠前；都没置顶就按时间正序 */
    if (a.pinned && b.pinned) return String(b.pinnedAt || '').localeCompare(String(a.pinnedAt || ''));
    return a.createdAt < b.createdAt ? -1 : 1;
  });
  const total = pinnedFirst.length;
  const totalAll = approved.length;
  const start = (page - 1) * size;
  const slice = pinnedFirst.slice(start, start + size);

  const items = slice.map((root) => {
    const replies = approved
      .filter((c) => c.parentId === root.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      .map((c) => publicShape(c, ipHash));
    return { ...publicShape(root, ipHash), replies };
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

/** 后台列表：带文章标题、按状态 / 文章筛，并给出按文章的计数供下拉用 */
export function adminList({ status = '', q = '', post = '' } = {}) {
  let list = allComments();
  if (status) list = list.filter((c) => c.status === status);
  if (post) list = list.filter((c) => c.postSlug === post);
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter((c) =>
      [c.name, c.email, c.content, c.postTitle, c.postSlug].join(' ').toLowerCase().includes(needle),
    );
  }
  const stats = { all: 0, pending: 0, approved: 0, spam: 0 };
  const facets = new Map();
  for (const c of readStore().comments) {
    stats.all += 1;
    stats[c.status] = (stats[c.status] || 0) + 1;
    const entry = facets.get(c.postSlug) || { slug: c.postSlug, title: c.postTitle || c.postSlug, count: 0 };
    entry.count += 1;
    if (c.postTitle) entry.title = c.postTitle;
    facets.set(c.postSlug, entry);
  }
  return {
    items: list,
    stats,
    config: getConfig(),
    posts: [...facets.values()].sort((a, b) => b.count - a.count),
  };
}

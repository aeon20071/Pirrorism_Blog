/**
 * 后台鉴权：一个账号 + scrypt 哈希 + 内存会话。
 *
 * 设计取舍：
 * - 只在本机 127.0.0.1 监听，所以不引第三方登录、不做注册，一个账号够用。
 * - 密码支持两种写法：ADMIN_PASSWORD_HASH（scrypt，推荐）和 ADMIN_PASSWORD（明文，
 *   图省事）。两者都没有时自动生成一个随机密码写进 .env 并打印在控制台，
 *   这样第一次启动不会被"没配密码"卡住。
 * - 会话存内存：进程重启要重新登录。对单机后台来说这是优点（重启即失效）。
 * - 所有写操作要求 X-Admin-Token 头，值与会话里的一致；跨站表单/JC 无法自带这个头，
 *   顺带把 CSRF 挡在外面。
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { appendEnv } from './env.mjs';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SESSION_TTL = 1000 * 60 * 60 * 12; // 12 小时
const REMEMBER_TTL = 1000 * 60 * 60 * 24 * 30; // 30 天
const COOKIE = 'pir_admin';

/** 已退出登录的会话；只在内存里，进程重启就清空（Cookie 本身也过期了） */
const revoked = new Map();
const attempts = new Map();

export function hashPassword(password) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

function verifyHash(password, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  const actual = scryptSync(password, salt, expected.length, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const adminUser = () => process.env.ADMIN_USER || 'allen';

/** 首次启动兜底：生成随机密码写进 .env，返回明文好让调用方打印一次。 */
export async function ensureCredentials() {
  if (process.env.ADMIN_PASSWORD_HASH) return { generated: null };
  if (process.env.ADMIN_PASSWORD) return { generated: null };
  const password = randomBytes(9).toString('base64url');
  await appendEnv(
    'ADMIN_PASSWORD',
    password,
    '本地后台（admin/）登录密码。首次启动自动生成，可改成自己的；也可换用 ADMIN_PASSWORD_HASH。',
  );
  process.env.ADMIN_PASSWORD = password;
  return { generated: password };
}

export function checkPassword(username, password) {
  if (username !== adminUser()) return false;
  if (process.env.ADMIN_PASSWORD_HASH) return verifyHash(password, process.env.ADMIN_PASSWORD_HASH);
  const expected = String(process.env.ADMIN_PASSWORD || '');
  if (!expected) return false;
  const a = Buffer.from(String(password));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** 登录失败限速：同一 IP 连续失败 8 次锁 5 分钟，省得被人拿字典刷。 */
export function tooManyAttempts(ip) {
  const rec = attempts.get(ip);
  if (!rec) return false;
  if (Date.now() > rec.until) {
    attempts.delete(ip);
    return false;
  }
  return rec.count >= 8;
}

export function noteAttempt(ip, ok) {
  if (ok) {
    attempts.delete(ip);
    return;
  }
  const rec = attempts.get(ip) || { count: 0, until: 0 };
  rec.count += 1;
  rec.until = Date.now() + 1000 * 60 * 5;
  attempts.set(ip, rec);
}

/**
 * 会话改成「自签名 Cookie」而不是内存表。
 *
 * 原因：要支持「30 天记住我」。内存会话一重启就没了，用户第二天打开又得登录，
 * 那这个勾选框就是假的。这里把过期时间和随机令牌签进 Cookie 本体，服务重启
 * 照样认得（签名密钥来自后台密码，改密码即让所有旧 Cookie 失效）。
 */
const sessionSecret = () =>
  process.env.ADMIN_SESSION_SECRET ||
  process.env.ADMIN_PASSWORD_HASH ||
  process.env.ADMIN_PASSWORD ||
  'pirrorism-admin-local';

const sign = (body) => createHmac('sha256', sessionSecret()).update(body).digest('base64url').slice(0, 32);

/** 返回 Cookie 的值：`<过期时间戳>.<随机令牌>.<签名>` */
export function createSession({ remember = false } = {}) {
  const exp = Date.now() + (remember ? REMEMBER_TTL : SESSION_TTL);
  const body = `${exp}.${randomBytes(18).toString('hex')}`;
  return `${body}.${sign(body)}`;
}

export function sessionFrom(req) {
  const id = parseCookies(req.headers.cookie || '')[COOKIE];
  if (!id) return null;
  const parts = String(id).split('.');
  if (parts.length !== 3) return null;
  const [expStr, token, sig] = parts;
  const expires = Number(expStr);
  if (!Number.isFinite(expires) || Date.now() > expires) return null;
  if (sign(`${expStr}.${token}`) !== sig) return null;
  const until = revoked.get(id);
  if (until && until > Date.now()) return null;
  return { id, token, expires };
}

export function destroySession(id) {
  if (!id) return;
  const expires = Number(String(id).split('.')[0]) || Date.now() + SESSION_TTL;
  revoked.set(id, expires);
  // 顺手清掉已经过期的记录，别让这张表无限长
  if (revoked.size > 50) {
    const now = Date.now();
    for (const [key, until] of revoked) if (until < now) revoked.delete(key);
  }
}

export function cookieFor(id) {
  const expires = Number(String(id).split('.')[0]) || Date.now() + SESSION_TTL;
  const maxAge = Math.max(0, Math.round((expires - Date.now()) / 1000));
  return `${COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function parseCookies(header) {
  const out = {};
  for (const chunk of header.split(';')) {
    const i = chunk.indexOf('=');
    if (i < 0) continue;
    out[chunk.slice(0, i).trim()] = decodeURIComponent(chunk.slice(i + 1).trim());
  }
  return out;
}

/** 写操作的第二道锁。 */
export function tokenOk(req, session) {
  const sent = req.headers['x-admin-token'];
  return Boolean(session && sent && sent === session.token);
}

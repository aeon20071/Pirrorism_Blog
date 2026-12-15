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
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { appendEnv } from './env.mjs';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SESSION_TTL = 1000 * 60 * 60 * 12; // 12 小时
const COOKIE = 'pir_admin';

const sessions = new Map();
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

export function createSession() {
  const id = randomBytes(24).toString('hex');
  sessions.set(id, { expires: Date.now() + SESSION_TTL, token: randomBytes(18).toString('hex') });
  return id;
}

export function sessionFrom(req) {
  const id = parseCookies(req.headers.cookie || '')[COOKIE];
  if (!id) return null;
  const s = sessions.get(id);
  if (!s) return null;
  if (Date.now() > s.expires) {
    sessions.delete(id);
    return null;
  }
  s.expires = Date.now() + SESSION_TTL; // 滑动续期
  return { id, ...s };
}

export function destroySession(id) {
  sessions.delete(id);
}

export function cookieFor(id) {
  return `${COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`;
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

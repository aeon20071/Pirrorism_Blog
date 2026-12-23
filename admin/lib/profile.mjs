/**
 * 站点配置文件的读写（src/data/site.json）。
 *
 * 为什么用一份 JSON 而不是去改 config.ts：后台写源码要拿正则去戳 TS 字面量，
 * 少一个引号就把构建弄挂。JSON 能结构化校验、能原子替换，前台 build 时直接
 * import，运行时零请求。
 *
 * 白名单式合并：只接受 frontend 真的会读的字段，多传的键一律丢掉。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { paths } from './env.mjs';

const STORE = join(paths.root, 'src', 'data', 'site.json');

export const DEFAULT_PROFILE = {
  site: {
    title: 'Pirrorism Blog',
    tagline: '记录技术、折腾与一些没写完的想法',
    description: 'Allen Lau 的个人博客 —— 基于 Astro + Tailwind CSS，视觉遵循 Fluent 2 Design System。',
  },
  author: {
    name: 'Allen Lau',
    avatar: '/media/images/avatar.jpg',
    bio: '在太原写代码，也写点别的。',
    location: '太原',
  },
  contacts: { github: 'aeon20071', mail: 'aeolian20071@foxmail.com', douyin: 'AllenLau777' },
  themeColor: '#0f6cbd',
  pages: { archive: true, bookmarks: true },
  hiddenCategories: [],
};

const clone = (value) => JSON.parse(JSON.stringify(value));

const text = (value, fallback, max) => {
  if (typeof value !== 'string') return fallback;
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return clean.slice(0, max);
};

/** 只留 #rgb / #rrggbb，统一成六位小写 */
export function cleanColor(value, fallback = DEFAULT_PROFILE.themeColor) {
  const raw = String(value || '').trim().toLowerCase();
  const short = /^#?([0-9a-f]{3})$/.exec(raw);
  if (short) return `#${[...short[1]].map((c) => c + c).join('')}`;
  const full = /^#?([0-9a-f]{6})$/.exec(raw);
  return full ? `#${full[1]}` : fallback;
}

/** GitHub 允许贴整条主页地址，落盘只存账号，前台再拼回去 */
export function cleanGithub(value, fallback = DEFAULT_PROFILE.contacts.github) {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  const fromUrl = /github\.com\/([A-Za-z0-9-]{1,39})/i.exec(raw);
  const handle = fromUrl ? fromUrl[1] : raw.replace(/^@/, '');
  return /^[A-Za-z0-9-]{1,39}$/.test(handle) ? handle : fallback;
}

const cleanMail = (value, fallback) => {
  const raw = String(value || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw) ? raw.slice(0, 120) : fallback;
};

const cleanDouyin = (value, fallback) => {
  const raw = String(value || '').trim().replace(/^@/, '');
  return /^[\w.-]{2,40}$/.test(raw) ? raw : fallback;
};

const cleanAvatar = (value, fallback) => {
  const raw = String(value || '').trim();
  if (/^\/media\/[\w\-./%]+\.(png|jpe?g|webp|avif|gif)$/i.test(raw)) return raw;
  if (/^https?:\/\/[^\s]+\.(png|jpe?g|webp|avif|gif)(\?[^\s]*)?$/i.test(raw)) return raw.slice(0, 400);
  return fallback;
};

export function readProfile() {
  if (!existsSync(STORE)) return clone(DEFAULT_PROFILE);
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    return mergeProfile(parsed);
  } catch {
    // 文件坏了先别覆盖它：返回默认值，前台还能构建，人工去看一眼
    return clone(DEFAULT_PROFILE);
  }
}

/** 把任意输入收敛成合法配置（读写两条路共用） */
export function mergeProfile(input = {}) {
  const d = DEFAULT_PROFILE;
  const p = input && typeof input === 'object' ? input : {};
  const site = p.site && typeof p.site === 'object' ? p.site : {};
  const author = p.author && typeof p.author === 'object' ? p.author : {};
  const contacts = p.contacts && typeof p.contacts === 'object' ? p.contacts : {};
  const pages = p.pages && typeof p.pages === 'object' ? p.pages : {};

  const hidden = Array.isArray(p.hiddenCategories) ? p.hiddenCategories : d.hiddenCategories;
  const seen = new Set();

  return {
    site: {
      title: text(site.title, d.site.title, 60),
      tagline: text(site.tagline, d.site.tagline, 80),
      description: text(site.description, d.site.description, 200),
    },
    author: {
      name: text(author.name, d.author.name, 40),
      avatar: cleanAvatar(author.avatar, d.author.avatar),
      bio: text(author.bio, d.author.bio, 120),
      location: text(author.location, d.author.location, 20),
    },
    contacts: {
      github: cleanGithub(contacts.github, d.contacts.github),
      mail: cleanMail(contacts.mail, d.contacts.mail),
      douyin: cleanDouyin(contacts.douyin, d.contacts.douyin),
    },
    themeColor: cleanColor(p.themeColor, d.themeColor),
    pages: {
      archive: pages.archive === undefined ? d.pages.archive : Boolean(pages.archive),
      bookmarks: pages.bookmarks === undefined ? d.pages.bookmarks : Boolean(pages.bookmarks),
    },
    hiddenCategories: hidden
      .map((name) => String(name || '').trim())
      .filter((name) => {
        if (!name || name.length > 20 || seen.has(name)) return false;
        seen.add(name);
        return true;
      })
      .slice(0, 12),
  };
}

export async function saveProfile(patch) {
  const current = readProfile();
  // 浅合并到字段级，前后端都可以只传改动的部分
  const next = mergeProfile({
    ...current,
    ...(patch || {}),
    site: { ...current.site, ...(patch?.site || {}) },
    author: { ...current.author, ...(patch?.author || {}) },
    contacts: { ...current.contacts, ...(patch?.contacts || {}) },
    pages: { ...current.pages, ...(patch?.pages || {}) },
    hiddenCategories: patch?.hiddenCategories ?? current.hiddenCategories,
    themeColor: patch?.themeColor ?? current.themeColor,
  });

  if (!existsSync(dirname(STORE))) mkdirSync(dirname(STORE), { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
  return next;
}

export const profilePath = () => STORE;

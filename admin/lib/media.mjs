/**
 * 媒体库：public/media 下的文件增删查。
 * 上传按扩展名自动归到 images / video / audio / files 四个目录，
 * 和 README「媒体资源」章节、内容 schema 里的 attachments.type 一一对应。
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { paths } from './env.mjs';

const GROUPS = {
  image: { dir: 'images', exts: ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg'] },
  audio: { dir: 'audio', exts: ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac'] },
  video: { dir: 'video', exts: ['.mp4', '.webm', '.mov', '.m4v', '.mkv'] },
  file: { dir: 'files', exts: ['.pdf', '.zip', '.txt', '.json', '.csv', '.xlsx', '.docx', '.pptx'] },
};

export const kindOf = (name) => {
  const ext = extname(name).toLowerCase();
  for (const [kind, cfg] of Object.entries(GROUPS)) {
    if (cfg.exts.includes(ext)) return kind;
  }
  return 'file';
};

export function listMedia() {
  const root = paths.media;
  if (!existsSync(root)) return { items: [], usage: summary([]) };
  const items = [];
  for (const group of readdirSync(root)) {
    const dir = join(root, group);
    if (!statSync(dir).isDirectory()) continue;
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const stat = statSync(full);
      if (!stat.isFile()) continue;
      items.push({
        name,
        group,
        path: `/media/${group}/${name}`,
        size: stat.size,
        modified: stat.mtimeMs,
        kind: kindOf(name),
      });
    }
  }
  items.sort((a, b) => b.modified - a.modified);
  return { items, usage: summary(items) };
}

function summary(items) {
  const byKind = {};
  let total = 0;
  for (const it of items) {
    byKind[it.kind] = (byKind[it.kind] || 0) + it.size;
    total += it.size;
  }
  return { total, count: items.length, byKind };
}

const safeName = (name) =>
  String(name || '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(-80) || `file-${Date.now()}`;

export async function saveUpload(filename, buffer) {
  const kind = kindOf(filename);
  const dir = join(paths.media, GROUPS[kind].dir);
  await mkdir(dir, { recursive: true });
  const ext = extname(filename).toLowerCase();
  const base = safeName(filename.slice(0, filename.length - extname(filename).length));
  let name = `${base}${ext}`;
  let n = 1;
  while (existsSync(join(dir, name))) {
    name = `${base}-${n++}${ext}`;
  }
  await writeFile(join(dir, name), buffer);
  return { path: `/media/${GROUPS[kind].dir}/${name}`, name, kind, size: buffer.length };
}

export async function deleteMedia(publicPath) {
  // 前端传来的是 /media/images/x.png 这种公开路径；先统一成正斜杠再剥前缀，
  // 否则 Windows 上 normalize 会把它变成 \media\...，拼出来的路径根本不存在。
  const target = resolveMediaPath(publicPath);
  await unlink(target);
  return { path: publicPath };
}

/** 把公开路径解析成磁盘路径，顺带挡住 ../ 这类越界 */
export function resolveMediaPath(publicPath) {
  const rel = String(publicPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^media\//, '');
  if (!rel) throw new Error('路径为空');
  const target = resolve(paths.media, rel);
  const rootWithSep = resolve(paths.media) + sep;
  if (!target.startsWith(rootWithSep)) throw new Error('路径越界');
  if (!existsSync(target)) throw new Error('文件不存在');
  if (!statSync(target).isFile()) throw new Error('不是文件');
  return target;
}

/** 批量删除：单个失败不影响其它，前端把失败的列出来 */
export async function deleteMediaMany(list) {
  const deleted = [];
  const failed = [];
  for (const path of list || []) {
    try {
      await deleteMedia(path);
      deleted.push(path);
    } catch (err) {
      failed.push({ path, error: err.message });
    }
  }
  return { deleted, failed };
}

/**
 * 替换同名文件：路径不变，只换内容。
 * 文章里引用的是 /media/images/x.png，换图不该让所有引用失效，所以不做「删旧建新」。
 */
export async function replaceMedia(publicPath, buffer) {
  const target = resolveMediaPath(publicPath);
  if (!buffer?.length) throw new Error('没有收到文件内容');
  await writeFile(target, buffer);
  const stat = statSync(target);
  return {
    path: publicPath,
    size: stat.size,
    modified: stat.mtimeMs,
  };
}

export const mediaRoot = () => paths.media;
export const relativeToMedia = (full) => relative(paths.media, full).split(sep).join('/');

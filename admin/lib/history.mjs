/**
 * 文章的修订历史与回滚。
 *
 * 不另建版本库：正文本来就是 `src/content/blog/*.md`，每次改动都有一次提交，
 * 所以 `git log` 就是现成的版本表，`git show sha:file` 就是那一版的内容。
 * 这里只负责把这两条命令包装成「列表 / 看某一版 / 恢复到某一版」。
 *
 * 三条底线：
 * - 只认 src/content/blog 下的文件，只认 40 位以内十六进制 sha，别的一律拒；
 * - 恢复是写工作区，不提交也不推送，改完在「构建与发布」里看一眼 diff 再决定；
 * - 恢复前把磁盘上的旧内容另存一份到 data/restore-backup/，手滑了还能捞回来。
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { writeFile, rename } from 'node:fs/promises';
import { basename, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { paths } from './env.mjs';
import { fileFor, readPost } from './content.mjs';

const run = promisify(execFile);
const SHA_RE = /^[0-9a-f]{7,40}$/i;

const git = async (args) => {
  const { stdout, stderr } = await run('git', args, {
    cwd: paths.root,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  }).catch((err) => ({
    stdout: String(err.stdout || ''),
    stderr: String(err.stderr || err.message || ''),
  }));
  return { out: stdout, err: stderr };
};

/** 仓库内的相对路径（git 只认正斜杠） */
function relOf(file) {
  const full = resolve(file);
  const root = resolve(paths.root) + sep;
  if (!full.startsWith(resolve(paths.content) + sep)) throw new Error('只能看文章目录里的文件历史');
  return relative(paths.root, full).split(sep).join('/');
}

/** 某一篇文章的提交列表，最近的在前。 */
export async function listHistory(slug) {
  const post = readPost(slug);
  if (!post) throw new Error('文章不存在');
  const file = fileFor(slug);
  const rel = relOf(file);

  // --follow 会跟着改名走；格式化用 0x1f 分隔，标题里有空格也不怕
  const { out, err } = await git([
    'log',
    '--follow',
    '--date=short',
    '--pretty=format:%H%x1f%h%x1f%ad%x1f%an%x1f%s',
    '--',
    rel,
  ]);
  if (!out.trim()) {
    // 新写的、还没提交过的文章：历史为空不是错误
    return { slug, file: rel, commits: [], note: err.includes('HEAD') ? '' : '这篇还没有提交记录' };
  }

  const commits = out
    .trim()
    .split('\n')
    .map((line) => {
      const [sha, short, date, author, subject] = line.split('\x1f');
      return { sha, short, date, author, subject };
    })
    .filter((c) => SHA_RE.test(c.sha || ''));

  return { slug, file: rel, commits };
}

/** 确认 sha 是一次真实提交，且改过这个文件（防止拿任意对象 id 来读）。 */
async function assertCommitTouches(sha, rel) {
  if (!SHA_RE.test(sha)) throw new Error('版本号不合法');
  const check = await git(['cat-file', '-e', `${sha}^{commit}`]);
  if (check.err) throw new Error('没有这个提交');
  const touched = await git(['log', '-1', '--format=%H', sha, '--', rel]);
  if (!touched.out.trim()) throw new Error('这次提交没有改过这个文件');
}

/** 某一版的内容 + 这次提交对这篇的 diff。 */
export async function readHistoryEntry(slug, sha) {
  const post = readPost(slug);
  if (!post) throw new Error('文章不存在');
  const rel = relOf(fileFor(slug));
  await assertCommitTouches(sha, rel);

  const meta = await git(['show', '-s', '--date=iso', '--pretty=format:%H%x1f%h%x1f%ai%x1f%an%x1f%s', sha]);
  const [full, short, date, author, subject] = meta.out.trim().split('\x1f');

  const blob = await git(['show', `${sha}:${rel}`]);
  const diff = await git(['show', '--format=', '--unified=3', sha, '--', rel]);

  return {
    slug,
    sha: full,
    short,
    date,
    author,
    subject,
    content: blob.err ? '' : blob.out,
    available: !blob.err,
    diff: diff.out,
  };
}

/**
 * 把某一版写回工作区。
 *
 * 不自动提交：恢复之后你应该先看 diff（构建与发布页），确认没把别的段落带回去，
 * 再决定提交信息。旧内容会另存到 data/restore-backup/，覆盖是可逆的。
 */
export async function restoreHistoryEntry(slug, sha) {
  const post = readPost(slug);
  if (!post) throw new Error('文章不存在');
  const file = fileFor(slug);
  const rel = relOf(file);
  await assertCommitTouches(sha, rel);

  const blob = await git(['show', `${sha}:${rel}`]);
  if (blob.err || !blob.out) throw new Error('这个版本里读不到文件内容（可能改过文件名）');

  const dir = join(paths.root, 'data', 'restore-backup');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = join(dir, `${basename(file, '.md')}-${stamp}.md`);
  if (existsSync(file)) writeFileSync(backup, readFileSync(file), 'utf8');

  const tmp = `${file}.tmp`;
  await writeFile(tmp, blob.out, 'utf8');
  await rename(tmp, file);

  return {
    slug,
    sha,
    file: rel,
    backup: relative(paths.root, backup).split(sep).join('/'),
    post: readPost(slug),
  };
}

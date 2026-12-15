/**
 * 运维动作：git 状态 / 提交 / 推送、构建任务。
 *
 * 原则：后台只做"看得见后果"的操作。
 * - 提交和推送分成两个按钮，提交前先把 diff 摆出来，按用户约定不自动推送。
 * - 构建是子进程，日志进内存环形缓冲，前端轮询拿增量，不搞 WebSocket。
 */
import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { paths } from './env.mjs';

const run = promisify(execFile);

let gitCache = null;

const git = async (args) => {
  try {
    const { stdout, stderr } = await run('git', args, {
      cwd: paths.root,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    });
    return { out: stdout.trim(), err: stderr.trim(), code: 0 };
  } catch (err) {
    return {
      out: String(err.stdout || '').trim(),
      err: String(err.stderr || err.message || '').trim(),
      code: err.code || 1,
    };
  }
};

export async function gitStatus({ force = false } = {}) {
  // git status 在机械盘上要 2s+，发布页又每次进都读：给个短缓存，提交/推送后失效
  if (!force && gitCache && Date.now() - gitCache.at < 4000) return gitCache.value;

  const [branch, status, ahead, behind, log, diffStat, remote] = await Promise.all([
    git(['rev-parse', '--abbrev-ref', 'HEAD']),
    git(['status', '--porcelain=v1', '-uall']),
    git(['rev-list', '--count', '@{u}..HEAD']),
    git(['rev-list', '--count', 'HEAD..@{u}']),
    git(['log', '-3', '--pretty=format:%h%x09%ad%x09%s', '--date=short']),
    git(['diff', '--stat']),
    git(['remote', 'get-url', 'origin']),
  ]);
  const files = status.out
    ? status.out.split('\n').map((line) => ({
        code: line.slice(0, 2).trim() || '??',
        path: line.slice(3),
      }))
    : [];
  const stat = files.reduce((acc, f) => {
    if (f.code === '??' || f.code === 'A') acc.added += 1;
    else if (f.code === 'D') acc.deleted += 1;
    else acc.modified += 1;
    return acc;
  }, { added: 0, modified: 0, deleted: 0 });

  const value = {
    branch: branch.out || 'unknown',
    remote: remote.out,
    ahead: Number(ahead.out) || 0,
    behind: Number(behind.out) || 0,
    files,
    stat,
    diffStat: diffStat.out,
    recent: log.out ? log.out.split('\n').map((l) => l.split('\t')) : [],
    clean: files.length === 0,
  };
  gitCache = { at: Date.now(), value };
  return value;
}

export function invalidateGit() {
  gitCache = null;
}

export async function gitCommit(message) {
  const msg = String(message || '').trim();
  if (msg.length < 4) throw new Error('提交信息太短，写清楚改了什么');
  const add = await git(['add', '-A']);
  if (add.code !== 0) throw new Error(`git add 失败：${add.err || add.out}`);
  const commit = await git(['commit', '-m', msg]);
  if (commit.code !== 0) {
    const merged = `${commit.out}\n${commit.err}`.trim();
    if (/nothing to commit/i.test(merged)) throw new Error('没有可提交的改动');
    throw new Error(merged || 'git commit 失败');
  }
  const sha = await git(['rev-parse', '--short', 'HEAD']);
  invalidateGit();
  return { sha: sha.out, output: `${commit.out}\n${commit.err}`.trim() };
}

export async function gitPush() {
  const push = await git(['push', 'origin', 'HEAD', '--follow-tags']);
  if (push.code !== 0) throw new Error(push.err || push.out || 'git push 失败');
  invalidateGit();
  return { output: `${push.out}\n${push.err}`.trim() };
}

/* ------------------------------ 构建 ------------------------------ */

const state = {
  status: 'idle',
  startedAt: 0,
  finishedAt: 0,
  pages: 0,
  log: [],
  error: '',
};

const STATE_FILE = paths.state;

export function buildState() {
  if (state.status === 'idle' && existsSync(STATE_FILE)) {
    try {
      const saved = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
      return { ...saved, log: [], restored: true };
    } catch {
      /* 忽略损坏的状态文件 */
    }
  }
  return {
    status: state.status,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
    pages: state.pages,
    error: state.error,
    log: state.log.slice(-400),
  };
}

const pushLog = (line) => {
  state.log.push(line);
  if (state.log.length > 800) state.log.splice(0, state.log.length - 800);
};

export function startBuild() {
  if (state.status === 'running') return { started: false };
  state.status = 'running';
  state.startedAt = Date.now();
  state.finishedAt = 0;
  state.pages = 0;
  state.error = '';
  state.log = [];

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const child = spawn(npm, ['run', 'build'], {
    cwd: paths.root,
    shell: process.platform === 'win32',
    windowsHide: true,
    env: { ...process.env, FORCE_COLOR: '0' },
  });

  const onData = (buf) => {
    for (const line of buf.toString('utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      pushLog(line.replace(/\x1b\[[0-9;]*m/g, ''));
      const pages = /Found (\d+) files matching/.exec(line);
      if (pages) state.pages = Number(pages[1]);
    }
  };

  child.stdout.on('data', onData);
  child.stderr.on('data', onData);

  child.on('close', (code) => {
    state.finishedAt = Date.now();
    state.status = code === 0 ? 'ok' : 'fail';
    if (code !== 0) state.error = state.log.slice(-6).join('\n');
    try {
      writeFileSync(
        STATE_FILE,
        JSON.stringify(
          {
            status: state.status,
            startedAt: state.startedAt,
            finishedAt: state.finishedAt,
            pages: state.pages,
            error: state.error,
          },
          null,
          2,
        ),
        'utf8',
      );
    } catch {
      /* 状态文件写不了不影响构建结果 */
    }
  });

  return { started: true };
}

/* ------------------------------ 版本 ------------------------------ */

export function projectInfo() {
  const pkg = JSON.parse(readFileSync(join(paths.root, 'package.json'), 'utf8'));
  let siteUrl = '';
  let base = '';
  try {
    const cfg = readFileSync(join(paths.root, 'astro.config.mjs'), 'utf8');
    siteUrl = /const SITE_URL\s*=\s*'([^']+)'/.exec(cfg)?.[1] || '';
    base = /^\s*base:\s*'([^']+)'/m.exec(cfg)?.[1] || '';
  } catch {
    /* 配置读不到就不显示，不影响其它功能 */
  }
  return { name: pkg.name, version: pkg.version, description: pkg.description, siteUrl, base };
}

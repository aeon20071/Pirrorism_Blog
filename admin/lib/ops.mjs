/**
 * 运维动作：git 状态 / 提交 / 推送、构建任务。
 *
 * 原则：后台只做"看得见后果"的操作。
 * - 提交和推送分成两个按钮，提交前先把 diff 摆出来，按用户约定不自动推送。
 * - 构建是子进程，日志进内存环形缓冲，前端轮询拿增量，不搞 WebSocket。
 */
import { execFile, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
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

/** 单个文件的改动：已跟踪走 git diff，未跟踪直接给内容前 300 行 */
export async function gitFileDiff(file) {
  const clean = String(file || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean || clean.includes('..')) throw new Error('路径不合法');
  const tracked = await git(['ls-files', '--error-unmatch', '--', clean]);
  if (tracked.code === 0) {
    const res = await git(['diff', '--no-color', 'HEAD', '--', clean]);
    return { path: clean, tracked: true, diff: (res.out || res.err || '').trim() };
  }
  const abs = join(paths.root, clean);
  if (!existsSync(abs)) throw new Error('文件已经不在工作区里了');
  const text = readFileSync(abs, 'utf8').split(/\r?\n/);
  return {
    path: clean,
    tracked: false,
    diff: text
      .slice(0, 300)
      .map((line) => `+${line}`)
      .join('\n'),
    truncated: text.length > 300,
  };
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

/* 正在跑的构建进程。取消要连子进程树一起杀（npm → node → astro），
   只杀 npm 会让 astro 继续占着 dist。 */
let currentChild = null;

export function cancelBuild() {
  if (state.status !== 'running' || !currentChild) return { cancelled: false };
  const pid = currentChild.pid;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
    } else {
      process.kill(pid, 'SIGTERM');
    }
  } catch {
    /* 进程已经自己结束了 */
  }
  pushLog('已手动取消构建');
  state.status = 'fail';
  state.finishedAt = Date.now();
  state.error = '手动取消';
  currentChild = null;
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
    /* 状态文件写不了不影响 */
  }
  return { cancelled: true };
}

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
  currentChild = child;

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
    currentChild = null;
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

/* ------------------------------ 前台 dev ------------------------------ */

/**
 * 「打开站点」不能只丢个固定链接出去：选 3 只开后台时 4321 根本没人监听，
 * 点了就是 ERR_CONNECTION_REFUSED。这里让后台能自己拉一个 dev server，
 * 已经有人跑（比如 bat 选 1）就直接用现成的，不重复起。
 */
const DEV_PORT = 4321;
const PREVIEW_PORT = 4331;

const site = {
  child: null,
  starting: false,
  log: [],
  error: '',
};

const siteLog = (line) => {
  const clean = line.replace(/\x1b\[[0-9;]*m/g, '').trimEnd();
  if (!clean.trim()) return;
  site.log.push(clean);
  if (site.log.length > 200) site.log.splice(0, site.log.length - 200);
};

/**
 * 探一个端口上有没有站点。
 *
 * 用 TCP 连接而不是发 HTTP 请求：dev server 第一次请求要现编译页面，动辄好几秒，
 * 拿 1 秒超时去判断会把「刚起来」误判成「没起来」，然后又去抢同一个端口。
 * 端口能连上就算在跑，快且不受编译时间影响。
 * 两个地址都试：有人不带 --host 起 dev 时只监听 ::1（localhost 的 IPv6 那条）。
 */
function portOpen(host, port, ms = 600) {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(ms);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function probePort(port) {
  for (const host of ['127.0.0.1', 'localhost']) {
    if (await portOpen(host, port)) return `http://${host}:${port}/`;
  }
  return '';
}

export async function siteStatus() {
  const dev = await probePort(DEV_PORT);
  if (dev) return { running: true, starting: false, url: dev, port: DEV_PORT };

  const preview = await probePort(PREVIEW_PORT);
  if (preview) {
    return { running: true, starting: false, preview: true, url: preview, port: PREVIEW_PORT };
  }

  return {
    running: false,
    starting: site.starting,
    url: `http://127.0.0.1:${DEV_PORT}/`,
    port: DEV_PORT,
    error: site.error,
    log: site.log.slice(-14),
  };
}

export function startSite({ adminPort } = {}) {
  if (site.starting) return { starting: true };
  site.starting = true;
  site.error = '';
  site.log = [];

  // 交给看门狗：用当前 node 直接跑 astro cli，并在后台进程消失时收掉自己
  const supervisor = join(paths.root, 'admin', 'lib', 'dev-supervisor.mjs');
  const child = spawn(process.execPath, [supervisor, String(DEV_PORT)], {
    cwd: paths.root,
    windowsHide: true,
    // stdin 必须留着：它是「父进程还活着」的唯一信号，父进程一死管道就关
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      FORCE_COLOR: '0',
      // dev server 单独起时也要连到当前后台，否则评论区指向旧端口
      PUBLIC_COMMENTS_API: adminPort ? `http://127.0.0.1:${adminPort}` : process.env.PUBLIC_COMMENTS_API,
    },
  });
  site.child = child;

  const onData = (buf) => String(buf).split(/\r?\n/).forEach(siteLog);
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);

  child.on('error', (err) => {
    site.starting = false;
    site.child = null;
    site.error = err.message;
  });

  child.on('close', (code) => {
    site.starting = false;
    site.child = null;
    if (code) site.error = site.log.slice(-4).join('\n') || `dev server 退出（code ${code}）`;
  });

  return { starting: true };
}

export function stopSite() {
  const child = site.child;
  if (!child) return;
  site.child = null;
  site.starting = false;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    /* 关不掉就算了，别在退出路径上抛错 */
  }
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

const fileInfo = (rel) => {
  const full = join(paths.root, rel);
  if (!existsSync(full)) return { path: rel, size: 0, modified: 0, exists: false };
  const stat = statSync(full);
  return { path: rel, size: stat.size, modified: stat.mtimeMs, exists: true };
};

/**
 * 设置页「运行时」卡片用的只读信息。
 * 都是能直接读到的事实：Node/Astro 版本、端口、数据文件大小。
 */
export function runtimeInfo({ port = 4322, devPort = 4321, posts = 0, media = null } = {}) {
  let astro = '';
  try {
    astro = JSON.parse(
      readFileSync(join(paths.root, 'node_modules', 'astro', 'package.json'), 'utf8'),
    ).version;
  } catch {
    astro = '未安装';
  }
  return {
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    astro,
    ports: { admin: port, dev: devPort, preview: 4331 },
    posts,
    media: media || { count: 0, total: 0 },
    data: ['data/comments.json', 'data/views.json', 'data/comments.throttle.json'].map(fileInfo),
  };
}

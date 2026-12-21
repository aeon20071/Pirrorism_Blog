#!/usr/bin/env node
/**
 * Pirrorism Blog 后台
 * ------------------------------------------------------------------
 * 一个只监听 127.0.0.1 的单进程服务：账号密码登录、读写 Markdown、
 * 媒体上传、内容统计、构建与 git 提交推送。零第三方框架、零运行时依赖
 * （yaml 随 Astro 已在依赖树里）。
 *
 * 启动：npm run admin，或双击 tools/PirrorismLauncher/PirrorismLauncher.exe 选「后台」（启动器也能连前台一起起）
 * 地址：http://127.0.0.1:4322/
 *
 * 刻意不做的事：
 * - 不做注册、不做多用户、不做权限模型 —— 单机单人，越简单越安全。
 * - 不监听 0.0.0.0。如果哪天要放到服务器，先读 README「后台」章节的注意事项。
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { loadEnv, paths } from './lib/env.mjs';
import {
  adminUser,
  checkPassword,
  clearCookie,
  cookieFor,
  createSession,
  destroySession,
  ensureCredentials,
  noteAttempt,
  parseCookies,
  sessionFrom,
  tokenOk,
  tooManyAttempts,
} from './lib/auth.mjs';
import { deletePost, listPosts, readPost, savePost, slugify, taxonomy } from './lib/content.mjs';
import { deleteMedia, listMedia, saveUpload } from './lib/media.mjs';
import {
  buildState,
  gitCommit,
  gitPush,
  gitStatus,
  projectInfo,
  siteStatus,
  startBuild,
  startSite,
  stopSite,
} from './lib/ops.mjs';
import {
  addComment,
  adminList,
  bulkComments,
  checkLimit,
  countsByPost,
  editComment,
  findComment,
  getConfig,
  makeChallenge,
  noteViolation,
  pendingCount,
  publicThread,
  regionOf,
  removeComment,
  reportComment,
  requestProfile,
  readStore,
  saveConfig,
  setStatus,
  toggleLike,
  verifyChallenge,
} from './lib/comments.mjs';
import { stats } from './lib/stats.mjs';
import { addView, readViews, viewCounts, viewsReport } from './lib/views.mjs';
import { fail, json, ok, parseMultipart, readBody, readJson } from './lib/http.mjs';

loadEnv();

const PORT = Number(process.env.ADMIN_PORT || 4322);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};

function sendFile(res, file, { cache = false, download = null } = {}) {
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  const stat = statSync(file);
  const headers = {
    'content-type': type,
    'content-length': stat.size,
    'cache-control': cache ? 'public, max-age=86400' : 'no-store',
  };
  if (download) headers['content-disposition'] = `attachment; filename="${encodeURIComponent(download)}"`;
  res.writeHead(200, headers);
  createReadStream(file).pipe(res);
}

const inside = (root, target) => resolve(target).startsWith(resolve(root) + sep);

/* ------------------------------ 路由 ------------------------------ */

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || HOST}`);
  const path = decodeURIComponent(url.pathname);
  const method = req.method || 'GET';

  try {
    if (path.startsWith('/api/')) return await handleApi(req, res, path, method, url);

    // —— 静态资源 ——
    if (path === '/' || path === '/index.html') {
      return sendFile(res, join(paths.ui, 'index.html'));
    }
    if (path.startsWith('/ui/')) {
      const file = join(paths.ui, normalize(path.slice(4)));
      if (existsSync(file) && inside(paths.ui, file)) return sendFile(res, file);
      return fail(res, 404, '资源不存在');
    }
    if (path === '/assets/fluent-tokens.css') {
      return sendFile(res, paths.tokens);
    }
    if (path.startsWith('/media/')) {
      const file = join(paths.root, 'public', normalize(path));
      if (existsSync(file) && inside(join(paths.root, 'public', 'media'), file)) {
        return sendFile(res, file, { cache: true });
      }
      return fail(res, 404, '文件不存在');
    }
    if (path === '/favicon.svg') {
      const file = join(paths.root, 'public', 'favicon.svg');
      if (existsSync(file)) return sendFile(res, file);
    }
    return fail(res, 404, '页面不存在');
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error(`[admin] ${method} ${path} →`, err);
    if (!res.headersSent) fail(res, status, err.message || '服务器错误');
  }
});

/* ------------------------------ API ------------------------------ */

async function handleApi(req, res, path, method, url) {
  // 登录相关不走会话校验
  if (path === '/api/login' && method === 'POST') return login(req, res);
  if (path === '/api/session' && method === 'GET') return sessionInfo(req, res);

  // 站点访客用的公开接口：不需要登录，只开这几个路径
  if (
    path === '/api/comments' ||
    path === '/api/comments/challenge' ||
    path === '/api/views' ||
    path === '/api/heat' ||
    /^\/api\/comments\/[\w-]{1,32}\/(like|report)$/.test(path)
  ) {
    return publicComments(req, res, path, method, url);
  }

  const session = sessionFrom(req);
  if (!session) return fail(res, 401, '未登录');

  if (path === '/api/logout' && method === 'POST') {
    destroySession(session.id);
    res.setHeader('set-cookie', clearCookie());
    return ok(res);
  }

  // 写操作要带 CSRF token
  const mutating = method !== 'GET' && method !== 'HEAD';
  if (mutating && !tokenOk(req, session)) return fail(res, 403, '缺少或错误的校验令牌，请刷新页面');

  if (path === '/api/info' && method === 'GET') {
    return ok(res, {
      info: projectInfo(),
      build: buildState(),
      settings: {
        contentDir: 'src/content/blog',
        mediaDir: 'public/media',
        port: PORT,
        giscusRepo: process.env.PUBLIC_GISCUS_REPO || '',
        giscusReady: Boolean(
          process.env.PUBLIC_GISCUS_REPO_ID && process.env.PUBLIC_GISCUS_CATEGORY_ID,
        ),
        comments: { pending: pendingCount(), moderation: getConfig().moderation },
      },
    });
  }

  if (path === '/api/stats' && method === 'GET') {
    return ok(res, { stats: stats() });
  }

  // 阅读量面板：累计 / 今日 / 近 7 天 / 近 30 天 + 每日曲线 + 单篇排行
  if (path === '/api/admin/views' && method === 'GET') {
    const report = viewsReport({ days: 30 });
    const titles = new Map(listPosts({ includeDraft: true }).map((p) => [`/posts/${p.slug}`, p]));
    const comments = countsByPost();
    return ok(res, {
      ...report,
      posts: report.posts.map((p) => {
        const meta = titles.get(p.slug);
        return {
          ...p,
          title: meta?.title || p.slug.replace('/posts/', ''),
          category: meta?.category || '',
          draft: Boolean(meta?.draft),
          comments: comments.get(p.slug) || 0,
        };
      }),
    });
  }

  if (path === '/api/taxonomy' && method === 'GET') {
    return ok(res, { taxonomy: taxonomy() });
  }

  // 数据导出：把评论、阅读量、文章元信息打成一个 JSON 文件下载。
  // 只导出「运行时数据 + 元信息」，正文本身在 git 里，不必重复打包。
  if (path === '/api/admin/export' && method === 'GET') {
    const stamp = new Date().toISOString().slice(0, 10);
    const payload = {
      exportedAt: new Date().toISOString(),
      project: 'pirrorism-blog',
      counts: {
        posts: listPosts({ includeDraft: true }).length,
        comments: readStore().comments.length,
      },
      posts: listPosts({ includeDraft: true }),
      views: readViews(),
      comments: readStore(),
      commentsConfig: getConfig(),
    };
    const body = JSON.stringify(payload, null, 2);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="pirrorism-backup-${stamp}.json"`,
      'Cache-Control': 'no-store',
    });
    return res.end(body);
  }

  if (path === '/api/posts' && method === 'GET') {
    return listRoute(res, url);
  }

  if (path === '/api/posts' && method === 'POST') {
    const payload = await readJson(req);
    const slug = payload.slug || slugify(payload.frontmatter?.title) || `post-${Date.now()}`;
    if (readPost(slug)) return fail(res, 409, `已存在同名文章：${slug}`);
    const saved = await savePost(slug, {
      frontmatter: payload.frontmatter || {},
      body: payload.body || '',
    });
    return ok(res, { post: readPost(saved.slug), created: saved.created });
  }

  const postMatch = /^\/api\/posts\/([^/]+)(\/duplicate)?$/.exec(path);
  if (postMatch) {
    const slug = postMatch[1];
    const post = readPost(slug);
    if (!post) return fail(res, 404, '文章不存在');

    if (method === 'GET') return ok(res, { post });

    if (method === 'PUT') {
      const payload = await readJson(req);
      await savePost(slug, {
        frontmatter: { ...post.frontmatter, ...(payload.frontmatter || {}) },
        body: payload.body !== undefined ? payload.body : post.body,
      });
      return ok(res, { post: readPost(slug) });
    }

    if (method === 'DELETE') {
      await deletePost(slug);
      return ok(res, { slug });
    }

    if (method === 'POST' && postMatch[2]) {
      const base = `${slug}-copy`;
      let candidate = base;
      let n = 1;
      while (readPost(candidate)) candidate = `${base}-${n++}`;
      await savePost(candidate, {
        frontmatter: { ...post.frontmatter, title: `${post.frontmatter.title}（副本）`, draft: true },
        body: post.body,
      });
      return ok(res, { slug: candidate });
    }
  }

  if (path === '/api/media' && method === 'GET') {
    return ok(res, { media: listMedia() });
  }

  if (path === '/api/media' && method === 'POST') {
    const buf = await readBody(req, 64 * 1024 * 1024);
    const parts = parseMultipart(buf, req.headers['content-type']);
    const uploaded = [];
    for (const part of parts) {
      if (!part.filename) continue;
      uploaded.push(await saveUpload(part.filename, part.data));
    }
    if (!uploaded.length) return fail(res, 400, '没有收到文件');
    return ok(res, { uploaded });
  }

  if (path === '/api/media' && method === 'DELETE') {
    const payload = await readJson(req);
    await deleteMedia(payload.path);
    return ok(res, { path: payload.path });
  }

  if (path === '/api/git' && method === 'GET') {
    // refresh=1 绕过 4s 缓存（发布页「刷新状态」按钮用）
    const force = new URL(req.url, 'http://127.0.0.1').searchParams.get('refresh') === '1';
    return ok(res, { git: await gitStatus({ force }) });
  }

  if (path === '/api/git/commit' && method === 'POST') {
    const payload = await readJson(req);
    const result = await gitCommit(payload.message);
    return ok(res, { ...result, git: await gitStatus() });
  }

  if (path === '/api/git/push' && method === 'POST') {
    const result = await gitPush();
    return ok(res, { ...result, git: await gitStatus() });
  }

  if (path === '/api/build' && method === 'POST') {
    return ok(res, { build: startBuild() });
  }

  if (path === '/api/build' && method === 'GET') {
    return ok(res, { build: buildState() });
  }

  /* ------------------------------ 前台站点 ------------------------------ */

  if (path === '/api/site/status' && method === 'GET') {
    return ok(res, { site: await siteStatus() });
  }

  if (path === '/api/site/start' && method === 'POST') {
    const current = await siteStatus();
    if (current.running) return ok(res, { site: current });
    return ok(res, { site: { ...startSite({ adminPort: PORT }), url: `http://127.0.0.1:4321/` } });
  }

  /* ------------------------------ 评论管理 ------------------------------ */

  if (path === '/api/admin/comments' && method === 'GET') {
    return ok(
      res,
      adminList({
        status: url.searchParams.get('status') || '',
        q: url.searchParams.get('q') || '',
        post: url.searchParams.get('post') || '',
      }),
    );
  }

  // 批量通过 / 标记垃圾 / 删除
  if (path === '/api/admin/comments/bulk' && method === 'POST') {
    const payload = await readJson(req);
    const result = await bulkComments(payload.action, payload.ids || []);
    return ok(res, { ...result, pending: pendingCount() });
  }

  if (path === '/api/admin/comments/settings' && method === 'POST') {
    const payload = await readJson(req);
    return ok(res, { config: await saveConfig(payload) });
  }

  // 改内容 / 改昵称
  const editMatch = /^\/api\/admin\/comments\/([\w-]{1,32})$/.exec(path);
  if (editMatch && method === 'PUT') {
    const target = findComment(editMatch[1]);
    if (!target) return fail(res, 404, '评论不存在');
    const payload = await readJson(req);
    const updated = await editComment(target.id, { content: payload.content, name: payload.name });
    return ok(res, { comment: updated });
  }

  const commentMatch = /^\/api\/admin\/comments\/([^/]+)\/(status|reply)$/.exec(path);
  if (commentMatch) {
    const target = findComment(commentMatch[1]);
    if (!target) return fail(res, 404, '评论不存在');
    const payload = await readJson(req);

    if (commentMatch[2] === 'status') {
      const updated = await setStatus(target.id, payload.status);
      return ok(res, { comment: updated });
    }

    const content = String(payload.content || '').trim();
    if (!content) return fail(res, 400, '回复内容不能为空');
    const profile = requestProfile(req);
    const reply = await addComment({
      postSlug: target.postSlug,
      postTitle: target.postTitle,
      parentId: target.parentId || target.id,
      name: '博主',
      email: '',
      content,
      isAdmin: true,
      ip: profile.ip,
      ipHash: profile.ipHash,
      region: '本机',
      device: profile.device,
    });
    return ok(res, { comment: reply });
  }

  if (path.startsWith('/api/admin/comments/') && method === 'DELETE') {
    const id = path.slice('/api/admin/comments/'.length);
    const removed = await removeComment(id);
    if (!removed) return fail(res, 404, '评论不存在');
    return ok(res, { removed });
  }

  return fail(res, 404, '接口不存在');
}

/* ------------------------------ 评论公开接口 ------------------------------ */

/** 站点是另一个源（4321 / 4331 / 线上域名），评论区必须带 CORS 头 */
function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-max-age', '86400');
}

async function publicComments(req, res, path, method, url) {
  cors(res);
  if (method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  if (path === '/api/comments/challenge' && method === 'GET') {
    return ok(res, { challenge: makeChallenge() });
  }

  // 阅读量：文章页打开时打一次，同一 IP 6 小时内只计一次
  if (path === '/api/views' && method === 'POST') {
    const payload = await readJson(req, 8 * 1024);
    const profile = requestProfile(req);
    const result = await addView({ slug: payload.slug, ipHash: profile.ipHash });
    if (!result) return fail(res, 400, '文章标识不对');
    return ok(res, result);
  }

  // 首页排序用的汇总：每篇的阅读数与已通过评论数
  if (path === '/api/heat' && method === 'GET') {
    const views = viewCounts();
    const comments = Object.fromEntries(countsByPost());
    return ok(res, { views, comments });
  }

  if (path === '/api/comments' && method === 'GET') {
    const slug = String(url.searchParams.get('slug') || '').trim();
    if (!slug) return fail(res, 400, '缺少 slug');
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const size = Math.min(50, Math.max(1, Number(url.searchParams.get('size') || 20)));
    const profile = requestProfile(req);
    const thread = publicThread(slug, { page, size, ipHash: profile.ipHash });
    return ok(res, { ...thread, config: { moderation: getConfig().moderation } });
  }

  // 点赞开关 / 举报：都按 IP 哈希去重，不需要登录
  const reaction = /^\/api\/comments\/([\w-]{1,32})\/(like|report)$/.exec(path);
  if (reaction && method === 'POST') {
    const profile = requestProfile(req);
    const id = reaction[1];
    if (reaction[2] === 'like') {
      const result = await toggleLike(id, profile.ipHash);
      if (!result) return fail(res, 404, '评论不存在或未通过审核');
      return ok(res, result);
    }
    const payload = await readJson(req, 4 * 1024).catch(() => ({}));
    const gate = await checkLimit(`${profile.ipHash}:report`);
    if (!gate.ok) return fail(res, 429, '举报太频繁了，先歇一会儿');
    const result = await reportComment(id, { ipHash: profile.ipHash, reason: payload.reason });
    if (!result) return fail(res, 404, '评论不存在');
    return ok(res, { ...result, accepted: true });
  }

  if (path === '/api/comments' && method === 'POST') {
    const payload = await readJson(req, 32 * 1024);
    // 蜜罐：正常用户看不到这个字段
    if (String(payload.hp || '').trim()) return ok(res, { accepted: false, status: 'approved' });

    const profile = requestProfile(req);
    const gate = await checkLimit(profile.ipHash);
    if (!gate.ok) {
      // 已被限流还继续撞，计入违规；累计几次自动拉黑，省得一直耗在这
      await noteViolation(profile.ipHash, { reason: '频繁提交' });
      res.setHeader('retry-after', String(gate.retryAfter || 60));
      return fail(res, 429, gate.reason, { retryAfter: gate.retryAfter || 60 });
    }

    if (!verifyChallenge(payload.challengeToken, payload.captcha)) {
      return fail(res, 400, '验证码不对，换一道再试', { code: 'CAPTCHA' });
    }

    const name = String(payload.name || '').trim();
    const email = String(payload.email || '').trim();
    const content = String(payload.content || '').trim();
    const slug = String(payload.slug || '').trim();

    if (!slug) return fail(res, 400, '缺少文章标识');
    if (name.length < 1) return fail(res, 400, '留个昵称吧');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, '邮箱格式不对');
    if (content.length < 2) return fail(res, 400, '评论太短了');

    // 只允许回复同一篇文章下已通过的评论
    let parentId = payload.parentId ? String(payload.parentId) : null;
    if (parentId) {
      const parent = findComment(parentId);
      if (!parent || parent.postSlug !== slug || parent.status !== 'approved') parentId = null;
    }

    const region = await regionOf(req);
    const saved = await addComment({
      postSlug: slug,
      postTitle: String(payload.title || '').trim(),
      parentId,
      name,
      email,
      site: payload.site,
      content,
      loadedAt: payload.loadedAt,
      ip: profile.ip,
      ipHash: profile.ipHash,
      region,
      device: profile.device,
    });

    return ok(res, {
      accepted: saved.status === 'approved',
      status: saved.status,
      moderation: getConfig().moderation,
      comment: saved.status === 'approved' ? publicComment(saved) : null,
      message:
        saved.status === 'approved'
          ? '评论已发布'
          : saved.status === 'spam'
            ? '这条评论被判定为垃圾内容，已转入后台待处理'
            : '已提交，等待博主审核',
    });
  }

  return fail(res, 404, '接口不存在');
}

function publicComment(c) {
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
    replies: [],
  };
}

/* ------------------------------ 具体处理 ------------------------------ */

async function login(req, res) {
  const ip = req.socket.remoteAddress || 'local';
  if (tooManyAttempts(ip)) return fail(res, 429, '尝试次数过多，请 5 分钟后再试');
  const payload = await readJson(req);
  const okLogin = checkPassword(String(payload.username || ''), String(payload.password || ''));
  noteAttempt(ip, okLogin);
  if (!okLogin) return fail(res, 401, '账号或密码不对');
  const id = createSession({ remember: payload.remember === true });
  const session = sessionFrom({ headers: { cookie: `pir_admin=${id}` } });
  res.setHeader('set-cookie', cookieFor(id));
  return ok(res, { user: adminUser(), token: session.token });
}

function sessionInfo(req, res) {
  const session = sessionFrom(req);
  if (!session) {
    return json(res, 401, { ok: false, error: '未登录', user: adminUser() });
  }
  return ok(res, { user: adminUser(), token: session.token, info: projectInfo() });
}

function listRoute(res, url) {
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const category = url.searchParams.get('category') || '';
  const tag = url.searchParams.get('tag') || '';
  const status = url.searchParams.get('status') || '';
  const sort = url.searchParams.get('sort') || 'date';

  let posts = listPosts();
  if (q) {
    posts = posts.filter((p) =>
      [p.title, p.description, p.slug, ...p.tags].join(' ').toLowerCase().includes(q),
    );
  }
  if (category) posts = posts.filter((p) => p.category === category);
  if (tag) posts = posts.filter((p) => p.tags.includes(tag));
  if (status === 'draft') posts = posts.filter((p) => p.draft);
  if (status === 'published') posts = posts.filter((p) => !p.draft);

  const sorters = {
    date: (a, b) => (a.pubDate < b.pubDate ? 1 : -1),
    title: (a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'),
    words: (a, b) => b.words - a.words,
    modified: (a, b) => b.modified - a.modified,
  };
  posts.sort(sorters[sort] || sorters.date);

  return ok(res, { posts, total: posts.length });
}

/* ------------------------------ 启动 ------------------------------ */

const bootstrap = await ensureCredentials();

server.listen(PORT, HOST, () => {
  const line = '─'.repeat(58);
  console.log(`\n${line}`);
  console.log('  Pirrorism Blog 后台');
  console.log(`  地址   http://${HOST}:${PORT}/`);
  console.log(`  账号   ${adminUser()}`);
  if (bootstrap.generated) {
    console.log(`  密码   ${bootstrap.generated}   ← 首次生成，已写入 .env`);
  } else {
    console.log('  密码   .env 里的 ADMIN_PASSWORD / ADMIN_PASSWORD_HASH');
  }
  console.log('  只监听本机，Ctrl+C 结束');
  console.log(`${line}\n`);
});

process.on('SIGINT', () => {
  stopSite();
  console.log('\n后台已停止。');
  process.exit(0);
});

// 后台窗口被直接关掉时，顺手带走由它拉起的 dev server，别留孤儿进程占着 4321
process.on('exit', stopSite);

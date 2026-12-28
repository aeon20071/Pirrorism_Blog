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
import { networkInterfaces } from 'node:os';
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
import {
  deleteMedia,
  deleteMediaMany,
  listMedia,
  replaceMedia,
  saveUpload,
} from './lib/media.mjs';
import { profilePath, readProfile, saveProfile } from './lib/profile.mjs';
import { clearBookmarks, listBookmarks, setBookmark } from './lib/bookmarks.mjs';
import { listCollections, saveCollections, setBookmarkCollection } from './lib/bookmarks.mjs';
import { addLike, likeCounts } from './lib/likes.mjs';
import { readLinks, saveLinks } from './lib/links.mjs';
import { notify, notifyStatus, notifyTest } from './lib/notify.mjs';
import { listHistory, readHistoryEntry, restoreHistoryEntry } from './lib/history.mjs';
import { healthReport } from './lib/health.mjs';
import { createPreview, listPreviews, prunePreviews, readPreview, revokePreview } from './lib/preview.mjs';
import { optimizeImages } from './lib/image-pipeline.mjs';
import { runScheduler, saveScheduler, schedulerStatus, startScheduler, stopScheduler } from './lib/scheduler.mjs';
import { themeCss, writeThemeRuntime } from './lib/theme.mjs';
import { designOverview, saveDesign } from './lib/design.mjs';
import { festivalOverview, saveFestivalConfig } from './lib/festivals.mjs';
import {
  announcementOverview,
  getAnnouncement,
  removeAnnouncement,
  saveAnnouncement,
} from './lib/announcements.mjs';
import {
  buildState,
  cancelBuild,
  gitCommit,
  gitFileDiff,
  gitPush,
  gitStatus,
  projectInfo,
  runtimeInfo,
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
  setPinned,
  setStatus,
  toggleLike,
  verifyChallenge,
} from './lib/comments.mjs';
import { stats } from './lib/stats.mjs';
import { addView, readViews, viewCounts, viewsReport } from './lib/views.mjs';
import { fail, json, ok, parseMultipart, readBody, readJson } from './lib/http.mjs';

loadEnv();

const PORT = Number(process.env.ADMIN_PORT || 4322);
/**
 * 默认只听本机。`ADMIN_LAN=1` 时改听 0.0.0.0，为的是把草稿预览链接发给同网段的人看 ——
 * 这时整个后台（含登录页）也一起暴露在局域网里，所以只在你需要发预览的那段时间开。
 */
const LAN = process.env.ADMIN_LAN === '1';
const HOST = LAN ? '0.0.0.0' : '127.0.0.1';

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

    // 草稿预览：链接本身就是凭据，不要求登录（要发给别人看的东西）
    if (path.startsWith('/preview/')) {
      return await servePreview(res, path.slice('/preview/'.length));
    }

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
    // 后台自己的品牌色阶：按 site.json 现算，不缓存，改完刷新就变
    if (path === '/assets/brand-theme.css') {
      const hex = url.searchParams.get('hex') || readProfile().themeColor;
      res.writeHead(200, {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'no-store',
      });
      res.end(themeCss(hex));
      return;
    }
    if (path.startsWith('/media/')) {
      const file = join(paths.root, 'public', normalize(path));
      if (existsSync(file) && inside(join(paths.root, 'public', 'media'), file)) {
        return sendFile(res, file, { cache: true });
      }
      return fail(res, 404, '文件不存在');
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
  // 「本人操作」类接口：前台是同源的另一个端口（4321 → 4322），要放行凭据与预检。
  // 只对本机来源放行；线上域名不在白名单里，前台拿到 401 就退回只读。
  if (path === '/api/session' || path.startsWith('/api/owner/')) {
    corsBookmarks(req, res);
    if (method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
  }

  // 登录相关不走会话校验
  if (path === '/api/login' && method === 'POST') return login(req, res);
  if (path === '/api/session' && method === 'GET') return sessionInfo(req, res);

  // 站点访客用的公开接口：不需要登录，只开这几个路径
  if (
    path === '/api/comments' ||
    path === '/api/comments/challenge' ||
    path === '/api/views' ||
    path === '/api/likes' ||
    path === '/api/heat' ||
    /^\/api\/comments\/[\w-]{1,32}\/(like|report)$/.test(path)
  ) {
    return publicComments(req, res, path, method, url);
  }

  // 收藏夹：列表对所有人公开，只有本人登录时才能改
  if (path === '/api/bookmarks') return publicBookmarks(req, res, path, method);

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
    const media = listMedia();
    return ok(res, {
      info: projectInfo(),
      profile: readProfile(),
      profilePath: profilePath(),
      runtime: runtimeInfo({
        port: PORT,
        posts: listPosts({ includeDraft: true }).length,
        media: media.usage,
      }),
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

  /* ------------------------------ 站点配置 ------------------------------ */

  if (path === '/api/profile' && method === 'GET') {
    return ok(res, { profile: readProfile(), file: profilePath() });
  }

  if (path === '/api/profile' && method === 'PUT') {
    const payload = await readJson(req);
    const patch = payload.profile || payload || {};
    const profile = await saveProfile(patch);
    // 主题色一改就重写运行时色板：前台刷新即生效，不用重新构建
    let theme = null;
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'themeColor')) {
      try {
        theme = await writeThemeRuntime(profile.themeColor);
      } catch (err) {
        console.error('[admin] 主题色文件写入失败：', err.message);
      }
    }
    return ok(res, { profile, theme });
  }

  // 保存主题色之后的第二件事：界面风格（Fluent 2 / Material 3 / One UI / Liquid Glass）
  if (path === '/api/design' && method === 'GET') {
    return ok(res, designOverview());
  }

  if (path === '/api/design' && method === 'PUT') {
    const payload = await readJson(req);
    const saved = await saveDesign(payload.active ?? payload.design ?? '');
    return ok(res, saved);
  }

  // 博主在前台管评论：置顶 / 取消置顶 / 删除（含楼中楼）。
  // 只接受本机会话，写操作还要 X-Admin-Token，和后台那套规则一致。
  const ownerComment = /^\/api\/owner\/comments\/([\w-]{1,32})$/.exec(path);
  if (ownerComment) {
    const origin = String(req.headers.origin || '');
    if (origin && !LOOPBACK_ORIGIN.test(origin)) return fail(res, 403, '来源不可信');
    const id = ownerComment[1];

    if (method === 'DELETE') {
      const removed = await removeComment(id);
      if (!removed) return fail(res, 404, '评论不存在');
      return ok(res, { removed, id });
    }

    if (method === 'PATCH') {
      const payload = await readJson(req, 4 * 1024);
      try {
        const updated = await setPinned(id, Boolean(payload.pinned));
        if (!updated) return fail(res, 404, '评论不存在');
        return ok(res, { id: updated.id, pinned: Boolean(updated.pinned) });
      } catch (err) {
        return fail(res, 400, err.message);
      }
    }

    return fail(res, 405, '方法不支持');
  }

  // 节日主题：今天是哪天、命中哪个节日、三态设置与整份目录
  if (path === '/api/festivals' && method === 'GET') {
    return ok(res, festivalOverview());
  }

  // 保存节日设置，并立刻重写 /brand/festival.json（前台刷新即生效）
  if (path === '/api/festivals' && method === 'PUT') {
    const payload = await readJson(req);
    const { config, files } = await saveFestivalConfig(payload.config || payload || {});
    return ok(res, { ...festivalOverview(), config, files });
  }

  // 公告：列表带状态（置顶中 / 待开始 / 已结束 / 不置顶）
  if (path === '/api/announcements' && method === 'GET') {
    return ok(res, announcementOverview());
  }

  // 新建公告；写完立刻重发 /brand/announcements.json，首页刷新即生效
  if (path === '/api/announcements' && method === 'POST') {
    const payload = await readJson(req, 16 * 1024);
    const result = await saveAnnouncement(payload.item || payload || {});
    if (result.error) return fail(res, 400, result.error);
    return ok(res, result);
  }

  if (path.startsWith('/api/announcements/') && (method === 'PUT' || method === 'DELETE')) {
    const id = decodeURIComponent(path.slice('/api/announcements/'.length));
    if (!getAnnouncement(id)) return fail(res, 404, '没有这条公告');

    if (method === 'DELETE') {
      const result = await removeAnnouncement(id);
      if (result.error) return fail(res, 400, result.error);
      return ok(res, result);
    }

    // 只覆盖传上来的字段，图片、时间这些没动就保持原样
    const payload = await readJson(req, 16 * 1024);
    const patch = payload.item || payload || {};
    const result = await saveAnnouncement({ ...getAnnouncement(id), ...patch, id });
    if (result.error) return fail(res, 400, result.error);
    return ok(res, result);
  }

  // 分类隐藏只改 hiddenCategories 一个字段，和主题色之类互不覆盖
  if (path === '/api/categories/hidden' && method === 'PUT') {
    const payload = await readJson(req);
    const hidden = Array.isArray(payload.hidden) ? payload.hidden : [];
    /* 存 slug：和前台 config.ts 的 VISIBLE_CATEGORIES 对齐。
       这里原来按中文名白名单过滤，而页面发的是 slug —— 点「隐藏」永远被过滤成空，
       于是按钮看起来没反应。 */
    const known = new Set(taxonomy().categories.map((c) => c.slug));
    const profile = await saveProfile({
      hiddenCategories: hidden.filter((slug) => known.has(slug)),
    });
    return ok(res, { hiddenCategories: profile.hiddenCategories });
  }

  if (path === '/api/stats' && method === 'GET') {
    return ok(res, { stats: stats() });
  }

  // 阅读量面板：累计 / 今日 / 近 7 天 / 近 30 天 + 趋势（30 天 / 季度 / 年）+ 单篇排行
  if (path === '/api/admin/views' && method === 'GET') {
    const range = url.searchParams.get('range') || '30d';
    const report = viewsReport({ days: 30, range });
    const titles = new Map(listPosts({ includeDraft: true }).map((p) => [`/posts/${p.slug}`, p]));
    const comments = countsByPost();
    const likes = likeCounts();
    return ok(res, {
      ...report,
      totals: { ...report.totals, likes: Object.values(likes).reduce((n, v) => n + v, 0) },
      posts: report.posts.map((p) => {
        const meta = titles.get(p.slug);
        return {
          ...p,
          title: meta?.title || p.slug.replace('/posts/', ''),
          category: meta?.category || '',
          draft: Boolean(meta?.draft),
          comments: comments.get(p.slug) || 0,
          likes: likes[p.slug] || 0,
        };
      }),
    });
  }

  if (path === '/api/taxonomy' && method === 'GET') {
    return ok(res, { taxonomy: taxonomy(), hiddenCategories: readProfile().hiddenCategories });
  }

  // 友链：前台 /links/ 构建时读 data/links.json，后台整份覆盖写
  if (path === '/api/owner/links') {
    if (method === 'GET') return ok(res, { items: readLinks().items });
    if (method === 'PUT' || method === 'POST') {
      const payload = await readJson(req, 64 * 1024);
      const saved = await saveLinks(payload.items);
      return ok(res, saved);
    }
    return fail(res, 405, '方法不支持');
  }

  // 评论通知：状态只回「配了没」，测试按钮发一条真实消息
  if (path === '/api/owner/notify') {
    if (method === 'GET') return ok(res, notifyStatus());
    if (method === 'POST') {
      const result = await notifyTest();
      if (!result.sent) return fail(res, 502, result.error || '没发出去，检查通道配置');
      return ok(res, result);
    }
    return fail(res, 405, '方法不支持');
  }

  // 数据导出：把评论、阅读量、文章元信息打成一个 JSON 文件下载。
  // 只导出「运行时数据 + 元信息」，正文本身在 git 里，不必重复打包。
  /* ------------------------------ 修订历史 ------------------------------ */

  // 文章是 Markdown，版本表就是 git log；这里只做「列 / 看某一版 / 写回工作区」
  const historyMatch = /^\/api\/posts\/([^/]+)\/history(?:\/([0-9a-f]{7,40}))?$/i.exec(path);
  if (historyMatch && method === 'GET') {
    const slug = decodeURIComponent(historyMatch[1]);
    try {
      if (historyMatch[2]) return ok(res, { entry: await readHistoryEntry(slug, historyMatch[2]) });
      return ok(res, await listHistory(slug));
    } catch (err) {
      return fail(res, 404, err.message);
    }
  }

  const restoreMatch = /^\/api\/posts\/([^/]+)\/restore$/.exec(path);
  if (restoreMatch && method === 'POST') {
    const slug = decodeURIComponent(restoreMatch[1]);
    const payload = await readJson(req, 4 * 1024);
    try {
      const result = await restoreHistoryEntry(slug, String(payload.sha || ''));
      return ok(res, result);
    } catch (err) {
      return fail(res, 400, err.message);
    }
  }

  /* ------------------------------ 内容体检 ------------------------------ */

  if (path === '/api/health' && method === 'GET') {
    return ok(res, { health: healthReport() });
  }

  /* ------------------------------ 草稿预览链接 ------------------------------ */

  if (path === '/api/previews') {
    if (method === 'GET') return ok(res, { items: listPreviews(), lan: LAN, base: previewBase() });
    if (method === 'POST') {
      const payload = await readJson(req, 4 * 1024 * 1024);
      try {
        await prunePreviews();
        const created = await createPreview(payload);
        return ok(res, {
          ...created,
          url: `${previewBase()}/preview/${created.token}`,
          lan: LAN,
          items: listPreviews(),
        });
      } catch (err) {
        return fail(res, 400, err.message);
      }
    }
    return fail(res, 405, '方法不支持');
  }

  const previewMatch = /^\/api\/previews\/([\w-]{6,32})$/.exec(path);
  if (previewMatch && method === 'DELETE') {
    try {
      return ok(res, { ...(await revokePreview(previewMatch[1])), items: listPreviews() });
    } catch (err) {
      return fail(res, 404, err.message);
    }
  }

  /* ------------------------------ 媒体处理 ------------------------------ */

  if (path === '/api/media/optimize' && method === 'POST') {
    const payload = await readJson(req, 64 * 1024);
    const targets = Array.isArray(payload.paths) ? payload.paths : [payload.path];
    try {
      const result = await optimizeImages({
        targets,
        quality: payload.quality,
        widths: payload.widths,
        replace: payload.replace,
      });
      return ok(res, { ...result, media: listMedia() });
    } catch (err) {
      return fail(res, 400, err.message);
    }
  }

  /* ------------------------------ 定时构建 ------------------------------ */

  if (path === '/api/scheduler') {
    if (method === 'GET') return ok(res, schedulerStatus());
    if (method === 'PUT' || method === 'POST') {
      const payload = await readJson(req, 4 * 1024);
      const config = await saveScheduler(payload);
      return ok(res, { ...schedulerStatus(), config });
    }
    return fail(res, 405, '方法不支持');
  }

  if (path === '/api/scheduler/run' && method === 'POST') {
    const result = await runScheduler({ force: true, reason: 'manual' });
    return ok(res, { ...result, ...schedulerStatus() });
  }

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
      likes: likeCounts(),
      links: readLinks().items,
      bookmarks: { items: listBookmarks(), collections: listCollections() },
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

  /* ------------------------------ 文章批量 ------------------------------ */

  /**
   * 批量发布 / 转草稿 / 改分类 / 删除。
   * 前端只在勾选后才调这里，逐篇处理，失败的单列出来，不因一篇出错整批回滚
   * （Markdown 是文件，没有事务可用）。
   */
  if (path === '/api/posts/bulk' && method === 'POST') {
    const payload = await readJson(req);
    const action = String(payload.action || '');
    const slugs = Array.isArray(payload.slugs) ? payload.slugs.filter(Boolean) : [];
    if (!slugs.length) return fail(res, 400, '没有选中文章');
    const done = [];
    const failed = [];

    for (const slug of slugs) {
      try {
        const post = readPost(slug);
        if (!post) throw new Error('文章不存在');
        if (action === 'publish' || action === 'draft') {
          await savePost(slug, {
            frontmatter: { ...post.frontmatter, draft: action === 'draft' },
            body: post.body,
          });
        } else if (action === 'category') {
          const category = String(payload.category || '').trim();
          if (!category) throw new Error('分类为空');
          await savePost(slug, {
            frontmatter: { ...post.frontmatter, category },
            body: post.body,
          });
        } else if (action === 'delete') {
          await deletePost(slug);
        } else {
          throw new Error(`不认识的操作：${action}`);
        }
        done.push(slug);
      } catch (err) {
        failed.push({ slug, error: err.message });
      }
    }

    return ok(res, { action, affected: done.length, done, failed });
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
    // 单删 / 批删共用：老调用只传 path，新调用传 paths
    if (Array.isArray(payload.paths)) {
      if (!payload.paths.length) return fail(res, 400, '没有选中文件');
      const result = await deleteMediaMany(payload.paths);
      return ok(res, result);
    }
    await deleteMedia(payload.path);
    return ok(res, { path: payload.path, deleted: [payload.path], failed: [] });
  }

  // 替换同名文件：路径不变，只换内容（文章里的引用不用改）
  if (path === '/api/media/replace' && method === 'POST') {
    const target = url.searchParams.get('path') || '';
    const buf = await readBody(req, 64 * 1024 * 1024);
    const parts = parseMultipart(buf, req.headers['content-type']);
    const part = parts.find((p) => p.filename);
    if (!part) return fail(res, 400, '没有收到文件');
    const replaced = await replaceMedia(target, part.data);
    return ok(res, { ...replaced, media: listMedia() });
  }

  if (path === '/api/git' && method === 'GET') {
    // refresh=1 绕过 4s 缓存（发布页「刷新状态」按钮用）
    const force = new URL(req.url, 'http://127.0.0.1').searchParams.get('refresh') === '1';
    return ok(res, { git: await gitStatus({ force }) });
  }

  // 单文件改动预览：发布页提交清单里点「看改动」
  if (path === '/api/git/diff' && method === 'GET') {
    const file = url.searchParams.get('path') || '';
    if (!file) return fail(res, 400, '缺少 path');
    return ok(res, await gitFileDiff(file));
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

  if (path === '/api/build/cancel' && method === 'POST') {
    return ok(res, { ...cancelBuild(), build: buildState() });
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

  // 文章点赞：同一 IP 对同一篇只算一次，前端还有一层 localStorage
  if (path === '/api/likes') {
    if (method === 'GET') return ok(res, { posts: likeCounts() });
    if (method === 'POST') {
      const payload = await readJson(req, 4 * 1024);
      const profile = requestProfile(req);
      const result = await addLike({ slug: payload.slug, ipHash: profile.ipHash });
      if (!result) return fail(res, 400, '文章标识不对');
      return ok(res, result);
    }
    return fail(res, 405, '方法不支持');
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
    // 举报是「你不开后台就永远不知道」的那类事，顺手推一条；没配通道就只落日志
    if (!result.already) {
      const target = findComment(id);
      void notify({
        kind: 'report',
        title: target?.postTitle || target?.postSlug || '一篇文章',
        name: target?.name || '匿名',
        content: target?.content,
        extra: `累计 ${result.reports} 次举报${result.status === 'pending' ? '，已自动转入待审核' : ''}`,
        url: target?.postSlug,
      });
    }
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

    // 通知：新评论 / 新回复 / 进了待审核，三种都值得知道。
    // 不 await —— 通知慢不该让访客多等，失败也只落日志。
    void notify({
      kind: parentId ? 'reply' : 'comment',
      title: saved.postTitle || saved.postSlug,
      name: saved.name,
      content: saved.content,
      extra:
        saved.status === 'pending'
          ? '状态：待审核（后台通过后才会显示）'
          : saved.status === 'spam'
            ? '状态：被判为垃圾，已收进后台待处理'
            : '状态：已直接发布',
      url: saved.postSlug,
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
    pinned: Boolean(c.pinned),
    replies: [],
  };
}

/* ------------------------------ 收藏夹 ------------------------------ */

const LOOPBACK_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * 收藏接口要读后台会话 cookie，所以 CORS 必须放行凭据。
 * 只对本机来源放行（后台本来就只监听 127.0.0.1），线上部署时
 * 前台拿到的就是 admin:false，自动退回浏览器书签那套。
 *
 * 博主在前台管评论（置顶 / 删除）走的是同一套：会话 cookie + X-Admin-Token，
 * 所以这里一并把 PATCH / DELETE 和那个自定义头放进允许列表。
 */
function corsBookmarks(req, res) {
  const origin = String(req.headers.origin || '');
  if (LOOPBACK_ORIGIN.test(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('access-control-allow-credentials', 'true');
    res.setHeader('vary', 'origin');
  }
  res.setHeader('access-control-allow-methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, x-admin-token');
  res.setHeader('access-control-max-age', '600');
}

async function publicBookmarks(req, res, path, method) {
  corsBookmarks(req, res);
  if (method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  const session = sessionFrom(req);

  if (method === 'GET') {
    // 收藏页对所有人开放：任何人进来都能看到博主收了哪些文章。
    // admin 只用来告诉页面「你是不是本人」——决定要不要显示取消 / 清空按钮。
    return ok(res, {
      admin: Boolean(session),
      items: listBookmarks(),
      collections: listCollections(),
    });
  }

  if (method !== 'POST') return fail(res, 405, '方法不支持');

  // 写操作：来源必须是本机站点，且真的登录着（cookie 的 SameSite=Lax 也拦一层）
  const origin = String(req.headers.origin || '');
  if (origin && !LOOPBACK_ORIGIN.test(origin)) return fail(res, 403, '来源不可信');
  if (!session) return fail(res, 401, '只有作者本人能改收藏夹');

  const payload = await readJson(req, 32 * 1024);
  if (payload.clear) {
    await clearBookmarks();
    return ok(res, { admin: true, cleared: true, items: [], collections: listCollections() });
  }

  // 管理书单：整份覆盖写（标题 + 导语 + 顺序）
  if (Array.isArray(payload.collections)) {
    const saved = await saveCollections(payload.collections);
    return ok(res, { admin: true, ...saved });
  }

  // 给某一篇换书单
  if (payload.action === 'collection') {
    const result = await setBookmarkCollection(String(payload.slug || ''), payload.collection);
    if (result.error) return fail(res, 400, result.error);
    return ok(res, { admin: true, ...result });
  }

  const result = await setBookmark(payload, payload.on === undefined ? true : Boolean(payload.on));
  if (result.error) return fail(res, 400, result.error);
  return ok(res, { admin: true, ...result });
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

/* ------------------------------ 预览链接 ------------------------------ */

/** 预览地址按「别人能不能打开」来给：只听本机就是 127.0.0.1，开了 ADMIN_LAN 就给网卡地址 */
function previewBase() {
  if (!LAN) return `http://127.0.0.1:${PORT}`;
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) return `http://${net.address}:${PORT}`;
    }
  }
  return `http://127.0.0.1:${PORT}`;
}

async function servePreview(res, rawToken) {
  const token = decodeURIComponent(rawToken.replace(/\/+$/, ''));
  try {
    const { html, meta } = await readPreview(token);
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      // 预览页只允许自己内联样式与图片，别的脚本一律不执行
      'content-security-policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; font-src data:; media-src 'self'",
      'referrer-policy': 'no-referrer',
    });
    return res.end(html);
  } catch (err) {
    const status = err.status || 404;
    res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
      <title>预览链接不可用</title>
      <body style="font:14px/1.7 'Segoe UI',system-ui,sans-serif;color:#242424;display:grid;place-items:center;height:100vh;margin:0;background:#fafafa">
      <div style="text-align:center;max-width:26rem;padding:2rem">
        <p style="font-size:1.25rem;font-weight:600;margin:0 0 .5rem">${status === 410 ? '这个预览链接过期了' : '找不到这个预览'}</p>
        <p style="color:#616161;margin:0">${err.message}</p>
      </div></body></html>`);
  }
}

/* ------------------------------ 启动 ------------------------------ */

const bootstrap = await ensureCredentials();

server.listen(PORT, HOST, () => {
  const line = '─'.repeat(58);
  console.log(`\n${line}`);
  console.log('  Pirrorism Blog 后台');
  console.log(`  地址   http://${HOST}:${PORT}/`);
  if (LAN) {
    for (const list of Object.values(networkInterfaces())) {
      for (const net of list || []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`  局域网 http://${net.address}:${PORT}/   ← 预览链接用这个地址发给别人`);
        }
      }
    }
  }
  console.log(`  账号   ${adminUser()}`);
  if (bootstrap.generated) {
    console.log(`  密码   ${bootstrap.generated}   ← 首次生成，已写入 .env`);
  } else {
    console.log('  密码   .env 里的 ADMIN_PASSWORD / ADMIN_PASSWORD_HASH');
  }
  console.log('  只监听本机，Ctrl+C 结束');
  console.log(`${line}\n`);
  // 定时构建跟着后台进程走：配了时间就每分钟探一次，默认关着不会自己发东西
  startScheduler();
});

process.on('SIGINT', () => {
  stopScheduler();
  stopSite();
  console.log('\n后台已停止。');
  process.exit(0);
});

// 后台窗口被直接关掉时，顺手带走由它拉起的 dev server，别留孤儿进程占着 4321
process.on('exit', () => {
  stopScheduler();
  stopSite();
});

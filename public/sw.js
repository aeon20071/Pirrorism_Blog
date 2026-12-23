/**
 * Service Worker：让站点可安装、可离线。
 *
 * 三条策略，各管一段，不要混：
 *   - 页面（导航请求）：network-first。联网时永远拿最新的 HTML，
 *     断网了才退回上一次读过的这一页；连这页都没读过，就给 /offline/。
 *   - 静态资源（_astro / pagefind / media / 字体图片音视频）：stale-while-revalidate。
 *     先给缓存、后台悄悄更新 —— 这些文件名都带 hash，不存在「新 HTML + 旧 CSS」的错配。
 *   - /brand/*.json 与 /admin/：完全不拦。前者是运行时配置（主题色、节日、界面风格），
 *     必须每次现取；后者本来就不该进缓存。
 *
 * 版本号换一次，activate 时会把旧缓存全删掉。发版时改 VERSION 即可。
 */
const VERSION = 'pb-0.12.0';
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;

/** 站点可能部署在子路径，离线页也要按 scope 拼，不能写死 /offline/ */
const scope = self.registration.scope;
const OFFLINE_URL = new URL('offline/', scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // 离线壳失败也不该卡住安装（比如本地预览时还没有 /offline/）
      await cache.addAll([OFFLINE_URL]).catch(() => {});
      // 故意不在这里 skipWaiting：让新版本等着，由用户点「刷新」再接管，
      // 否则正在读文章的人会被换一次 SW 顺带刷新页面。
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('pb-') && !key.startsWith(VERSION))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/** 页面更新提示里的「刷新」按钮：等新 SW 接管，再由页面 reload */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const ASSET_RE = /\/_astro\/|\/pagefind\/|\/media\/|\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|mp3|m4a|mp4|webm)$/i;

async function handleNavigate(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const shell = await caches.match(OFFLINE_URL, { ignoreSearch: true });
    return shell || Response.error();
  }
}

async function handleAsset(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || (await network) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // 运行时配置与后台一律直连
  if (url.pathname.includes('/brand/') || url.pathname.includes('/admin/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
    return;
  }

  if (ASSET_RE.test(url.pathname)) {
    event.respondWith(handleAsset(request));
  }
});

/**
 * Pirrorism Blog 后台前端
 * ----------------------------------------------------------------------------
 * 不引框架：原生模块 + 事件委托 + hash 路由。
 * 后台的交互复杂度远低于前台，引入 React/Vue 只会换来一个更大的依赖树和
 * 一套额外的构建流程；这里所有视图都是模板字符串，改起来直观。
 *
 * 结构：
 *   api        —— fetch 封装（自动带 CSRF 头、401 跳登录）
 *   ui         —— toast / 对话框 / 抽屉
 *   views      —— dashboard / posts / editor / categories / tags / media / publish / settings
 *   markdown   —— 编辑器预览用的轻量渲染器（不是渲染引擎，够看排版就行）
 */

/* ============================== 图标 ============================== */

const S = (paths, extra = '') =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths}</svg>`;

const icons = {
  dashboard: S('<rect x="2.5" y="2.5" width="6" height="6" rx="1.4"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.4"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.4"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.4"/>'),
  post: S('<path d="M5 2.5h6.5L16 7v10.5H5z"/><path d="M11.5 2.5V7H16"/><path d="M7.5 10.5h6M7.5 13.5h4"/>'),
  category: S('<path d="M2.8 5.2A1.2 1.2 0 0 1 4 4h3.4l1.4 1.8h7.2A1.2 1.2 0 0 1 17.2 7v7.8A1.2 1.2 0 0 1 16 16H4a1.2 1.2 0 0 1-1.2-1.2z"/>'),
  tag: S('<path d="M9.6 2.8H16a1.2 1.2 0 0 1 1.2 1.2v6.4L10 17.6 2.4 10z"/><circle cx="12.6" cy="6.4" r="1.1"/>'),
  media: S('<rect x="2.6" y="3.6" width="14.8" height="12.8" rx="1.6"/><circle cx="7.2" cy="8" r="1.3"/><path d="M3 13.4l3.9-3.4 3.1 2.6 2.6-2.2 4.4 3.7"/>'),
  publish: S('<path d="M10 13.2V3.2"/><path d="M6.4 6.6L10 3l3.6 3.6"/><path d="M3.4 12.4v3.2a1.2 1.2 0 0 0 1.2 1.2h10.8a1.2 1.2 0 0 0 1.2-1.2v-3.2"/>'),
  settings: S('<circle cx="10" cy="10" r="2.6"/><path d="M10 2.6v1.6M10 15.8v1.6M2.6 10h1.6M15.8 10h1.6M4.8 4.8l1.1 1.1M14.1 14.1l1.1 1.1M15.2 4.8l-1.1 1.1M5.9 14.1l-1.1 1.1"/>'),
  search: S('<circle cx="8.8" cy="8.8" r="5.2"/><path d="M12.6 12.6L17 17"/>'),
  plus: S('<path d="M10 4.2v11.6M4.2 10h11.6"/>'),
  external: S('<path d="M11.4 3.4h5.2v5.2"/><path d="M16.6 3.4L8.8 11.2"/><path d="M14 11.8v3.8a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 15.6V7.4A1.4 1.4 0 0 1 4.4 6h3.8"/>'),
  refresh: S('<path d="M16.4 8.2A6.6 6.6 0 1 0 16 13"/><path d="M16.8 3.6v4.8h-4.8"/>'),
  sun: S('<circle cx="10" cy="10" r="3.4"/><path d="M10 2.4v1.8M10 15.8v1.8M2.4 10h1.8M15.8 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3"/>'),
  moon: S('<path d="M16 11.6A6.6 6.6 0 0 1 8.4 4a6.6 6.6 0 1 0 7.6 7.6z"/>'),
  logout: S('<path d="M8 3.4H4.4A1.4 1.4 0 0 0 3 4.8v10.4a1.4 1.4 0 0 0 1.4 1.4H8"/><path d="M12.6 6.4L16.2 10l-3.6 3.6"/><path d="M16.2 10H7.6"/>'),
  menu: S('<path d="M3.4 6h13.2M3.4 10h13.2M3.4 14h13.2"/>'),
  check: S('<path d="M4 10.6l4 4L16.4 6"/>'),
  warning: S('<path d="M10 3.2l7 12.6H3z"/><path d="M10 8v3.2M10 13.6v.4"/>'),
  trash: S('<path d="M4 6h12"/><path d="M7.4 6V4.4A1.4 1.4 0 0 1 8.8 3h2.4a1.4 1.4 0 0 1 1.4 1.4V6"/><path d="M5.6 6l.8 9.2A1.4 1.4 0 0 0 7.8 16.5h4.4a1.4 1.4 0 0 0 1.4-1.3L14.4 6"/>'),
  copy: S('<rect x="7" y="7" width="9.4" height="9.4" rx="1.4"/><path d="M12.6 7V4.8a1.4 1.4 0 0 0-1.4-1.4H4.8a1.4 1.4 0 0 0-1.4 1.4v6.4a1.4 1.4 0 0 0 1.4 1.4H7"/>'),
  eye: S('<path d="M2 10s3-5.4 8-5.4S18 10 18 10s-3 5.4-8 5.4S2 10 2 10z"/><circle cx="10" cy="10" r="2.2"/>'),
  save: S('<path d="M4.4 3.4h8.2l3 3v10.2H4.4z"/><path d="M7.2 3.4v4.4h5V3.4M7.4 16.6v-4.2h5.2v4.2"/>'),
  upload: S('<path d="M10 12.6V4"/><path d="M6.6 7.4L10 4l3.4 3.4"/><path d="M3.6 13.4v2A1.2 1.2 0 0 0 4.8 16.6h10.4a1.2 1.2 0 0 0 1.2-1.2v-2"/>'),
  download: S('<path d="M10 3.4v8.6"/><path d="M6.6 8.6L10 12l3.4-3.4"/><path d="M3.6 13.4v2A1.2 1.2 0 0 0 4.8 16.6h10.4a1.2 1.2 0 0 0 1.2-1.2v-2"/>'),
  x: S('<path d="M5 5l10 10M15 5L5 15"/>'),
  edit: S('<path d="M12.4 3.6l4 4L7.6 16.4H3.6v-4z"/><path d="M11 5l4 4"/>'),
  compare: S('<rect x="2.6" y="3.6" width="6" height="12.8" rx="1.2"/><rect x="11.4" y="3.6" width="6" height="12.8" rx="1.2"/>'),
  clock: S('<circle cx="10" cy="10" r="7"/><path d="M10 6v4.2l2.8 1.8"/>'),
  folder: S('<path d="M2.8 5.2A1.2 1.2 0 0 1 4 4h3.4l1.4 1.8h7.2A1.2 1.2 0 0 1 17.2 7v7.8A1.2 1.2 0 0 1 16 16H4a1.2 1.2 0 0 1-1.2-1.2z"/>'),
  git: S('<circle cx="6" cy="5.4" r="1.9"/><circle cx="6" cy="14.6" r="1.9"/><circle cx="14" cy="9" r="1.9"/><path d="M6 7.3v5.4"/><path d="M6 8.6c0 2.6 8 1.4 8-2.4"/>'),
  play: S('<path d="M6.6 4.4l9 5.6-9 5.6z"/>'),
  file: S('<path d="M5 2.6h6.4L15.8 7v10.4H5z"/><path d="M11.4 2.6V7h4.4"/>'),
  chevron: S('<path d="M12.4 4.6L7 10l5.4 5.4"/>'),
  comment: S('<path d="M10 16.4c3.7 0 6.7-2.8 6.7-6.2S13.7 4 10 4 3.3 6.8 3.3 10.2c0 1.3.4 2.6 1.2 3.6l-.8 2.6 2.7-.7c1 .4 2.1.7 3.4.7z"/>'),
  reply: S('<path d="M7.8 5.4L3.4 9.4l4.4 4"/><path d="M3.8 9.4h7.4c2.8 0 4.8 2 4.8 4.4"/>'),
  shield: S('<path d="M10 3.2l6 2.2v4.4c0 3.3-2.4 5.8-6 7-3.6-1.2-6-3.7-6-7V5.4z"/><path d="M7.4 10l1.9 1.9 3.4-3.6"/>'),
  spinner: S('<path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8"/>'),
};

/* ============================== 工具 ============================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const fmtNum = (n) => new Intl.NumberFormat('zh-CN').format(Number(n) || 0);

const fmtBytes = (n) => {
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = Number(n) || 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${i === 0 ? v : v.toFixed(1)} ${units[i]}`;
};

const fmtDate = (iso) => (iso ? iso.slice(0, 10).replace(/-/g, '/') : '—');

const timeAgo = (ms) => {
  if (!ms) return '';
  const diff = Date.now() - ms;
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return new Date(ms).toISOString().slice(0, 10);
};

const todayISO = () => new Date().toISOString().slice(0, 10);

/** 前台地址：没配真实域名时指到本地 dev server 的 4321。 */
const siteHref = (path = '') => {
  const site = state.info?.siteUrl || '';
  const local = 'http://127.0.0.1:4321/';
  const base = /example\.com/.test(site) || !site ? local : site.replace(/\/$/, '') + '/';
  return base + String(path).replace(/^\//, '');
};

/**
 * 打开前台。
 *
 * 只开后台（bat 选 3）时 4321 上没人监听，直接新开标签就是连接被拒。
 * 所以先问后台站点在不在跑：在跑就按它报的端口拼路径；没跑就问一句、
 * 由后台拉起 dev server，等到能访问再跳。
 */
let openingSite = false;

async function openSite(href) {
  if (openingSite) {
    toast('前台正在启动，稍等一下');
    return;
  }
  const target = href || siteHref();
  const relPath = target.replace(/^https?:\/\/[^/]+\/?/, '');
  // 必须同步开窗，否则 await 之后浏览器会当弹窗拦掉
  const win = window.open('', '_blank');

  const jump = (base) => {
    const url = String(base).replace(/\/$/, '') + '/' + relPath;
    if (win && !win.closed) win.location.replace(url);
    else window.open(url, '_blank', 'noreferrer');
  };

  try {
    let site = (await api.get('/api/site/status')).site;
    if (site.running) return jump(site.url);

    const go = await confirmDialog({
      title: '前台还没启动',
      body: `<p class="dialog__lede">现在只有后台在跑，站点的 4321 端口没有服务。要让后台帮你起一个本地预览吗？</p>
        <p class="field__hint">启动后会一直跟着这个后台窗口，关掉后台就一起停。</p>`,
      confirmText: '启动前台',
    });
    if (!go) {
      win?.close();
      return;
    }

    openingSite = true;
    toast('正在启动前台，首次编译要十几秒');
    await api.post('/api/site/start');

    for (let i = 0; i < 90; i += 1) {
      await new Promise((r) => setTimeout(r, 1000));
      site = (await api.get('/api/site/status')).site;
      if (site.running) break;
      if (site.error) break;
    }

    if (site.running) {
      toast('前台已就绪');
      jump(site.url);
    } else {
      win?.close();
      const log = (site.log || []).slice(-8).join('\n');
      await confirmDialog({
        title: '前台没起来',
        body: `<p class="dialog__lede">${esc(site.error || '等了 90 秒还没响应')}</p>
          ${log ? `<pre class="site-log">${esc(log)}</pre>` : ''}
          <p class="field__hint">最常见的原因是 Node 低于 22.23.4，或 4321 被别的程序占着。关掉这个窗口，用 <code>PirrorismLauncher.exe</code> 选「全部启动」最稳。</p>`,
        confirmText: '知道了',
      });
    }
  } catch (err) {
    win?.close();
    toast(err.message, 'error');
  } finally {
    openingSite = false;
  }
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-open-site], #view-site');
  if (!link) return;
  e.preventDefault();
  openSite(link.getAttribute('href') || siteHref());
});

const debounce = (fn, wait = 260) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
};

/* ============================== API ============================== */

const state = {
  token: '',
  user: '',
  info: null,
  settings: null,
  build: null,
  cache: { posts: null, stats: null, taxonomy: null, media: null },
  filters: { q: '', category: '', status: '', sort: 'date' },
  theme: localStorage.getItem('admin-theme') || 'light',
};

async function request(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const opts = { method, headers: { ...headers }, credentials: 'same-origin' };
  if (body !== undefined) {
    if (raw) {
      opts.body = body;
    } else {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
  }
  if (method !== 'GET') opts.headers['x-admin-token'] = state.token;
  const res = await fetch(path, opts);
  if (res.status === 401) {
    showLogin();
    throw new Error('登录已失效');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || `请求失败（${res.status}）`);
  return data;
}

const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  del: (p, body) => request(p, { method: 'DELETE', body }),
  upload: (files) => {
    const fd = new FormData();
    for (const f of files) fd.append('file', f, f.name);
    return request('/api/media', { method: 'POST', body: fd, raw: true });
  },
};

/* ============================== UI 组件 ============================== */

function toast(message, type = '') {
  const host = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'toast--error' : ''}`;
  el.innerHTML = `${type === 'error' ? icons.warning : icons.check}<span>${esc(message)}</span>`;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  setTimeout(() => {
    el.classList.remove('is-in');
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

function confirmDialog({ title, body, confirmText = '确定', danger = false }) {
  return new Promise((resolve) => {
    const host = $('#dialog');
    host.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">
      <h2 class="dialog__title">${esc(title)}</h2>
      <div class="dialog__body">${body}</div>
      <div class="dialog__actions">
        <button class="btn btn--secondary" data-act="cancel">取消</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-act="ok">${esc(confirmText)}</button>
      </div>
    </div>`;
    host.hidden = false;
    requestAnimationFrame(() => host.classList.add('is-open'));
    const close = (value) => {
      host.classList.remove('is-open');
      setTimeout(() => {
        host.hidden = true;
        host.innerHTML = '';
      }, 200);
      resolve(value);
    };
    host.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') close(true);
      else if (act === 'cancel' || e.target === host) close(false);
    };
    setTimeout(() => $('[data-act="ok"]', host)?.focus(), 60);
  });
}

function openDrawer({ title, body, foot = '' }) {
  const scrim = $('#scrim');
  const drawer = $('#drawer');
  drawer.innerHTML = `
    <div class="drawer__head">
      <h2 class="drawer__title">${esc(title)}</h2>
      <button class="iconbtn" data-drawer-close aria-label="关闭">${icons.x}</button>
    </div>
    <div class="drawer__body">${body}</div>
    ${foot ? `<div class="drawer__foot">${foot}</div>` : ''}`;
  scrim.hidden = false;
  drawer.hidden = false;
  requestAnimationFrame(() => {
    scrim.classList.add('is-open');
    drawer.classList.add('is-open');
  });
  const close = () => {
    scrim.classList.remove('is-open');
    drawer.classList.remove('is-open');
    setTimeout(() => {
      scrim.hidden = true;
      drawer.hidden = true;
      drawer.innerHTML = '';
    }, 260);
  };
  scrim.onclick = close;
  drawer.onclick = (e) => {
    if (e.target.closest('[data-drawer-close]')) close();
  };
  return { close, el: drawer };
}

/* ============================== 主题 ============================== */

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('admin-theme', theme);
  const btn = $('#theme-toggle');
  if (btn) {
    $('.nav__icon', btn).innerHTML = theme === 'dark' ? icons.sun : icons.moon;
  }
}

/* ============================== 登录 ============================== */

function showLogin() {
  $('#app').hidden = true;
  $('#login').hidden = false;
  setTimeout(() => $('#login-form [name=password]')?.focus(), 80);
}

function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
}

async function boot() {
  applyTheme(state.theme);
  try {
    const session = await api.get('/api/session');
    state.token = session.token;
    state.user = session.user;
    await enterApp();
  } catch {
    showLogin();
  }
}

async function enterApp() {
  showApp();
  const info = await api.get('/api/info');
  state.info = info.info;
  state.settings = info.settings;
  state.build = info.build;
  if (state.info?.siteUrl) $('#view-site').href = siteHref();
  buildNav();
  if (!location.hash) location.hash = '#/dashboard';
  await renderRoute();
}

$('#login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const err = $('#login-error');
  err.textContent = '';
  const btn = $('button[type=submit]', e.target);
  btn.disabled = true;
  try {
    const res = await request('/api/login', {
      method: 'POST',
      body: {
        username: data.get('username'),
        password: data.get('password'),
        remember: data.get('remember') === 'on',
      },
    });
    state.token = res.token;
    state.user = res.user;
    e.target.reset();
    await enterApp();
    toast('已登录');
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
  }
});

/* ============================== 导航 ============================== */

const NAV = [
  { id: 'dashboard', label: '仪表盘', icon: 'dashboard', href: '#/dashboard' },
  { id: 'analytics', label: '数据', icon: 'eye', href: '#/analytics' },
  { id: 'posts', label: '文章', icon: 'post', href: '#/posts', badge: 'posts' },
  { id: 'comments', label: '评论', icon: 'comment', href: '#/comments', badge: 'comments' },
  { id: 'categories', label: '分类', icon: 'category', href: '#/categories' },
  { id: 'tags', label: '标签', icon: 'tag', href: '#/tags' },
  { id: 'media', label: '媒体库', icon: 'media', href: '#/media' },
  { id: 'publish', label: '构建与发布', icon: 'publish', href: '#/publish' },
  { id: 'settings', label: '设置', icon: 'settings', href: '#/settings' },
];

function buildNav() {
  const list = $('#nav-list');
  list.innerHTML = NAV.map(
    (item, i) => `
    <a class="nav__item reveal" style="--i:${i}" href="${item.href}" data-nav="${item.id}" data-tip="${item.label}">
      <span class="nav__icon">${icons[item.icon]}</span>
      <span class="nav__text">${item.label}</span>
      ${item.badge ? `<span class="nav__badge" data-nav-badge-${item.badge} hidden></span>` : ''}
    </a>`,
  ).join('');
  // 图标占位（顶栏按钮）
  $$('[data-icon]').forEach((el) => {
    el.innerHTML = icons[el.dataset.icon] || '';
  });
  $('#theme-toggle .nav__icon').innerHTML = state.theme === 'dark' ? icons.sun : icons.moon;
}

function setActiveNav(id) {
  $$('.nav__item').forEach((el) => el.classList.toggle('is-active', el.dataset.nav === id));
}

/* ============================== 侧栏收起 / 展开 ============================== */

const NAV_COLLAPSE_KEY = 'admin-nav-collapsed';
let navTip = null;

function navIsCollapsed() {
  return $('#app').classList.contains('is-collapsed');
}

function hideNavTip() {
  if (!navTip) return;
  navTip.classList.remove('is-in');
}

function showNavTip(item) {
  // 抽屉（窄屏）里不弹，收起态才弹
  if (!navIsCollapsed() || window.innerWidth <= 960) return;
  const label = item.dataset.tip;
  if (!label) return;
  if (!navTip) {
    navTip = document.createElement('div');
    navTip.className = 'nav-tip';
    document.body.appendChild(navTip);
  }
  navTip.textContent = label;
  const r = item.getBoundingClientRect();
  navTip.style.left = `${Math.round(r.right + 10)}px`;
  // 先量高度再垂直居中，避免不同字号时偏上
  navTip.style.top = `${Math.round(r.top + r.height / 2 - navTip.offsetHeight / 2)}px`;
  navTip.classList.add('is-in');
}

function applyNavCollapsed(collapsed, { persist = true } = {}) {
  const app = $('#app');
  const btn = $('#nav-collapse');
  app.classList.toggle('is-collapsed', collapsed);
  const label = collapsed ? '展开侧栏' : '收起侧栏';
  btn.setAttribute('aria-expanded', String(!collapsed));
  btn.setAttribute('aria-label', label);
  btn.title = label;
  if (persist) localStorage.setItem(NAV_COLLAPSE_KEY, collapsed ? '1' : '0');
  if (!collapsed) hideNavTip();
}

function initNav() {
  applyNavCollapsed(localStorage.getItem(NAV_COLLAPSE_KEY) === '1', { persist: false });

  $('#nav-collapse').addEventListener('click', () => applyNavCollapsed(!navIsCollapsed()));

  // 底部两个按钮没有 buildNav 生成的 data-tip，从文字里补
  $$('.nav__foot .nav__item').forEach((el) => {
    const text = $('.nav__text', el)?.textContent?.trim();
    if (text) el.dataset.tip = text;
  });

  const nav = $('#nav');
  nav.addEventListener('pointerover', (e) => {
    const item = e.target.closest('.nav__item');
    if (item) showNavTip(item);
  });
  nav.addEventListener('pointerleave', hideNavTip);
  nav.addEventListener('focusin', (e) => {
    const item = e.target.closest('.nav__item');
    if (item) showNavTip(item);
  });
  nav.addEventListener('focusout', hideNavTip);
  nav.addEventListener('click', hideNavTip);
  $('.content').addEventListener('scroll', hideNavTip, { passive: true });
  window.addEventListener('resize', hideNavTip);

  // Ctrl+B / Cmd+B：收起或展开侧栏（在输入框里就让给浏览器/编辑器）
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b') return;
    if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    applyNavCollapsed(!navIsCollapsed());
  });
}

function setCrumbs(parts) {
  $('#crumbs').innerHTML = parts
    .map((p, i) =>
      i === parts.length - 1 ? `<strong>${esc(p)}</strong>` : `<span>${esc(p)}</span><span aria-hidden="true">/</span>`,
    )
    .join('');
}

/* ============================== 路由 ============================== */

const routes = {
  dashboard: viewDashboard,
  analytics: viewAnalytics,
  posts: viewPosts,
  editor: viewEditor,
  categories: viewCategories,
  comments: viewComments,
  tags: viewTags,
  media: viewMedia,
  publish: viewPublish,
  settings: viewSettings,
};

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const segments = path.split('/').filter(Boolean);
  return { name: segments[0] || 'dashboard', arg: segments[1] || '', params: new URLSearchParams(query) };
}

let currentDirty = false;
let lastHash = '#/dashboard';

async function renderRoute() {
  const route = parseRoute();
  const view = routes[route.name];
  const content = $('#content');
  if (!view) {
    location.hash = '#/dashboard';
    return;
  }
  if (currentDirty) {
    const leave = await confirmDialog({
      title: '还有未保存的修改',
      body: '<p>离开会丢掉这次编辑的内容。</p>',
      confirmText: '仍然离开',
      danger: true,
    });
    if (!leave) {
      // 用 replaceState 把地址栏退回去，不会再次触发 hashchange
      history.replaceState(null, '', lastHash);
      return;
    }
    currentDirty = false;
  }
  content.setAttribute('aria-busy', 'true');
  try {
    await view(route, content);
    lastHash = location.hash;
    content.classList.remove('view-enter');
    void content.offsetWidth;
    content.classList.add('view-enter');
  } catch (err) {
    content.innerHTML = `<div class="empty">${icons.warning}<strong>加载失败</strong><span>${esc(err.message)}</span></div>`;
  } finally {
    content.removeAttribute('aria-busy');
    setActiveNav(route.name === 'editor' ? 'posts' : route.name);
    refreshNavBadges();
  }
}

function refreshNavBadges() {
  const drafts = state.cache.stats?.totals?.drafts;
  const postBadge = $('[data-nav-badge-posts]');
  if (postBadge && drafts !== undefined) {
    postBadge.hidden = !drafts;
    postBadge.textContent = drafts;
  }
  const pending = state.settings?.comments?.pending;
  const cmtBadge = $('[data-nav-badge-comments]');
  if (cmtBadge && pending !== undefined) {
    cmtBadge.hidden = !pending;
    cmtBadge.textContent = pending > 99 ? '99+' : pending;
  }
}

window.addEventListener('hashchange', renderRoute);

/* ============================== 数据加载 ============================== */

async function loadPosts(force = false) {
  if (!state.cache.posts || force) {
    const res = await api.get('/api/posts');
    state.cache.posts = res.posts;
  }
  return state.cache.posts;
}

async function loadStats(force = false) {
  if (!state.cache.stats || force) {
    const res = await api.get('/api/stats');
    state.cache.stats = res.stats;
  }
  return state.cache.stats;
}

async function loadMedia(force = false) {
  if (!state.cache.media || force) {
    const res = await api.get('/api/media');
    state.cache.media = res.media;
  }
  return state.cache.media;
}

async function loadTaxonomy(force = false) {
  if (!state.cache.taxonomy || force) {
    const res = await api.get('/api/taxonomy');
    state.cache.taxonomy = res.taxonomy;
  }
  return state.cache.taxonomy;
}

/* ============================== 仪表盘 ============================== */

async function viewDashboard(route, root) {
  setCrumbs(['后台', '仪表盘']);
  root.innerHTML = `<div class="stack">
    <div class="page-head">
      <div>
        <h1 class="page-title">今天写点什么</h1>
        <p class="page-lead">${state.info ? `${esc(state.info.description || '')}` : '正在读取项目信息…'}</p>
      </div>
      <div class="page-actions">
        <a class="btn btn--primary" href="#/editor/new">${icons.plus}<span>新建文章</span></a>
        <button class="btn btn--secondary" data-build-quick>${icons.publish}<span>构建站点</span></button>
      </div>
    </div>
    <div class="grid grid--4" id="stat-grid">${[0, 1, 2, 3].map(() => '<div class="card skeleton" style="height:104px"></div>').join('')}</div>
    <div class="grid grid--sidebar">
      <div class="stack">
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">写作节奏</h2>
            <span class="card__meta">按发布日期，最近 28 周</span>
          </div>
          <div id="heatmap"></div>
        </section>
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">最近编辑</h2>
            <a class="btn btn--subtle btn--sm" href="#/posts">全部文章</a>
          </div>
          <div id="recent"></div>
        </section>
      </div>
      <div class="stack">
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">分类分布</h2>
            <a class="btn btn--subtle btn--sm" href="#/categories">管理</a>
          </div>
          <div class="bars" id="cat-bars"></div>
        </section>
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">内容体检</h2>
            <span class="card__meta" id="check-count"></span>
          </div>
          <div class="checks" id="checks"></div>
        </section>
      </div>
    </div>
  </div>`;

  const [stats, posts] = await Promise.all([loadStats(true), loadPosts(true)]);
  const t = stats.totals;

  $('#stat-grid').innerHTML = [
    { label: '文章', value: t.posts, foot: `已发布 ${t.published} · 草稿 ${t.drafts}`, ratio: t.posts ? t.published / t.posts : 0 },
    { label: '总字数', value: t.words, foot: `平均 ${t.avgWords} 字 / 篇`, ratio: Math.min(1, t.words / 8000) },
    { label: '本月新增', value: t.thisMonth, foot: `本月已写 ${t.thisMonth} 篇`, ratio: Math.min(1, t.thisMonth / 4) },
    { label: '媒体占用', value: fmtBytes(stats.media.total), foot: `${stats.media.count} 个文件`, ratio: Math.min(1, stats.media.total / (50 * 1024 * 1024)) },
  ]
    .map(
      (s, i) => `<article class="card stat reveal" style="--i:${i};--ratio:${s.ratio.toFixed(3)}">
        <span class="stat__label">${s.label}</span>
        <span class="stat__value">${typeof s.value === 'number' ? fmtNum(s.value) : esc(s.value)}</span>
        <span class="stat__foot">${esc(s.foot)}</span>
        <span class="stat__spark"></span>
      </article>`,
    )
    .join('');

  // 热力图
  const cal = stats.calendar;
  const weeks = Math.max(1, Math.ceil(cal.length / 7));
  const level = (n) => (n === 0 ? 0 : n === 1 ? 2 : n === 2 ? 3 : 4);
  const monthLabels = [];
  let lastMonth = '';
  cal.forEach((d, i) => {
    if (i % 7 !== 0) return;
    const label = `${Number(d.date.slice(5, 7))}月`;
    if (label === lastMonth) return;
    lastMonth = label;
    monthLabels.push(`<span style="grid-column:${i / 7 + 1}">${label}</span>`);
  });
  const totalInCal = cal.reduce((n, d) => n + d.count, 0);
  $('#heatmap').innerHTML = `
    <div class="heat-wrap">
      <div class="heat__months" style="--weeks:${weeks}">${monthLabels.join('')}</div>
      <div class="heat__body">
        <div class="heat__days"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span></span></div>
        <div class="heat">${cal
          .map(
            (d) => `<span class="heat__cell ${d.future ? 'is-future' : ''}" data-level="${level(d.count)}"
          title="${d.date} · ${d.count} 篇"></span>`,
          )
          .join('')}</div>
      </div>
      <div class="heat-legend"><span>少</span>${[0, 1, 2, 3, 4]
        .map((l) => `<i class="heat__cell" data-level="${l}" style="transform:none"></i>`)
        .join('')}<span>多</span><span class="heat__sum">近 ${weeks} 周 ${totalInCal} 篇</span></div>
    </div>`;


  $('#recent').innerHTML =
    stats.recent
      .map(
        (p, i) => `<div class="table__row reveal" style="--i:${i};grid-template-columns:minmax(0,1fr) 90px 70px" data-open="${esc(p.slug)}">
        <div class="table__title"><strong>${esc(p.title)}</strong><span>${esc(p.category)} · ${p.words} 字</span></div>
        <span class="table__cell">${timeAgo(p.modified)}</span>
        <span class="table__cell">${p.draft ? '<span class="chip chip--draft">草稿</span>' : '已发布'}</span>
      </div>`,
      )
      .join('') || '<div class="empty">还没有文章</div>';

  const maxCat = Math.max(1, ...stats.categories.map((c) => c.count));
  $('#cat-bars').innerHTML = stats.categories
    .map(
      (c) => `<div class="bar">
      <span class="bar__name">${esc(c.name)}</span>
      <span class="bar__track"><span class="bar__fill" data-w="${(c.count / maxCat).toFixed(3)}"></span></span>
      <span class="bar__value">${c.count}</span>
    </div>`,
    )
    .join('');

  $('#check-count').textContent = stats.checks.length ? `${stats.checks.length} 条待处理` : '没有发现问题';
  $('#checks').innerHTML =
    stats.checks
      .slice(0, 12)
      .map(
        (c) => `<div class="check check--${c.level}" data-open="${esc(c.slug)}">
        <span class="check__dot"></span>
        <div class="check__body"><strong>${esc(c.title)}</strong><span>${esc(c.text)}</span></div>
      </div>`,
      )
      .join('') || '<div class="empty">内容都齐了</div>';

  requestAnimationFrame(() => {
    $$('.bar__fill').forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
  });

  root.querySelectorAll('[data-open]').forEach((el) => {
    el.addEventListener('click', () => (location.hash = `#/editor/${encodeURIComponent(el.dataset.open)}`));
  });
  $('[data-build-quick]', root).addEventListener('click', () => (location.hash = '#/publish'));
}

/* ============================== 数据（阅读量） ============================== */

/** 近 30 天曲线：手写 SVG，不引图表库 */
function trendSvg(daily) {
  const W = 720;
  const H = 200;
  const padL = 10;
  const padR = 10;
  const padT = 16;
  const padB = 28;
  const rawMax = Math.max(1, ...daily.map((d) => d.count));
  // 5 条水平网格线，所以上界取 4 的倍数，刻度才都是整数（4/3/2/1/0）
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const step = daily.length > 1 ? (W - padL - padR) / (daily.length - 1) : 0;
  const x = (i) => padL + i * step;
  const y = (v) => H - padB - (v / max) * (H - padT - padB);

  const pts = daily.map((d, i) => [x(i), y(d.count)]);
  const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const area = `${line} L${x(daily.length - 1).toFixed(1)},${H - padB} L${padL},${H - padB} Z`;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((r) => {
      const gy = padT + r * (H - padT - padB);
      const value = Math.round(max * (1 - r));
      return `<line class="trend__grid" x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" />
        <text class="trend__tick" x="${padL}" y="${(gy - 4).toFixed(1)}">${value}</text>`;
    })
    .join('');

  const labelEvery = Math.max(1, Math.floor(daily.length / 5));
  const labels = daily
    .map((d, i) => (i % labelEvery === 0 || i === daily.length - 1
      ? `<text class="trend__tick trend__tick--x" x="${x(i).toFixed(1)}" y="${H - 8}">${d.date.slice(5)}</text>`
      : ''))
    .join('');

  const dots = pts
    .map(([px, py], i) => `<circle class="trend__dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.4"><title>${daily[i].date} · ${daily[i].count}</title></circle>`)
    .join('');

  return `<svg class="trend__svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近 ${daily.length} 天阅读趋势">
    <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--colorBrandBackground);stop-opacity:.24" />
      <stop offset="100%" style="stop-color:var(--colorBrandBackground);stop-opacity:0" />
    </linearGradient></defs>
    ${grid}
    <path class="trend__area" d="${area}" fill="url(#trend-fill)" />
    <path class="trend__line" d="${line}" />
    ${dots}
    ${labels}
  </svg>`;
}

async function viewAnalytics(route, root) {
  setCrumbs(['后台', '数据']);
  root.innerHTML = `<div class="stack">
    <div class="page-head">
      <div>
        <h1 class="page-title">数据</h1>
        <p class="page-lead">阅读量由文章页自己上报，落在 <code>data/views.json</code>；同一 IP 同一篇 6 小时内只算一次。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--subtle" id="an-export">${icons.download}<span>导出数据</span></button>
        <button class="btn btn--subtle" id="an-refresh">${icons.refresh}<span>刷新</span></button>
      </div>
    </div>
    <div class="grid grid--4" id="an-grid">${[0, 1, 2, 3].map(() => '<div class="card skeleton" style="height:104px"></div>').join('')}</div>
    <section class="card">
      <div class="card__head">
        <h2 class="card__title">近 30 天阅读</h2>
        <span class="card__meta" id="an-trend-meta"></span>
      </div>
      <div id="an-trend"></div>
    </section>
    <section class="card">
      <div class="card__head">
        <h2 class="card__title">阅读排行</h2>
        <span class="card__meta" id="an-rank-meta"></span>
      </div>
      <div class="rank" id="an-rank"></div>
    </section>
  </div>`;

  const paint = (data) => {
    const t = data.totals;
    const cards = [
      { label: '总阅读', value: t.views, foot: `平均 ${fmtNum(t.avg)} 次 / 篇`, ratio: Math.min(1, t.views / 1000) },
      { label: '今日', value: t.today, foot: '按 UTC+8 自然日', ratio: Math.min(1, t.today / 30) },
      { label: '近 7 天', value: t.last7, foot: `日均 ${Math.round(t.last7 / 7)}`, ratio: Math.min(1, t.last7 / 200) },
      { label: '近 30 天', value: t.last30, foot: `${t.posts} 篇有记录`, ratio: Math.min(1, t.last30 / 800) },
    ];
    $('#an-grid').innerHTML = cards
      .map(
        (s, i) => `<article class="card stat reveal" style="--i:${i};--ratio:${s.ratio.toFixed(3)}">
        <span class="stat__label">${s.label}</span>
        <span class="stat__value">${fmtNum(s.value)}</span>
        <span class="stat__foot">${esc(s.foot)}</span>
        <span class="stat__spark"></span>
      </article>`,
      )
      .join('');

    $('#an-trend-meta').textContent = `共 ${fmtNum(t.last30)} 次 · 峰值 ${Math.max(0, ...data.daily.map((d) => d.count))} 次/天`;
    $('#an-trend').innerHTML = t.views
      ? `<div class="trend">${trendSvg(data.daily)}</div>`
      : `<div class="empty">${icons.eye}<strong>还没有阅读记录</strong><span>在浏览器里打开任意一篇文章，这里就会开始有数据。</span></div>`;

    const top = data.posts.filter((p) => p.total > 0).slice(0, 10);
    $('#an-rank-meta').textContent = top.length ? `Top ${top.length}` : '';
    if (!top.length) {
      $('#an-rank').innerHTML = `<div class="empty">${icons.post}<strong>还没有可排行的文章</strong><span>先让几篇文章被读到。</span></div>`;
      return;
    }
    const max = top[0].total || 1;
    $('#an-rank').innerHTML = top
      .map(
        (p, i) => `<div class="rank__row reveal" style="--i:${Math.min(i, 8)}" data-open="${esc(p.slug.replace(/^\/posts\//, ''))}">
        <span class="rank__no${i < 3 ? ' is-top' : ''}">${i + 1}</span>
        <div class="rank__body">
          <div class="rank__title">
            <strong>${esc(p.title)}</strong>
            ${p.draft ? '<span class="chip chip--draft">草稿</span>' : ''}
            ${p.category ? `<span class="rank__cat">${esc(p.category)}</span>` : ''}
          </div>
          <span class="rank__bar"><span class="rank__fill" data-w="${(p.total / max).toFixed(3)}"></span></span>
        </div>
        <span class="rank__num">${fmtNum(p.total)}</span>
        <span class="rank__sub">近 30 天 ${fmtNum(p.last30)}</span>
        <span class="rank__sub rank__sub--cmt">${fmtNum(p.comments)} 评论</span>
      </div>`,
      )
      .join('');

    requestAnimationFrame(() => {
      $$('#an-rank .rank__fill').forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
    });
    $$('#an-rank [data-open]').forEach((el) =>
      el.addEventListener('click', () => (location.hash = `#/editor/${encodeURIComponent(el.dataset.open)}`)),
    );
  };

  const load = async () => {
    try {
      paint(await api.get('/api/admin/views'));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  $('#an-refresh').addEventListener('click', load);

  /* 导出：评论 + 阅读量 + 文章元信息打成一个 JSON 下载。
     走 fetch 而不是 <a download>，这样 401 能正常提示，而不是下载到一个错误页。 */
  $('#an-export').addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    btn.disabled = true;
    try {
      const res = await fetch('/api/admin/export', { credentials: 'same-origin' });
      if (res.status === 401) {
        showLogin();
        throw new Error('登录已失效');
      }
      if (!res.ok) throw new Error(`导出失败（${res.status}）`);
      const name =
        /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] ??
        'pirrorism-backup.json';
      const href = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = href;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      toast('数据已导出');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  await load();
}

/* ============================== 文章列表 ============================== */

async function viewPosts(route, root) {
  setCrumbs(['后台', '文章']);
  const q = route.params.get('q') ?? state.filters.q;
  const category = route.params.get('category') ?? state.filters.category;
  const tag = route.params.get('tag') ?? '';
  const status = route.params.get('status') ?? state.filters.status;
  const sort = route.params.get('sort') ?? state.filters.sort;
  Object.assign(state.filters, { q, category, status, sort });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">文章</h1>
        <p class="page-lead">Markdown 就是唯一数据源，改动直接落到 <code>src/content/blog</code>。</p>
      </div>
      <div class="page-actions">
        <a class="btn btn--primary" href="#/editor/new">${icons.plus}<span>新建文章</span></a>
      </div>
    </div>
    <div class="card card--flat" style="padding:12px;margin-bottom:16px">
      <div class="row" style="gap:10px">
        <div class="search" style="flex:1;max-width:320px">
          <span class="search__icon">${icons.search}</span>
          <input class="search__input" id="post-search" style="width:100%" placeholder="搜索标题、摘要、标签" value="${esc(q)}" />
        </div>
        <select class="select" id="filter-category" style="width:132px">
          <option value="">全部分类</option>
        </select>
        <select class="select" id="filter-status" style="width:120px">
          <option value="">全部状态</option>
          <option value="published" ${status === 'published' ? 'selected' : ''}>已发布</option>
          <option value="draft" ${status === 'draft' ? 'selected' : ''}>草稿</option>
        </select>
        <select class="select" id="filter-sort" style="width:132px">
          <option value="date" ${sort === 'date' ? 'selected' : ''}>按日期</option>
          <option value="modified" ${sort === 'modified' ? 'selected' : ''}>按修改时间</option>
          <option value="title" ${sort === 'title' ? 'selected' : ''}>按标题</option>
          <option value="words" ${sort === 'words' ? 'selected' : ''}>按字数</option>
        </select>
        <span class="spacer"></span>
        <span class="card__meta" id="post-count"></span>
      </div>
    </div>
    <div id="post-table"></div>`;

  const taxonomy = await loadTaxonomy();
  $('#filter-category').innerHTML =
    '<option value="">全部分类</option>' +
    taxonomy.categories
      .map((c) => `<option value="${esc(c.name)}" ${category === c.name ? 'selected' : ''}>${esc(c.name)}（${c.count}）</option>`)
      .join('');

  const render = async () => {
    const params = new URLSearchParams();
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.category) params.set('category', state.filters.category);
    if (state.filters.status) params.set('status', state.filters.status);
    if (state.filters.sort) params.set('sort', state.filters.sort);
    if (tag) params.set('tag', tag);
    const res = await api.get(`/api/posts?${params.toString()}`);
    const posts = res.posts;
    $('#post-count').textContent = `${res.total} 篇${tag ? ` · 标签「${tag}」` : ''}`;
    const host = $('#post-table');
    if (!posts.length) {
      host.innerHTML = `<div class="table"><div class="empty">${icons.post}<strong>没有匹配的文章</strong><span>换个关键词，或者新建一篇。</span></div></div>`;
      return;
    }
    host.innerHTML = `<div class="table">
      <div class="table__head"><span>标题</span><span class="table__cell--sm">分类</span><span class="table__cell--md">日期</span><span class="table__cell--hide">字数</span><span>状态</span></div>
      ${posts
        .map(
          (p, i) => `<div class="table__row reveal" style="--i:${Math.min(i, 8)}" data-open="${esc(p.slug)}">
          <div class="table__title">
            <strong>${esc(p.title)}</strong>
            <span>${esc(p.description || p.slug)}</span>
          </div>
          <span class="table__cell table__cell--sm">${esc(p.category)}</span>
          <span class="table__cell table__cell--md">${fmtDate(p.pubDate)}</span>
          <span class="table__cell table__cell--hide">${fmtNum(p.words)}</span>
          <span class="table__cell">${p.draft ? '<span class="chip chip--draft">草稿</span>' : '<span class="chip chip--ok">已发布</span>'}</span>
        </div>`,
        )
        .join('')}
    </div>`;
    host.querySelectorAll('[data-open]').forEach((el) =>
      el.addEventListener('click', () => (location.hash = `#/editor/${encodeURIComponent(el.dataset.open)}`)),
    );
  };

  const sync = () => {
    const params = new URLSearchParams();
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.category) params.set('category', state.filters.category);
    if (state.filters.status) params.set('status', state.filters.status);
    if (state.filters.sort) params.set('sort', state.filters.sort);
    if (tag) params.set('tag', tag);
    history.replaceState(null, '', `#/posts${params.toString() ? `?${params}` : ''}`);
    render();
  };

  $('#post-search').addEventListener('input', debounce((e) => {
    state.filters.q = e.target.value.trim();
    sync();
  }, 260));
  $('#filter-category').addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    sync();
  });
  $('#filter-status').addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    sync();
  });
  $('#filter-sort').addEventListener('change', (e) => {
    state.filters.sort = e.target.value;
    sync();
  });

  await render();
}

/* ============================== 编辑器 ============================== */

async function viewEditor(route, root) {
  const isNew = !route.arg || route.arg === 'new';
  const taxonomy = await loadTaxonomy();
  let post;
  if (isNew) {
    post = {
      slug: '',
      frontmatter: {
        title: '',
        description: '',
        cover: '',
        coverAlt: '',
        category: taxonomy.categories[0]?.name || '随笔',
        tags: [],
        pubDate: todayISO(),
        updatedDate: '',
        draft: true,
        toc: true,
        attachments: [],
      },
      body: '',
    };
    setCrumbs(['后台', '文章', '新建']);
  } else {
    try {
      post = (await api.get(`/api/posts/${encodeURIComponent(route.arg)}`)).post;
    } catch (err) {
      root.innerHTML = `<div class="empty">${icons.warning}<strong>${esc(err.message)}</strong></div>`;
      return;
    }
    setCrumbs(['后台', '文章', post.frontmatter.title || route.arg]);
  }

  const snapshot = JSON.stringify(post);

  root.innerHTML = `
    <div class="editor">
      <div class="editor__main">
        <div class="row" style="gap:8px">
          <button class="btn btn--primary" data-save>${icons.save}<span>保存</span></button>
          <button class="btn btn--secondary" data-toggle-preview>${icons.eye}<span>预览</span></button>
          ${isNew ? '' : `<a class="btn btn--secondary" data-open-site href="${esc(siteHref(`posts/${post.slug}/`))}" target="_blank" rel="noreferrer">${icons.external}<span>看前台</span></a>`}
          <span class="spacer"></span>
          <span class="card__meta" data-status></span>
        </div>
        <input class="editor__title" data-field="title" placeholder="标题" value="${esc(post.frontmatter.title)}" />
        <div class="editor__split" data-split>
          <div class="editor__pane">
            <div class="editor__pane-head">
              <span>Markdown</span>
              <span class="spacer"></span>
              <span data-wordcount>0 字</span>
            </div>
            <textarea class="editor__code" data-body spellcheck="false" placeholder="从这里开始写…">${esc(post.body)}</textarea>
          </div>
          <div class="editor__pane" data-preview-pane>
            <div class="editor__pane-head">
              <span>预览</span>
              <span class="spacer"></span>
              <span>简化渲染，以构建结果为准</span>
            </div>
            <div class="editor__preview md" data-preview></div>
          </div>
        </div>
      </div>

      <aside class="editor__side">
        <section class="card">
          <div class="card__head"><h2 class="card__title">发布</h2><span class="card__meta" data-state-label></span></div>
          <div class="stack" style="gap:12px">
            <label class="switch">
              <input type="checkbox" data-field="draft" ${post.frontmatter.draft ? 'checked' : ''} />
              <span class="switch__track"><span class="switch__thumb"></span></span>
              <span>草稿（构建时不出现）</span>
            </label>
            <label class="field">
              <span class="field__label">发布日期</span>
              <input class="input" type="date" data-field="pubDate" value="${esc(post.frontmatter.pubDate)}" />
            </label>
            <label class="field">
              <span class="field__label">分类</span>
              <select class="select" data-field="category">
                ${taxonomy.categories.map((c) => `<option ${post.frontmatter.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
            </label>
            <label class="field">
              <span class="field__label">标签</span>
              <div class="taginput" data-taginput>
                ${post.frontmatter.tags.map((t) => `<span class="chip">${esc(t)}<button class="chip__x" type="button" data-tag="${esc(t)}">${icons.x}</button></span>`).join('')}
                <input placeholder="回车添加" data-tag-field />
              </div>
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card__head"><h2 class="card__title">摘要与封面</h2></div>
          <div class="stack" style="gap:12px">
            <label class="field">
              <span class="field__label">摘要（列表卡片与 SEO 用）</span>
              <textarea class="textarea" data-field="description" rows="3">${esc(post.frontmatter.description)}</textarea>
            </label>
            <label class="field">
              <span class="field__label">封面路径</span>
              <div class="row" style="gap:6px;flex-wrap:nowrap">
                <input class="input" data-field="cover" value="${esc(post.frontmatter.cover)}" placeholder="/media/images/…" />
                <button class="btn btn--secondary btn--sm" data-pick-cover>选择</button>
              </div>
            </label>
            <label class="field">
              <span class="field__label">封面替代文本</span>
              <input class="input" data-field="coverAlt" value="${esc(post.frontmatter.coverAlt)}" />
            </label>
            <label class="switch">
              <input type="checkbox" data-field="toc" ${post.frontmatter.toc ? 'checked' : ''} />
              <span class="switch__track"><span class="switch__thumb"></span></span>
              <span>显示文章目录</span>
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card__head"><h2 class="card__title">文章标识</h2></div>
          <label class="field">
            <span class="field__label">URL 片段（slug）</span>
            <input class="input" data-field="slug" value="${esc(post.slug)}" placeholder="留空自动生成" ${isNew ? '' : 'disabled'} />
            <span class="field__hint">${isNew ? '决定 /posts/<slug>/ 这一段，保存后不可改。' : '已发布文章不可改 slug，避免旧链接失效。'}</span>
          </label>
        </section>

        ${isNew ? '' : `<section class="card card--flat">
          <div class="row" style="justify-content:space-between">
            <button class="btn btn--subtle btn--sm" data-duplicate>${icons.copy}<span>复制一份</span></button>
            <button class="btn btn--danger btn--sm" data-delete>${icons.trash}<span>删除</span></button>
          </div>
        </section>`}
      </aside>
    </div>`;

  const fm = post.frontmatter;
  const bodyEl = $('[data-body]', root);
  const previewEl = $('[data-preview]', root);
  const statusEl = $('[data-status]', root);

  const refreshPreview = () => {
    previewEl.innerHTML = renderMarkdown(bodyEl.value);
    const words = countChars(bodyEl.value);
    $('[data-wordcount]', root).textContent = `${fmtNum(words)} 字 · 约 ${Math.max(1, Math.round(words / 350))} 分钟`;
  };

  const collect = () => ({
    slug: ($('[data-field=slug]', root).value || '').trim(),
    frontmatter: {
      ...fm,
      title: $('[data-field=title]', root).value.trim(),
      description: $('[data-field=description]', root).value.trim(),
      cover: $('[data-field=cover]', root).value.trim(),
      coverAlt: $('[data-field=coverAlt]', root).value.trim(),
      category: $('[data-field=category]', root).value,
      pubDate: $('[data-field=pubDate]', root).value || todayISO(),
      draft: $('[data-field=draft]', root).checked,
      toc: $('[data-field=toc]', root).checked,
      tags: [...root.querySelectorAll('.chip[data-tag-value]')].map((c) => c.dataset.tagValue),
    },
    body: bodyEl.value,
  });

  const markDirty = () => {
    const cur = collect();
    const isDirty =
      cur.body !== post.body ||
      JSON.stringify(cur.frontmatter) !== JSON.stringify(post.frontmatter) ||
      (isNew && cur.frontmatter.title !== '');
    currentDirty = isDirty;
    statusEl.textContent = isDirty ? '有未保存的修改' : '已保存';
    statusEl.style.color = isDirty ? 'var(--colorStatusWarningForeground1)' : 'var(--colorNeutralForeground3)';
  };

  // 标签 chip 需要用 data-tag-value 标记
  const syncTagChips = () => {
    root.querySelectorAll('[data-taginput] .chip').forEach((chip) => {
      const btn = chip.querySelector('.chip__x');
      if (btn) chip.dataset.tagValue = btn.dataset.tag;
    });
  };

  syncTagChips();
  $('[data-field=title]', root).addEventListener('input', (e) => {
    $('[data-state-label]', root).textContent = e.target.value.length ? '' : '还没写标题';
    markDirty();
  });
  bodyEl.addEventListener('input', () => {
    refreshPreview();
    markDirty();
  });
  root.querySelectorAll('input[data-field], textarea[data-field], select[data-field]').forEach((el) =>
    el.addEventListener('input', markDirty),
  );

  // 标签增删
  const tagField = $('[data-tag-field]', root);
  tagField?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = tagField.value.trim();
    if (!value) return;
    if ([...root.querySelectorAll('.chip[data-tag-value]')].some((c) => c.dataset.tagValue === value)) {
      tagField.value = '';
      return;
    }
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.tagValue = value;
    chip.innerHTML = `${esc(value)}<button class="chip__x" type="button">${icons.x}</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      chip.remove();
      markDirty();
    });
    $('[data-taginput]', root).insertBefore(chip, tagField);
    tagField.value = '';
    markDirty();
  });
  root.querySelectorAll('.chip__x').forEach((btn) =>
    btn.addEventListener('click', () => {
      btn.closest('.chip').remove();
      markDirty();
    }),
  );

  // 预览切换
  $('[data-toggle-preview]', root).addEventListener('click', (e) => {
    const split = $('[data-split]', root);
    split.classList.toggle('is-single');
    const single = split.classList.contains('is-single');
    $('[data-preview-pane]', root).hidden = single;
    e.currentTarget.querySelector('span').textContent = single ? '分屏' : '预览';
  });

  // 封面选择
  $('[data-pick-cover]', root).addEventListener('click', async () => {
    const media = await loadMedia(true);
    const images = media.items.filter((m) => m.kind === 'image');
    const d = openDrawer({
      title: '选择封面',
      body: images.length
        ? `<div class="media-grid">${images
            .map(
              (m) => `<button class="media" data-choose="${esc(m.path)}" style="border:0;padding:0;text-align:left;background:transparent">
              <span class="media__thumb"><img src="${esc(m.path)}" alt="" loading="lazy" /></span>
              <span class="media__body"><span class="media__name">${esc(m.name)}</span></span>
            </button>`,
            )
            .join('')}</div>`
        : `<div class="empty">${icons.media}<strong>媒体库里还没有图片</strong><span>先去媒体库上传。</span></div>`,
    });
    d.el.querySelectorAll('[data-choose]').forEach((btn) =>
      btn.addEventListener('click', () => {
        $('[data-field=cover]', root).value = btn.dataset.choose;
        d.close();
        markDirty();
      }),
    );
  });

  // 保存
  const save = async () => {
    const data = collect();
    if (!data.frontmatter.title) {
      toast('先写个标题', 'error');
      return;
    }
    const btn = $('[data-save]', root);
    btn.disabled = true;
    try {
      let saved;
      if (isNew) {
        data.frontmatter.updatedDate = todayISO();
        saved = await api.post('/api/posts', data);
        toast('文章已创建');
        currentDirty = false;
        state.cache.posts = null;
        state.cache.stats = null;
        location.hash = `#/editor/${encodeURIComponent(saved.post.slug)}`;
      } else {
        data.frontmatter.updatedDate = todayISO();
        saved = await api.put(`/api/posts/${encodeURIComponent(post.slug)}`, {
          frontmatter: data.frontmatter,
          body: data.body,
        });
        Object.assign(post, saved.post);
        toast('已保存');
        currentDirty = false;
        statusEl.textContent = '已保存';
        state.cache.posts = null;
        state.cache.stats = null;
        markDirty();
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  };

  $('[data-save]', root).addEventListener('click', save);
  // 绑在编辑器容器上而不是 #content：容器每次重建，监听器不会累积
  $('.editor', root).addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  });

  // 复制 / 删除
  $('[data-duplicate]', root)?.addEventListener('click', async () => {
    try {
      const res = await api.post(`/api/posts/${encodeURIComponent(post.slug)}/duplicate`);
      toast('已复制一份草稿');
      state.cache.posts = null;
      location.hash = `#/editor/${encodeURIComponent(res.slug)}`;
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  $('[data-delete]', root)?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: '删除这篇文章？',
      body: `<p><strong>${esc(post.frontmatter.title)}</strong> 的文件会被删掉。git 里还能找回，但后台没有回收站。</p>`,
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/api/posts/${encodeURIComponent(post.slug)}`);
      currentDirty = false;
      state.cache.posts = null;
      state.cache.stats = null;
      toast('已删除');
      location.hash = '#/posts';
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  refreshPreview();
  markDirty();
}

/* ============================== 分类 ============================== */

async function viewCategories(route, root) {
  setCrumbs(['后台', '分类']);
  const [taxonomy, stats] = await Promise.all([loadTaxonomy(true), loadStats(true)]);
  const byName = new Map(stats.categories.map((c) => [c.name, c]));
  const maxWords = Math.max(1, ...stats.categories.map((c) => c.words));
  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">分类</h1>
        <p class="page-lead">五个固定分类，导航和分类页都按这个顺序。分类定义在 <code>src/config.ts</code>。</p>
      </div>
    </div>
    <div class="grid grid--2">
      ${taxonomy.categories
        .map((c, i) => {
          const extra = byName.get(c.name) || { count: 0, words: 0, drafts: 0 };
          return `<article class="card card--hover reveal" style="--i:${i}">
          <div class="card__head">
            <div>
              <h2 class="card__title">${esc(c.name)}</h2>
              <span class="card__meta">/${esc(c.slug)}/</span>
            </div>
            <span class="chip chip--brand">${extra.count} 篇</span>
          </div>
          <p style="color:var(--colorNeutralForeground2);margin-bottom:12px">${esc(c.lead)}</p>
          <div class="bar" style="grid-template-columns:minmax(0,1fr) 66px">
            <span class="bar__track"><span class="bar__fill" data-w="${(extra.words / maxWords).toFixed(3)}"></span></span>
            <span class="bar__value">${fmtNum(extra.words)} 字</span>
          </div>
          <div class="row" style="margin-top:14px">
            <a class="btn btn--secondary btn--sm" href="#/posts?category=${encodeURIComponent(c.name)}">查看文章</a>
            ${extra.drafts ? `<span class="chip chip--draft">${extra.drafts} 篇草稿</span>` : ''}
            <span class="spacer"></span>
            <a class="btn btn--subtle btn--sm" href="/categories/${esc(c.slug)}/" target="_blank" rel="noreferrer">${icons.external}<span>分类页</span></a>
          </div>
          <p class="field__hint" style="margin-top:10px">${esc(c.emptyNote)}</p>
        </article>`;
        })
        .join('')}
    </div>`;
  requestAnimationFrame(() => $$('.bar__fill', root).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`)));
}

/* ============================== 标签 ============================== */

async function viewTags(route, root) {
  setCrumbs(['后台', '标签']);
  const taxonomy = await loadTaxonomy(true);
  const tags = [...taxonomy.tags].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
  const max = Math.max(1, ...tags.map((t) => t.count));
  const totalRefs = tags.reduce((n, t) => n + t.count, 0);
  const cloudLevel = (count) => (count >= 3 ? ' cloud-chip--l3' : count === 2 ? ' cloud-chip--l2' : '');

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">标签</h1>
        <p class="page-lead">共 ${tags.length} 个标签，${totalRefs} 次引用。点进去看该标签下的文章。</p>
      </div>
    </div>
    ${
      tags.length
        ? `<div class="grid grid--sidebar">
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">全部标签</h2>
            <span class="card__meta">按引用次数排序</span>
          </div>
          <div class="bars">
            ${tags
              .map(
                (t, i) => `<a class="bar taglist-row reveal" style="--i:${Math.min(i, 12)}" href="#/posts?tag=${encodeURIComponent(t.name)}">
                <span class="bar__name">${esc(t.name)}</span>
                <span class="bar__track"><span class="bar__fill" data-w="${(t.count / max).toFixed(3)}"></span></span>
                <span class="bar__value">${t.count} 篇</span>
              </a>`,
              )
              .join('')}
          </div>
        </section>
        <div class="stack">
          <section class="card">
            <div class="card__head">
              <h2 class="card__title">标签云</h2>
              <span class="card__meta">字号越大用得越多</span>
            </div>
            <div class="tagcloud">
              ${tags
                .map(
                  (t, i) => `<a class="cloud-chip${cloudLevel(t.count)} reveal" style="--i:${Math.min(i, 12)}" href="#/posts?tag=${encodeURIComponent(t.name)}">${esc(t.name)}<b>${t.count}</b></a>`,
                )
                .join('')}
            </div>
          </section>
          <section class="card card--flat">
            <div class="card__head"><h2 class="card__title">怎么用</h2></div>
            <p class="card__meta">
              标签写在文章 frontmatter 的 <code>tags</code> 数组里，编辑器右栏可以直接加减。前台 <code>/tags/</code> 汇总全部标签，分类是固定的五个，标签随内容长。
            </p>
          </section>
        </div>
      </div>`
        : `<div class="card"><div class="empty">${icons.tag}<strong>还没有标签</strong><span>在编辑器右侧给文章加标签。</span></div></div>`
    }`;
  requestAnimationFrame(() => $$('.bar__fill', root).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`)));
}

/* ============================== 评论 ============================== */

const COMMENT_STATUS = {
  approved: { label: '已通过', chip: 'chip--ok' },
  pending: { label: '待审核', chip: 'chip--draft' },
  spam: { label: '垃圾', chip: 'chip--off' },
};

const fmtDateTime = (iso) => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

async function viewComments(route, root) {
  setCrumbs(['后台', '评论']);
  let status = route.params.get('status') ?? '';
  let q = route.params.get('q') ?? '';
  let post = route.params.get('post') ?? '';

  root.innerHTML = `
    <div class="page-head">
      <div class="cmt-intro">
        <h1 class="page-title">评论</h1>
        <p class="page-lead">访客填昵称、邮箱、验证码就能发；这里管审核、回复和删除。</p>
      </div>
      <div class="page-actions cmt-mode-wrap">
        <div class="cmt-mode" id="cmt-mode" role="group" aria-label="审核方式">
          <button type="button" class="cmt-mode__btn" data-mode="auto">自动通过</button>
          <button type="button" class="cmt-mode__btn" data-mode="manual">人工审核</button>
        </div>
        <p class="cmt-mode__hint" id="cmt-mode-hint"></p>
      </div>
    </div>
    <div class="cmt-tabs" id="cmt-tabs">
      <button type="button" class="cmt-tab" data-status="">全部<b data-count="all">0</b></button>
      <button type="button" class="cmt-tab" data-status="pending">待审核<b data-count="pending">0</b></button>
      <button type="button" class="cmt-tab" data-status="approved">已通过<b data-count="approved">0</b></button>
      <button type="button" class="cmt-tab" data-status="spam">垃圾<b data-count="spam">0</b></button>
    </div>
    <div class="card card--flat" style="padding:10px 12px;margin-bottom:14px">
      <div class="row" style="gap:10px">
        <div class="search" style="flex:1;max-width:340px">
          <span class="search__icon">${icons.search}</span>
          <input class="search__input" id="cmt-search" style="width:100%" placeholder="搜昵称、邮箱、内容或文章" value="${esc(q)}" />
        </div>
        <select class="select" id="cmt-post" style="width:200px" aria-label="按文章筛选">
          <option value="">全部文章</option>
        </select>
        <span class="spacer"></span>
        <span class="card__meta" id="cmt-count"></span>
        <button class="btn btn--subtle btn--sm" id="cmt-refresh">${icons.refresh}<span>刷新</span></button>
      </div>
    </div>
    <div class="cmt-bulk" id="cmt-bulk">
      <label class="cmt-bulk__label"><input type="checkbox" class="cmt-check" id="cmt-all" style="margin:0" /> 全选</label>
      <span class="cmt-bulk__label" id="cmt-bulk-label">已选 <b>0</b> 条</span>
      <span class="spacer"></span>
      <button class="btn btn--subtle btn--sm" data-bulk="approve">${icons.check}<span>通过</span></button>
      <button class="btn btn--subtle btn--sm" data-bulk="spam">${icons.shield}<span>标记垃圾</span></button>
      <button class="btn btn--subtle btn--sm cmt-danger" data-bulk="delete">${icons.trash}<span>删除</span></button>
      <button class="btn btn--subtle btn--sm" data-bulk-clear>取消选择</button>
    </div>
    <div id="cmt-list"></div>`;

  let config = state.settings?.comments || { moderation: 'manual', pending: 0 };
  let items = [];
  let facets = [];
  const selected = new Set();

  const paintBulk = () => {
    const bar = $('#cmt-bulk');
    bar.classList.toggle('is-open', selected.size > 0);
    $('#cmt-bulk-label').innerHTML = `已选 <b>${selected.size}</b> 条`;
    const all = $('#cmt-all');
    if (all) all.checked = items.length > 0 && selected.size === items.length;
  };

  const paintMode = () => {
    $$('#cmt-mode [data-mode]').forEach((el) => el.classList.toggle('is-active', el.dataset.mode === config.moderation));
    $('#cmt-mode-hint').textContent =
      config.moderation === 'auto'
        ? '自动通过：干净的评论立刻显示，命中垃圾规则的仍会拦下。'
        : '人工审核：新评论先等着你点通过。';
  };

  const renderList = () => {
    const host = $('#cmt-list');
    if (!items.length) {
      host.innerHTML = `<div class="table"><div class="empty">${icons.comment}<strong>${
        status === 'pending' ? '没有待审核的评论' : status === 'spam' ? '垃圾箱是空的' : '还没有评论'
      }</strong><span>${status ? '换个筛选看看。' : '等第一条评论，或者去文章页自己发一条试试。'}</span></div></div>`;
      return;
    }
    const byId = new Map(items.map((c) => [c.id, c]));
    host.innerHTML = `<div class="cmt-list">
      ${items
        .map((c, i) => {
          const meta = COMMENT_STATUS[c.status] || COMMENT_STATUS.pending;
          const parent = c.parentId ? byId.get(c.parentId) : null;
          const initial = (c.name || '?').trim().slice(0, 1).toUpperCase();
          const device = [c.device?.form, c.device?.browser, c.device?.os].filter(Boolean).join(' · ');
          const likes = Array.isArray(c.likeIps) ? c.likeIps.length : 0;
          const reports = Array.isArray(c.reports) ? c.reports.length : 0;
          return `<article class="cmt-row reveal${selected.has(c.id) ? ' is-selected' : ''}" style="--i:${Math.min(i, 10)}" data-id="${esc(c.id)}">
          <input type="checkbox" class="cmt-check" data-pick="${esc(c.id)}" aria-label="选择这条评论"${selected.has(c.id) ? ' checked' : ''} />
          <span class="cmt-avatar${c.isAdmin ? ' cmt-avatar--admin' : ''}">${esc(initial)}</span>
          <div class="cmt-main">
            <div class="cmt-head">
              <span class="cmt-name">${esc(c.name)}</span>
              ${c.isAdmin && c.name !== '博主' ? '<span class="chip chip--brand">博主</span>' : ''}
              ${c.email ? `<span class="cmt-mail">${esc(c.email)}</span>` : ''}
              <span class="chip ${meta.chip}">${meta.label}</span>
              ${c.spamReason ? `<span class="chip chip--off">${esc(c.spamReason)}</span>` : ''}
              ${reports ? `<span class="chip chip--off">被举报 ${reports}</span>` : ''}
              <span class="spacer"></span>
              <time class="cmt-time" title="${esc(c.createdAt)}">${esc(fmtDateTime(c.createdAt))}</time>
            </div>
            <p class="cmt-text" data-expand>${esc(c.content).replace(/\n/g, '<br />')}</p>
            <div class="cmt-meta">
              <a href="${siteHref(c.postSlug)}#comment-${esc(c.id)}" target="_blank" rel="noreferrer">${esc(c.postTitle || c.postSlug)}</a>
              ${parent ? `<span class="cmt-quote">回复 ${esc(parent.name)}</span>` : ''}
              ${likes ? `<span>${likes} 赞</span>` : ''}
              ${c.region ? `<span>${esc(c.region)}</span>` : ''}
              ${device ? `<span>${esc(device)}</span>` : ''}
              ${c.ip && !c.isAdmin ? `<span class="cmt-ip">${esc(c.ip)}</span>` : ''}
            </div>
            <div class="cmt-actions">
              ${
                c.status !== 'approved'
                  ? `<button class="btn btn--subtle btn--sm" data-act="approve">${icons.check}<span>通过</span></button>`
                  : ''
              }
              ${
                c.status !== 'spam'
                  ? `<button class="btn btn--subtle btn--sm" data-act="spam">${icons.shield}<span>标记垃圾</span></button>`
                  : ''
              }
              <button class="btn btn--subtle btn--sm" data-act="reply">${icons.reply}<span>回复</span></button>
              <button class="btn btn--subtle btn--sm" data-act="edit">${icons.edit}<span>编辑</span></button>
              <button class="btn btn--subtle btn--sm" data-act="copy">${icons.copy}<span>链接</span></button>
              <span class="spacer"></span>
              <button class="btn btn--subtle btn--sm cmt-danger" data-act="delete">${icons.trash}<span>删除</span></button>
            </div>
          </div>
        </article>`;
        })
        .join('')}
    </div>`;
  };

  const paintFacets = () => {
    const sel = $('#cmt-post');
    sel.innerHTML =
      '<option value="">全部文章</option>' +
      facets
        .map((f) => `<option value="${esc(f.slug)}" ${post === f.slug ? 'selected' : ''}>${esc(f.title)}（${f.count}）</option>`)
        .join('');
  };

  const load = async () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    if (post) params.set('post', post);
    $('#cmt-list').setAttribute('aria-busy', 'true');
    try {
      const data = await api.get(`/api/admin/comments?${params.toString()}`);
      items = data.items;
      config = data.config;
      facets = data.posts || [];
      // 列表换了之后，选中项只保留还在列表里的
      const alive = new Set(items.map((c) => c.id));
      for (const id of [...selected]) if (!alive.has(id)) selected.delete(id);
      state.settings.comments = { pending: data.stats.pending, moderation: data.config.moderation };
      $$('#cmt-tabs [data-count]').forEach((el) => (el.textContent = data.stats[el.dataset.count] ?? 0));
      $$('#cmt-tabs .cmt-tab').forEach((el) => el.classList.toggle('is-active', el.dataset.status === status));
      $('#cmt-count').textContent = `${data.items.length} 条${q || post ? '（已过滤）' : ''}`;
      paintMode();
      paintFacets();
      renderList();
      paintBulk();
      refreshNavBadges();
    } finally {
      $('#cmt-list').removeAttribute('aria-busy');
    }
  };

  const sync = () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    if (post) params.set('post', post);
    history.replaceState(null, '', `#/comments${params.toString() ? `?${params}` : ''}`);
  };

  $('#cmt-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-status]');
    if (!tab) return;
    status = tab.dataset.status;
    sync();
    load();
  });

  $('#cmt-search').addEventListener(
    'input',
    debounce((e) => {
      q = e.target.value.trim();
      sync();
      load();
    }, 280),
  );

  $('#cmt-refresh').addEventListener('click', () => load());

  $('#cmt-post').addEventListener('change', (e) => {
    post = e.target.value;
    sync();
    load();
  });

  // 勾选与批量操作
  $('#cmt-list').addEventListener('change', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (!pick) return;
    const id = pick.dataset.pick;
    if (pick.checked) selected.add(id);
    else selected.delete(id);
    pick.closest('.cmt-row')?.classList.toggle('is-selected', pick.checked);
    paintBulk();
  });

  $('#cmt-all').addEventListener('change', (e) => {
    selected.clear();
    if (e.target.checked) items.forEach((c) => selected.add(c.id));
    $$('#cmt-list [data-pick]').forEach((el) => {
      el.checked = e.target.checked;
      el.closest('.cmt-row')?.classList.toggle('is-selected', e.target.checked);
    });
    paintBulk();
  });

  $('[data-bulk-clear]').addEventListener('click', () => {
    selected.clear();
    $$('#cmt-list [data-pick]').forEach((el) => {
      el.checked = false;
      el.closest('.cmt-row')?.classList.remove('is-selected');
    });
    const all = $('#cmt-all');
    if (all) all.checked = false;
    paintBulk();
  });

  $('#cmt-bulk').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-bulk]');
    if (!btn || !selected.size) return;
    const action = btn.dataset.bulk;
    if (action === 'delete') {
      const yes = await confirmDialog({
        title: `删除选中的 ${selected.size} 条评论？`,
        body: '<p>评论连同它下面的回复一起删掉，不能恢复。</p>',
        confirmText: '删除',
        danger: true,
      });
      if (!yes) return;
    }
    btn.setAttribute('disabled', 'true');
    try {
      const res = await api.post('/api/admin/comments/bulk', { action, ids: [...selected] });
      toast(`${action === 'approve' ? '已通过' : action === 'spam' ? '已标记垃圾' : '已删除'} ${res.affected} 条`);
      selected.clear();
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.removeAttribute('disabled');
    }
  });

  $('#cmt-mode').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn || btn.dataset.mode === config.moderation) return;
    try {
      const res = await api.post('/api/admin/comments/settings', { moderation: btn.dataset.mode });
      config = res.config;
      state.settings.comments = { ...(state.settings.comments || {}), moderation: config.moderation };
      paintMode();
      toast(config.moderation === 'auto' ? '已改为自动通过' : '已改为人工审核');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  $('#cmt-list').addEventListener('click', async (e) => {
    const expand = e.target.closest('[data-expand]');
    if (expand && !e.target.closest('a')) {
      expand.classList.toggle('is-open');
      return;
    }
    const row = e.target.closest('[data-id]');
    const btn = e.target.closest('[data-act]');
    if (!row || !btn) return;
    const id = row.dataset.id;
    const item = items.find((c) => c.id === id);
    if (!item) return;
    const act = btn.dataset.act;

    try {
      if (act === 'approve' || act === 'spam') {
        btn.setAttribute('disabled', 'true');
        const res = await api.post(`/api/admin/comments/${id}/status`, {
          status: act === 'approve' ? 'approved' : 'spam',
        });
        toast(act === 'approve' ? '已通过' : '已标记为垃圾');
        if (act === 'approve' && res.comment?.status === 'approved') {
          /* 状态写回后统一重取，顺带刷新计数 */
        }
        await load();
        return;
      }

      if (act === 'delete') {
        const yes = await confirmDialog({
          title: '删除这条评论？',
          body: `<p>「${esc(item.name)}」的这条评论会连同它下面的回复一起删掉，不能恢复。</p>`,
          confirmText: '删除',
          danger: true,
        });
        if (!yes) return;
        await api.del(`/api/admin/comments/${id}`);
        toast('已删除');
        await load();
        return;
      }

      if (act === 'copy') {
        try {
          await navigator.clipboard.writeText(`${siteHref(item.postSlug)}#comment-${id}`);
          toast('评论链接已复制');
        } catch {
          toast('复制失败', 'error');
        }
        return;
      }

      if (act === 'edit') {
        const drawer = openDrawer({
          title: `编辑 ${item.name} 的评论`,
          body: `
            <label class="field">
              <span class="field__label">昵称</span>
              <input class="input" id="cmt-edit-name" value="${esc(item.name)}" maxlength="24" />
            </label>
            <label class="field">
              <span class="field__label">内容</span>
              <textarea class="textarea" id="cmt-edit-text" rows="6" maxlength="2000">${esc(item.content)}</textarea>
            </label>
            <p class="page-lead" style="margin-top:8px">改的是存档内容，访客刷新页面后看到的就是新版；审核状态不变。</p>`,
          foot: `<button class="btn btn--secondary" data-cancel>取消</button><button class="btn btn--primary" data-save>${icons.save}<span>保存</span></button>`,
        });
        const save = async () => {
          const name = $('#cmt-edit-name', drawer.el).value.trim();
          const content = $('#cmt-edit-text', drawer.el).value.trim();
          if (!name || !content) return toast('昵称和内容都不能空着', 'error');
          const b = $('[data-save]', drawer.el);
          b.disabled = true;
          try {
            await api.put(`/api/admin/comments/${id}`, { name, content });
            drawer.close();
            toast('已保存');
            await load();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            b.disabled = false;
          }
        };
        drawer.el.querySelector('[data-save]').addEventListener('click', save);
        drawer.el.querySelector('[data-cancel]').addEventListener('click', drawer.close);
        return;
      }

      if (act === 'reply') {
        const drawer = openDrawer({
          title: `回复 ${item.name}`,
          body: `
            <p class="page-lead" style="margin-bottom:10px">原文：${esc(item.content.slice(0, 120))}${item.content.length > 120 ? '…' : ''}</p>
            <label class="field">
              <span class="field__label">回复内容</span>
              <textarea class="textarea" id="cmt-reply-text" rows="5" placeholder="以博主身份回复，会直接显示"></textarea>
            </label>`,
          foot: `<button class="btn btn--secondary" data-cancel>取消</button><button class="btn btn--primary" data-send>${icons.reply}<span>发送回复</span></button>`,
        });
        const send = async () => {
          const text = $('#cmt-reply-text', drawer.el).value.trim();
          if (!text) return $('#cmt-reply-text', drawer.el).focus();
          const b = $('[data-send]', drawer.el);
          b.disabled = true;
          try {
            await api.post(`/api/admin/comments/${id}/reply`, { content: text });
            drawer.close();
            toast('回复已发布');
            await load();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            b.disabled = false;
          }
        };
        drawer.el.querySelector('[data-send]').addEventListener('click', send);
        drawer.el.querySelector('[data-cancel]').addEventListener('click', drawer.close);
        setTimeout(() => $('#cmt-reply-text', drawer.el)?.focus(), 120);
        return;
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  await load();
}

/* ============================== 媒体库 ============================== */

async function viewMedia(route, root) {
  setCrumbs(['后台', '媒体库']);
  const media = await loadMedia(true);
  root.innerHTML = `
    <div data-media-page>
    <div class="page-head">
      <div>
        <h1 class="page-title">媒体库</h1>
        <p class="page-lead">文件落在 <code>public/media</code>，按类型分目录。共 ${media.usage.count} 个文件，${fmtBytes(media.usage.total)}。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--primary" data-upload-btn>${icons.upload}<span>上传文件</span></button>
      </div>
    </div>
    <div class="dropzone" data-drop hidden>
      ${icons.upload}
      <p style="margin-top:8px"><strong>松手就上传</strong></p>
    </div>
    <input type="file" multiple hidden data-file-input />
    <div class="media-grid" id="media-grid"></div>
    </div>`;

  const fileInput = $('[data-file-input]', root);
  const grid = $('#media-grid', root);

  const renderGrid = () => {
    if (!media.items.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1"><div class="empty">${icons.media}<strong>媒体库是空的</strong><span>把图片、音频、视频拖进来。</span></div></div>`;
      return;
    }
    grid.innerHTML = media.items
      .map((m, i) => {
        const icon = m.kind === 'video' ? icons.play : m.kind === 'audio' ? icons.clock : m.kind === 'image' ? icons.media : icons.file;
        const kindLabel = { image: '图片', audio: '音频', video: '视频', file: '文件' }[m.group] || m.group;
        const thumb =
          m.kind === 'image'
            ? `<img src="${esc(m.path)}" alt="" loading="lazy" />`
            : icon;
        return `<article class="media reveal" style="--i:${Math.min(i, 10)}">
          <div class="media__thumb">${thumb}</div>
          <div class="media__body">
            <p class="media__name" title="${esc(m.name)}">${esc(m.name)}</p>
            <p class="media__meta"><span>${fmtBytes(m.size)}</span><span>${esc(kindLabel)}</span></p>
          </div>
          <div class="media__actions">
            <button class="iconbtn" data-copy="${esc(m.path)}" title="复制路径">${icons.copy}</button>
            <button class="iconbtn" data-del="${esc(m.path)}" title="删除">${icons.trash}</button>
          </div>
        </article>`;
      })
      .join('');
    grid.querySelectorAll('[data-copy]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await navigator.clipboard.writeText(btn.dataset.copy).then(
          () => toast(`已复制 ${btn.dataset.copy}`),
          () => toast('复制失败，浏览器不允许', 'error'),
        );
      }),
    );
    grid.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: '删除这个文件？',
          body: `<p><code>${esc(btn.dataset.del)}</code> 会从磁盘删掉。文章里引用它的话会变成裂图。</p>`,
          confirmText: '删除',
          danger: true,
        });
        if (!ok) return;
        try {
          await api.del('/api/media', { path: btn.dataset.del });
          toast('已删除');
          state.cache.media = null;
          viewMedia(route, root);
        } catch (err) {
          toast(err.message, 'error');
        }
      }),
    );
  };

  const upload = async (files) => {
    if (!files?.length) return;
    const drop = $('[data-drop]', root);
    drop.hidden = false;
    drop.innerHTML = `${icons.upload}<p style="margin-top:8px"><strong>上传中…</strong></p>`;
    try {
      const res = await api.upload(files);
      toast(`已上传 ${res.uploaded.length} 个文件`);
      state.cache.media = null;
      await viewMedia(route, root);
    } catch (err) {
      toast(err.message, 'error');
      drop.hidden = true;
    }
  };

  $('[data-upload-btn]', root).addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => upload([...fileInput.files]));

  const zone = $('[data-media-page]', root);
  zone.addEventListener('dragover', (e) => {
    if (![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault();
    $('[data-drop]', root).hidden = false;
    $('[data-drop]', root).classList.add('is-over');
  });
  zone.addEventListener('dragleave', (e) => {
    if (e.relatedTarget && zone.contains(e.relatedTarget)) return;
    $('[data-drop]', root).classList.remove('is-over');
    $('[data-drop]', root).hidden = true;
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    $('[data-drop]', root).classList.remove('is-over');
    upload([...e.dataTransfer.files]);
  });

  renderGrid();
}

/* ============================== 构建与发布 ============================== */

async function viewPublish(route, root) {
  setCrumbs(['后台', '构建与发布']);
  // 先出骨架：git status 在机械盘上要 2s+，不能让上一页留在屏幕上
  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">构建与发布</h1>
        <p class="page-lead">构建会跑 <code>astro build</code> + Pagefind 索引；提交和推送要单独确认，不会自动发生。</p>
      </div>
    </div>
    <div class="grid grid--sidebar">
      <div class="stack"><div class="card skeleton" style="height:196px"></div><div class="card skeleton" style="height:340px"></div></div>
      <div class="stack"><div class="card skeleton" style="height:168px"></div><div class="card skeleton" style="height:220px"></div><div class="card skeleton" style="height:104px"></div></div>
    </div>`;
  const [gitRes, buildRes] = await Promise.all([api.get('/api/git'), api.get('/api/build')]);
  let git = gitRes.git;
  let build = buildRes.build;
  state.build = build;

  const paint = () => {
    const statusText = { idle: '未运行', running: '构建中', ok: '构建成功', fail: '构建失败' }[build.status] || build.status;
    const when = build.finishedAt || build.startedAt;
    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">构建与发布</h1>
          <p class="page-lead">构建会跑 <code>astro build</code> + Pagefind 索引；提交和推送要单独确认，不会自动发生。</p>
        </div>
        <div class="page-actions">
          <button class="btn btn--secondary" data-refresh>${icons.refresh}<span>刷新状态</span></button>
          <button class="btn btn--primary" data-build ${build.status === 'running' ? 'disabled' : ''}>${icons.publish}<span>开始构建</span></button>
        </div>
      </div>
      <div class="grid grid--sidebar">
        <div class="stack">
          <section class="card">
            <div class="card__head">
              <h2 class="card__title">构建</h2>
              <span class="status-pill status-pill--${build.status}">
                ${build.status === 'running' ? '<i></i>' : ''}${statusText}
                ${build.value ?? ''}
                ${when ? ` · ${new Date(when).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}
              </span>
            </div>
            <p class="card__meta" style="margin-bottom:12px">
              ${build.pages ? `产出 ${build.pages} 个 HTML 页面` : '产物写入 dist/，Pagefind 索引一并生成'}
              ${build.error ? ` · <span style="color:var(--colorStatusDangerForeground1)">上次失败</span>` : ''}
            </p>
            <pre class="terminal" id="build-log">${esc((build.log || []).slice(-80).join('\n') || '点「开始构建」后这里会实时输出日志。')}</pre>
          </section>

          <section class="card">
            <div class="card__head">
              <h2 class="card__title">提交</h2>
              <span class="card__meta">${git.clean ? '工作区干净' : `${git.files.length} 个文件有改动`}</span>
            </div>
            ${
              git.clean
                ? '<p class="card__meta">没有待提交的改动。</p>'
                : `<div class="filelist">${git.files
                    .slice(0, 60)
                    .map(
                      (f) => `<div class="filerow">
                      <span class="filerow__code ${f.code === 'D' ? 'is-del' : f.code === '??' ? 'is-new' : ''}">${esc(f.code)}</span>
                      <span class="filerow__path">${esc(f.path)}</span>
                    </div>`,
                    )
                    .join('')}</div>
                <p class="card__meta" style="margin:12px 0 6px">diff 统计</p>
                <div class="diffstat">${esc(git.diffStat || '（新增文件不显示行数）')}</div>`
            }
            <div class="field" style="margin-top:14px">
              <span class="field__label">提交信息</span>
              <input class="input" data-commit-message placeholder="feat: 补一篇设计笔记" />
            </div>
            <div class="row" style="margin-top:12px;justify-content:flex-end">
              <button class="btn btn--primary" data-commit ${git.clean ? 'disabled' : ''}>${icons.check}<span>提交到本地仓库</span></button>
            </div>
          </section>
        </div>

        <div class="stack">
          <section class="card">
            <div class="card__head"><h2 class="card__title">仓库</h2><span class="card__meta">${esc(git.branch)}</span></div>
            <div class="stack" style="gap:8px">
              <div class="row" style="justify-content:space-between"><span class="card__meta">远程</span><span class="card__meta" style="max-width:60%;overflow:hidden;text-overflow:ellipsis">${esc(git.remote || '未配置')}</span></div>
              <div class="row" style="justify-content:space-between"><span class="card__meta">领先 / 落后</span><span class="card__meta">${git.ahead} ↗ · ${git.behind} ↙</span></div>
              <div class="row" style="justify-content:space-between"><span class="card__meta">改动</span><span class="card__meta">+${git.stat.added} ~${git.stat.modified} -${git.stat.deleted}</span></div>
            </div>
            <div class="row" style="margin-top:14px">
              <button class="btn btn--secondary" data-push ${git.ahead === 0 ? 'disabled' : ''} style="flex:1">${icons.git}<span>推送到远程</span></button>
            </div>
            <p class="field__hint" style="margin-top:8px">只有本地领先远程时才可推送。推送前会再确认一次。</p>
          </section>

          <section class="card">
            <div class="card__head"><h2 class="card__title">最近提交</h2></div>
            <div class="commitlist">
              ${git.recent
                .map(
                  ([sha, date, subject]) => `<div class="commit" title="${esc(subject)}">
                  <span class="commit__sha">${esc(sha)}</span>
                  <span class="commit__subject">${esc(subject)}</span>
                  <span class="commit__date">${esc(date)}</span>
                </div>`,
                )
                .join('')}
            </div>
          </section>

          <section class="card card--flat">
            <div class="card__head"><h2 class="card__title">版本</h2></div>
            <p class="stat__value" style="font-size:28px;line-height:36px">v${esc(state.info?.version || '—')}</p>
            <p class="card__meta" style="margin-top:4px">改版本用 <code>npm run version:patch</code>，别手改 package.json。</p>
          </section>
        </div>
      </div>`;

    const logEl = $('#build-log', root);
    if (logEl) logEl.scrollTop = logEl.scrollHeight;

    $('[data-build]', root)?.addEventListener('click', async () => {
      try {
        await api.post('/api/build');
        build = (await api.get('/api/build')).build;
        paint();
        pollBuild();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('[data-commit]', root)?.addEventListener('click', async () => {
      const message = $('[data-commit-message]', root).value.trim();
      if (message.length < 4) {
        toast('写一句像样的提交信息', 'error');
        return;
      }
      const ok = await confirmDialog({
        title: '提交这些改动？',
        body: `<p>会执行 <code>git add -A</code> 并提交为一个 commit。推送是下一步，不会自动做。</p>`,
        confirmText: '提交',
      });
      if (!ok) return;
      try {
        const res = await api.post('/api/git/commit', { message });
        toast(`已提交 ${res.sha}`);
        git = res.git;
        state.cache.posts = null;
        paint();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('[data-push]', root)?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: '推送到远程？',
        body: `<p>会执行 <code>git push origin ${esc(git.branch)}</code>，把本地提交发到 GitHub。</p>`,
        confirmText: '推送',
      });
      if (!ok) return;
      try {
        await api.post('/api/git/push');
        toast('已推送');
        git = (await api.get('/api/git')).git;
        paint();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('[data-refresh]', root)?.addEventListener('click', async () => {
      git = (await api.get('/api/git?refresh=1')).git;
      build = (await api.get('/api/build')).build;
      paint();
    });
  };

  const pollBuild = async () => {
    const tick = async () => {
      const res = await api.get('/api/build');
      const prev = build;
      build = res.build;
      if (build.status === 'running') {
        // 只更新日志区，避免整页重绘把输入框焦点弄丢
        const logEl = $('#build-log', root);
        if (logEl) {
          logEl.textContent = (build.log || []).slice(-120).join('\n');
          logEl.scrollTop = logEl.scrollHeight;
        }
        setTimeout(tick, 900);
      } else {
        if (prev.status === 'running' && build.status === 'ok') toast(`构建成功，${build.pages || 0} 个页面`);
        if (prev.status === 'running' && build.status === 'fail') toast('构建失败，看日志', 'error');
        paint();
      }
    };
    tick();
  };

  paint();
  if (build.status === 'running') pollBuild();
}

/* ============================== 设置 ============================== */

async function viewSettings(route, root) {
  setCrumbs(['后台', '设置']);
  const s = state.settings || {};
  const site = state.info?.siteUrl && !state.info.siteUrl.includes('example.com') ? state.info.siteUrl : 'http://127.0.0.1:4321/';
  const kv = (k, v) => `<div class="kv__row"><span class="kv__k">${esc(k)}</span><span class="kv__v">${v}</span></div>`;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">设置</h1>
        <p class="page-lead">这一页基本只读：站点信息来自项目文件，账号密码来自 <code>.env</code>。</p>
      </div>
      <div class="page-actions">
        <a class="btn btn--secondary" data-open-site href="${esc(site)}" target="_blank" rel="noreferrer">${icons.external}<span>打开前台</span></a>
      </div>
    </div>
    <div class="grid grid--2">
      <section class="card">
        <div class="card__head"><h2 class="card__title">站点</h2><span class="card__meta">astro.config.mjs</span></div>
        <div class="kv">
          ${kv('项目', esc(state.info?.name || '—'))}
          ${kv('版本', `v${esc(state.info?.version || '—')}`)}
          ${kv('站点地址', `<a href="${esc(site)}" target="_blank" rel="noreferrer">${esc(state.info?.siteUrl || '未设置')}</a>`)}
          ${kv('子路径', esc(state.info?.base || '根目录'))}
          ${kv('内容目录', `<code>${esc(s.contentDir || '')}</code>`)}
          ${kv('媒体目录', `<code>${esc(s.mediaDir || '')}</code>`)}
        </div>
        <p class="field__hint" style="margin-top:12px">上线前把 <code>SITE_URL</code> 换成真实域名，其余路径不用动。</p>
      </section>

      <section class="card">
        <div class="card__head"><h2 class="card__title">评论</h2><span class="chip ${s.giscusReady ? 'chip--ok' : 'chip--off'}">${s.giscusReady ? '已接通' : '缺配置'}</span></div>
        <div class="kv">
          ${kv('方案', 'giscus · GitHub Discussions')}
          ${kv('仓库', esc(s.giscusRepo || '未配置'))}
          ${kv('主题', 'Fluent 2 自定义（跟随深浅色）')}
        </div>
        <p class="field__hint" style="margin-top:12px">评论存在 GitHub Discussions，后台不代管；审核和删除去仓库的 Discussions 页。</p>
      </section>

      <section class="card">
        <div class="card__head"><h2 class="card__title">账号</h2><span class="card__meta">只监听本机</span></div>
        <div class="kv">
          ${kv('账号', esc(state.user || '—'))}
          ${kv('监听', `<code>127.0.0.1:${esc(s.port || 4322)}</code>`)}
          ${kv('会话', '12 小时滑动过期')}
        </div>
        <p class="field__hint" style="margin-top:12px">改密码：编辑 <code>.env</code> 的 <code>ADMIN_PASSWORD</code>（或换成 <code>ADMIN_PASSWORD_HASH</code>）后重启后台。</p>
      </section>

      <section class="card">
        <div class="card__head"><h2 class="card__title">外观</h2></div>
        <p class="card__meta" style="margin-bottom:12px">深浅色跟着 <code>data-theme</code> 走，和前台同一套 token。</p>
        <div class="row">
          <button class="btn ${state.theme === 'light' ? 'btn--primary' : 'btn--secondary'}" data-theme-set="light">${icons.sun}<span>浅色</span></button>
          <button class="btn ${state.theme === 'dark' ? 'btn--primary' : 'btn--secondary'}" data-theme-set="dark">${icons.moon}<span>深色</span></button>
        </div>
      </section>

      <section class="card">
        <div class="card__head"><h2 class="card__title">快捷键</h2></div>
        <div class="kv">
          ${kv('保存文章', '<kbd>Ctrl</kbd> + <kbd>S</kbd>')}
          ${kv('搜索文章', '<kbd>Ctrl</kbd> + <kbd>K</kbd>')}
          ${kv('收起 / 展开侧栏', '<kbd>Ctrl</kbd> + <kbd>B</kbd>')}
          ${kv('关闭弹层', '<kbd>Esc</kbd>')}
        </div>
      </section>

      <section class="card card--flat">
        <div class="card__head"><h2 class="card__title">数据在哪</h2></div>
        <p class="card__meta">
          文章就是 <code>src/content/blog/*.md</code>，媒体是 <code>public/media</code>，两者都在 git 里。后台不建数据库，也不复制一份内容，所以「后台改了站点没变」这种事故不会发生。
        </p>
      </section>
    </div>`;

  root.querySelectorAll('[data-theme-set]').forEach((btn) =>
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeSet);
      viewSettings(route, root);
    }),
  );
}

/* ============================== Markdown 预览 ============================== */

function inline(text) {
  let s = esc(text);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, src) => {
    const safe = /^(https?:|\/|data:image\/)/.test(src) ? src : '';
    return safe ? `<img src="${safe}" alt="${alt}" />` : alt;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, label, href) => {
    const safe = /^(https?:|\/|#|mailto:)/.test(href) ? href : '#';
    return `<a href="${safe}" target="_blank" rel="noreferrer">${label}</a>`;
  });
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s;
}

function renderMarkdown(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const paragraph = [];
  const flush = () => {
    if (paragraph.length) {
      out.push(`<p>${inline(paragraph.join(' '))}</p>`);
      paragraph.length = 0;
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line)) {
      flush();
      const lang = line.slice(3).trim();
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i += 1;
      out.push(`<pre><code data-lang="${esc(lang)}">${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    if (/^\s*$/.test(line)) {
      flush();
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const level = Math.min(3, heading[1].length);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      flush();
      out.push('<hr />');
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*[-*+]\s+/, ''));
      out.push(`<ul>${buf.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(`<ol>${buf.map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`);
      continue;
    }

    if (/^\|/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^\|/.test(lines[i])) buf.push(lines[i++]);
      const rows = buf.map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      const body = rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
      if (body.length) {
        const [head, ...rest] = body;
        out.push(
          `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest
            .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`,
        );
      }
      continue;
    }

    paragraph.push(line);
    i += 1;
  }
  flush();
  return out.join('\n');
}

function countChars(text) {
  const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
  return cjk + latin;
}

/* ============================== 顶栏与快捷键 ============================== */

$('#theme-toggle').addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
});

$('#logout').addEventListener('click', async () => {
  await api.post('/api/logout').catch(() => {});
  state.token = '';
  state.cache = { posts: null, stats: null, taxonomy: null, media: null };
  location.hash = '';
  showLogin();
  toast('已退出');
});

$('#refresh').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.classList.add('is-spinning');
  state.cache = { posts: null, stats: null, taxonomy: null, media: null };
  try {
    await renderRoute();
    toast('已刷新');
  } finally {
    setTimeout(() => btn.classList.remove('is-spinning'), 400);
  }
});

$('#menu-toggle').addEventListener('click', () => {
  $('#nav').classList.toggle('is-open');
  const open = $('#nav').classList.contains('is-open');
  $('#scrim').hidden = !open;
  $('#scrim').classList.toggle('is-open', open);
  $('#scrim').onclick = () => {
    $('#nav').classList.remove('is-open');
    $('#scrim').classList.remove('is-open');
    setTimeout(() => ($('#scrim').hidden = true), 200);
  };
});

$('#nav-list').addEventListener('click', () => {
  if (window.innerWidth <= 960) {
    $('#nav').classList.remove('is-open');
    $('#scrim').classList.remove('is-open');
    setTimeout(() => ($('#scrim').hidden = true), 200);
  }
});

$('#global-search').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const q = e.target.value.trim();
  location.hash = q ? `#/posts?q=${encodeURIComponent(q)}` : '#/posts';
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#global-search').focus();
  }
  if (e.key === 'Escape') {
    const dialog = $('#dialog');
    if (!dialog.hidden) $('[data-act="cancel"]', dialog)?.click();
  }
});

window.addEventListener('beforeunload', (e) => {
  if (currentDirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

initNav();
boot();

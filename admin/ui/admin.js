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

/** 实心品牌标记（GitHub 这类图形是填充路径，描边版会糊成一团） */
const SF = (paths, extra = '') => `<svg viewBox="0 0 20 20" fill="currentColor" stroke="none" ${extra}>${paths}</svg>`;

const icons = {
  dashboard: S('<rect x="2.5" y="2.5" width="6" height="6" rx="1.4"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.4"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.4"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.4"/>'),
  post: S('<path d="M5 2.5h6.5L16 7v10.5H5z"/><path d="M11.5 2.5V7H16"/><path d="M7.5 10.5h6M7.5 13.5h4"/>'),
  category: S('<path d="M2.8 5.2A1.2 1.2 0 0 1 4 4h3.4l1.4 1.8h7.2A1.2 1.2 0 0 1 17.2 7v7.8A1.2 1.2 0 0 1 16 16H4a1.2 1.2 0 0 1-1.2-1.2z"/>'),
  tag: S('<path d="M9.6 2.8H16a1.2 1.2 0 0 1 1.2 1.2v6.4L10 17.6 2.4 10z"/><circle cx="12.6" cy="6.4" r="1.1"/>'),
  media: S('<rect x="2.6" y="3.6" width="14.8" height="12.8" rx="1.6"/><circle cx="7.2" cy="8" r="1.3"/><path d="M3 13.4l3.9-3.4 3.1 2.6 2.6-2.2 4.4 3.7"/>'),
  link: S('<path d="M8.4 11.6a2.8 2.8 0 0 0 3.9 0l1.9-1.9a2.75 2.75 0 0 0-3.9-3.9L9.4 6.7"/><path d="M11.6 8.4a2.8 2.8 0 0 0-3.9 0L5.8 10.3a2.75 2.75 0 0 0 3.9 3.9l.9-.9"/>'),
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
  eyeOff: S('<path d="M6.8 5.4A9.4 9.4 0 0 1 10 4.6c5 0 8 5.4 8 5.4a15 15 0 0 1-2.5 3.2"/><path d="M4.8 6.8A14.4 14.4 0 0 0 2 10s3 5.4 8 5.4c1.2 0 2.3-.3 3.3-.8"/><path d="M8.4 8.4a2.2 2.2 0 0 0 3.1 3.1"/><path d="M3.4 3.4l13.2 13.2"/>'),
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
  playFill: SF('<path d="M6.6 4.4l9 5.6-9 5.6z"/>'),
  pauseFill: SF('<rect x="6.2" y="4.6" width="2.8" height="10.8" rx="1"/><rect x="11" y="4.6" width="2.8" height="10.8" rx="1"/>'),
  wave: S('<path d="M3.4 8.2v3.6M6.8 5.6v8.8M10 3.4v13.2M13.2 6.6v6.8M16.6 8.6v2.8"/>'),
  ghMark: SF('<g transform="scale(0.8333)"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></g>', 'aria-hidden="true"'),
  mailBox: S('<rect x="2.6" y="4.8" width="14.8" height="10.4" rx="1.6"/><path d="M3.4 5.8L10 10.6l6.6-4.8"/>'),
  douyinMark: S('<path d="M12.2 3v8.2a2.5 2.5 0 1 1-2.1-2.5"/><path d="M12.2 4.4c.7 1.5 1.9 2.3 3.5 2.5"/>'),
  file: S('<path d="M5 2.6h6.4L15.8 7v10.4H5z"/><path d="M11.4 2.6V7h4.4"/>'),
  chevron: S('<path d="M12.4 4.6L7 10l5.4 5.4"/>'),
  comment: S('<path d="M10 16.4c3.7 0 6.7-2.8 6.7-6.2S13.7 4 10 4 3.3 6.8 3.3 10.2c0 1.3.4 2.6 1.2 3.6l-.8 2.6 2.7-.7c1 .4 2.1.7 3.4.7z"/>'),
  reply: S('<path d="M7.8 5.4L3.4 9.4l4.4 4"/><path d="M3.8 9.4h7.4c2.8 0 4.8 2 4.8 4.4"/>'),
  shield: S('<path d="M10 3.2l6 2.2v4.4c0 3.3-2.4 5.8-6 7-3.6-1.2-6-3.7-6-7V5.4z"/><path d="M7.4 10l1.9 1.9 3.4-3.6"/>'),
  spinner: S('<path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8"/>'),
  person: S('<circle cx="10" cy="6.4" r="3.1"/><path d="M3.9 16.4c.6-3.2 3-4.9 6.1-4.9s5.5 1.7 6.1 4.9"/>'),
  sparkle: S('<path d="M8.6 2.6l1.5 3.9 3.9 1.5-3.9 1.5-1.5 3.9L7.1 9.5 3.2 8l3.9-1.5z"/><path d="M14.6 12.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  bell: S('<path d="M10 3.2a4.5 4.5 0 0 1 4.5 4.5c0 3.1 1.1 4.1 1.1 4.1H4.4s1.1-1 1.1-4.1A4.5 4.5 0 0 1 10 3.2z"/><path d="M8.4 15.1a1.7 1.7 0 0 0 3.2 0"/>'),
  health: S('<circle cx="10" cy="10" r="7.3"/><path d="M3.2 10h3.2l1.5-3.6 2.2 7.2 1.5-3.6h5.2"/>'),
  history: S('<path d="M3.4 10a6.6 6.6 0 1 0 2-4.7"/><path d="M3.2 4.2v3.6h3.6"/><path d="M10 6.4V10l2.4 1.6"/>'),
  wand: S('<path d="M12.6 8.8l-7.4 7.4 1.6 1.6 7.4-7.4z"/><path d="M11.6 7.8l1.6 1.6"/><path d="M5.6 3.2l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z"/><path d="M15.2 11.4l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>'),
  more: S('<circle cx="4.4" cy="10" r="1.3"/><circle cx="10" cy="10" r="1.3"/><circle cx="15.6" cy="10" r="1.3"/>'),
  grip: S('<circle cx="7.2" cy="5.4" r="1.1"/><circle cx="12.8" cy="5.4" r="1.1"/><circle cx="7.2" cy="10" r="1.1"/><circle cx="12.8" cy="10" r="1.1"/><circle cx="7.2" cy="14.6" r="1.1"/><circle cx="12.8" cy="14.6" r="1.1"/>'),
  info: S('<circle cx="10" cy="10" r="7.2"/><path d="M10 9v4.6M10 6.6v.4"/>'),
  sort: S('<path d="M6.4 4.4v11.2"/><path d="M3.4 12.6L6.4 15.6l3-3"/><path d="M11 5.6h6M11 10h5M11 14.4h4"/>'),
  arrowLeft: S('<path d="M16 10H4.4"/><path d="M8.4 5.8L4.2 10l4.2 4.2"/>'),
  arrowRight: S('<path d="M4 10h11.6"/><path d="M11.6 5.8l4.2 4.2-4.2 4.2"/>'),
  caretDown: S('<path d="M5.6 8l4.4 4.4L14.4 8"/>'),
  stop: S('<rect x="5.4" y="5.4" width="9.2" height="9.2" rx="1.6"/>'),
  panel: S('<rect x="2.8" y="4" width="14.4" height="12" rx="1.6"/><path d="M8 4v12"/>'),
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

/**
 * 弹层焦点管理：把 Tab 锁在容器内、Esc 交给调用方、关闭后把焦点还给触发者。
 *
 * 自绘 dialog/drawer 原来只有 aria-modal 这个"声明"，键盘用户 Tab 一下就能跑到
 * 页面底下的表格里，Esc 也关不掉抽屉。这里补上真正的焦点陷阱。
 */
function trapFocus(container, { onEscape } = {}) {
  const prev = document.activeElement;
  const SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const visible = () =>
    [...container.querySelectorAll(SELECTOR)].filter(
      (el) => el.getClientRects().length > 0 && el.getAttribute('aria-hidden') !== 'true',
    );
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onEscape?.();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = visible();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey, true);
  return {
    off() {
      document.removeEventListener('keydown', onKey, true);
    },
    restore() {
      if (prev && document.contains(prev) && typeof prev.focus === 'function') prev.focus();
    },
  };
}

function confirmDialog({ title, body, confirmText = '确定', danger = false }) {
  return new Promise((resolve) => {
    const host = $('#dialog');
    host.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
      <h2 class="dialog__title" id="dlg-title">${esc(title)}</h2>
      <div class="dialog__body">${body}</div>
      <div class="dialog__actions">
        <button class="btn btn--secondary" data-act="cancel">取消</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-act="ok">${esc(confirmText)}</button>
      </div>
    </div>`;
    host.hidden = false;
    requestAnimationFrame(() => host.classList.add('is-open'));
    let done = false;
    const trap = trapFocus(host, { onEscape: () => close(false) });
    function close(value) {
      if (done) return;
      done = true;
      host.classList.remove('is-open');
      setTimeout(() => {
        host.hidden = true;
        host.innerHTML = '';
        trap.off();
        trap.restore();
        resolve(value);
      }, 200);
    }
    host.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') close(true);
      else if (act === 'cancel' || e.target === host) close(false);
    };
    setTimeout(() => $('[data-act="ok"]', host)?.focus(), 60);
  });
}

/**
 * 危险操作确认：确认按钮上有倒计时，倒计时走完才可点。
 *
 * confirmDialog 谁都能一秒点掉，删文章、删评论、批量删媒体都不该那么顺手。
 * facts 是「将要删掉什么」的清单，写清楚对象名，别让人靠记忆确认。
 */
function dangerDialog({ title, body = '', facts = [], confirmText = '删除', seconds = 3 }) {
  return new Promise((resolve) => {
    const host = $('#dialog');
    const list = facts.length
      ? `<ul class="danger-list">${facts.slice(0, 8).map((f) => `<li>${esc(f)}</li>`).join('')}${
          facts.length > 8 ? `<li class="danger-list__more">还有 ${facts.length - 8} 项</li>` : ''
        }</ul>`
      : '';
    host.innerHTML = `<div class="dialog dialog--danger" role="dialog" aria-modal="true" aria-labelledby="dlg-danger-title">
      <div class="danger-banner">
        <span class="danger-banner__icon">${icons.trash}</span>
        <div>
          <p class="danger-banner__title" id="dlg-danger-title">${esc(title)}</p>
          <p class="danger-banner__note">删除后无法撤销，也不会进回收站。</p>
        </div>
      </div>
      ${body ? `<div class="dialog__body">${body}</div>` : ''}
      ${list}
      <div class="dialog__actions">
        <button class="btn btn--secondary" data-act="cancel">取消</button>
        <button class="btn btn--danger" data-act="ok" disabled>
          <span data-ok-label>${esc(confirmText)}（${seconds}）</span>
        </button>
      </div>
    </div>`;
    host.hidden = false;
    requestAnimationFrame(() => host.classList.add('is-open'));
    let done = false;
    const trap = trapFocus(host, { onEscape: () => close(false) });

    const ok = $('[data-act="ok"]', host);
    const label = $('[data-ok-label]', host);
    let left = seconds;
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) {
        label.textContent = `${confirmText}（${left}）`;
        return;
      }
      clearInterval(timer);
      ok.disabled = false;
      label.textContent = confirmText;
      ok.focus();
    }, 1000);

    const close = (value) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      host.classList.remove('is-open');
      setTimeout(() => {
        host.hidden = true;
        host.innerHTML = '';
        trap.off();
        trap.restore();
        resolve(value);
      }, 200);
    };
    host.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok' && !ok.disabled) close(true);
      else if (act === 'cancel' || e.target === host) close(false);
    };
    setTimeout(() => $('[data-act="cancel"]', host)?.focus(), 60);
  });
}

let drawerTrap = null;

function openDrawer({ title, body, foot = '', wide = false, onClose = null }) {
  const scrim = $('#scrim');
  const drawer = $('#drawer');
  drawer.classList.toggle('drawer--wide', Boolean(wide));
  drawer.innerHTML = `
    <div class="drawer__head">
      <h2 class="drawer__title" id="drawer-title">${esc(title)}</h2>
      <button class="iconbtn" data-drawer-close aria-label="关闭">${icons.x}</button>
    </div>
    <div class="drawer__body">${body}</div>
    ${foot ? `<div class="drawer__foot">${foot}</div>` : ''}`;
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'drawer-title');
  scrim.hidden = false;
  drawer.hidden = false;
  requestAnimationFrame(() => {
    scrim.classList.add('is-open');
    drawer.classList.add('is-open');
  });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    scrim.classList.remove('is-open');
    drawer.classList.remove('is-open');
    setTimeout(() => {
      scrim.hidden = true;
      drawer.hidden = true;
      drawer.innerHTML = '';
      drawer.classList.remove('drawer--wide');
      drawer.removeAttribute('role');
      drawer.removeAttribute('aria-modal');
      drawer.removeAttribute('aria-labelledby');
    }, 250);
    drawerTrap?.off();
    drawerTrap?.restore();
    drawerTrap = null;
    scrim.onclick = null;
    onClose?.();
  };
  // 抽屉可能被"上一张/下一张"重开，先释放上一轮的焦点陷阱，避免监听器叠加
  drawerTrap?.off();
  drawerTrap = trapFocus(drawer, { onEscape: close });
  scrim.onclick = close;
  drawer.onclick = (e) => {
    if (e.target.closest('[data-drawer-close]')) close();
  };
  setTimeout(() => drawer.querySelector('[data-drawer-close]')?.focus(), 80);
  return { close, el: drawer };
}

/* ============================== 命令面板 ============================== */

/**
 * Ctrl+K 面板：页面、文章、标签、常用动作一处可达。
 *
 * 以前 Ctrl+K 只是把光标丢进顶栏那个小输入框，Enter 跳去文章列表按关键词过滤——
 * 占位符写着"搜索文章、标签"，实际搜不到页面也搜不到标签。这里换成真的命令面板。
 */
let palette = null;

function buildPaletteItems() {
  const items = [];
  for (const p of NAV.filter((n) => !n.group)) {
    items.push({
      group: '页面',
      label: p.label,
      sub: p.href.replace('#/', ''),
      icon: p.icon,
      run: () => {
        location.hash = p.href;
      },
    });
  }
  items.push({
    group: '动作',
    label: '新建文章',
    sub: '写一篇新的',
    icon: 'plus',
    run: () => {
      location.hash = '#/editor/new';
    },
  });
  items.push({
    group: '动作',
    label: '构建站点',
    sub: '构建与发布',
    icon: 'publish',
    run: () => {
      location.hash = '#/publish';
    },
  });
  items.push({
    group: '动作',
    label: state.theme === 'dark' ? '切换到浅色外观' : '切换到深色外观',
    sub: '外观',
    icon: state.theme === 'dark' ? 'sun' : 'moon',
    run: () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      toast(state.theme === 'dark' ? '已切到深色' : '已切到浅色');
    },
  });

  for (const p of state.cache.posts || []) {
    items.push({
      group: '文章',
      label: p.title,
      sub: p.draft ? `草稿 · ${p.slug}` : p.slug,
      icon: 'post',
      run: () => {
        location.hash = `#/editor/${encodeURIComponent(p.slug)}`;
      },
    });
  }

  const tax = state.cache.taxonomy;
  if (tax) {
    for (const c of tax.categories || []) {
      items.push({
        group: '分类',
        label: c.name,
        sub: `${c.count} 篇`,
        icon: 'category',
        run: () => {
          location.hash = `#/posts?q=${encodeURIComponent(c.name)}`;
        },
      });
    }
    for (const t of tax.tags || []) {
      items.push({
        group: '标签',
        label: `#${t.name}`,
        sub: `${t.count} 篇`,
        icon: 'tag',
        run: () => {
          location.hash = `#/posts?q=${encodeURIComponent(t.name)}`;
        },
      });
    }
  }
  return items;
}

function closePalette() {
  if (!palette) return;
  const { el, trap } = palette;
  palette = null;
  trap.off();
  el.remove();
  trap.restore();
}

function openPalette(prefill = '') {
  closePalette();
  const el = document.createElement('div');
  el.className = 'cmd';
  el.innerHTML = `
    <div class="cmd__panel" role="dialog" aria-modal="true" aria-label="命令面板">
      <div class="cmd__field">
        ${icons.search}
        <input class="cmd__input" type="text" role="combobox" aria-expanded="true" aria-controls="cmd-list"
          placeholder="搜文章、标签、页面，或执行动作" autocomplete="off" spellcheck="false" />
        <span class="cmd__esc">Esc</span>
      </div>
      <div class="cmd__list" id="cmd-list" role="listbox" aria-label="结果"></div>
      <div class="cmd__foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
    </div>`;
  document.body.appendChild(el);

  const input = $('.cmd__input', el);
  const list = $('.cmd__list', el);
  let flat = [];
  let active = 0;

  function render() {
    const q = input.value.trim().toLowerCase();
    const all = buildPaletteItems();
    flat = q ? all.filter((it) => `${it.label} ${it.sub}`.toLowerCase().includes(q)) : all;
    if (!flat.length && q) {
      const raw = input.value.trim();
      flat = [
        {
          group: '',
          label: `在文章列表里搜「${raw}」`,
          sub: '全文关键词',
          icon: 'search',
          run: () => {
            location.hash = `#/posts?q=${encodeURIComponent(raw)}`;
          },
        },
      ];
    }
    flat = flat.slice(0, 50);
    if (active >= flat.length) active = 0;
    let html = '';
    let lastGroup = null;
    flat.forEach((it, i) => {
      if (it.group && it.group !== lastGroup) {
        html += `<p class="cmd__group">${esc(it.group)}</p>`;
        lastGroup = it.group;
      }
      html += `<button class="cmd__item${i === active ? ' is-active' : ''}" role="option" type="button"
        aria-selected="${i === active}" data-i="${i}">
        ${icons[it.icon] || icons.post}
        <span class="cmd__item-main">${esc(it.label)}</span>
        <span class="cmd__item-sub">${esc(it.sub || '')}</span>
      </button>`;
    });
    list.innerHTML = html || '<p class="cmd__empty">没有匹配的页面或文章</p>';
    $('.cmd__item.is-active', list)?.scrollIntoView({ block: 'nearest' });
  }

  input.addEventListener('input', () => {
    active = 0;
    render();
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      active = Math.min(active + 1, Math.max(flat.length - 1, 0));
      render();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = Math.max(active - 1, 0);
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = flat[active];
      closePalette();
      item?.run();
    }
  });

  el.addEventListener('click', (e) => {
    if (e.target === el) {
      closePalette();
      return;
    }
    const item = e.target.closest('.cmd__item');
    if (!item) return;
    const picked = flat[Number(item.dataset.i)];
    closePalette();
    picked?.run();
  });

  palette = { el, trap: trapFocus(el, { onEscape: () => closePalette() }) };
  if (prefill) input.value = prefill;
  render();
  setTimeout(() => {
    input.focus();
    input.select();
  }, 30);

  // 文章与标签可能还没加载过，拉回来再重绘一次
  (async () => {
    try {
      if (!state.cache.posts) await loadPosts();
      if (!state.cache.taxonomy) await loadTaxonomy();
    } catch {
      /* 离线时保留页面与动作两类结果 */
    }
    if (palette?.el === el) render();
  })();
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

/* 侧栏按"你在做什么"分组，不是按开发顺序罗列。
   14 个平铺项找东西全靠记位置；分组后每段不超过 4 项。 */
const NAV = [
  { group: '概览' },
  { id: 'dashboard', label: '仪表盘', icon: 'dashboard', href: '#/dashboard' },
  { id: 'analytics', label: '数据', icon: 'eye', href: '#/analytics' },
  { group: '内容' },
  { id: 'posts', label: '文章', icon: 'post', href: '#/posts', badge: 'posts' },
  { id: 'comments', label: '评论', icon: 'comment', href: '#/comments', badge: 'comments' },
  { id: 'taxonomy', label: '分类与标签', icon: 'category', href: '#/taxonomy' },
  { id: 'media', label: '媒体库', icon: 'media', href: '#/media' },
  { group: '站点' },
  { id: 'announcements', label: '公告', icon: 'bell', href: '#/announcements' },
  { id: 'links', label: '友链', icon: 'link', href: '#/links' },
  { id: 'festivals', label: '节日', icon: 'sparkle', href: '#/festivals' },
  { id: 'profile', label: '个人', icon: 'person', href: '#/profile' },
  { group: '维护' },
  { id: 'health', label: '内容体检', icon: 'health', href: '#/health' },
  { id: 'publish', label: '构建与发布', icon: 'publish', href: '#/publish' },
  { id: 'settings', label: '设置', icon: 'settings', href: '#/settings' },
];

function buildNav() {
  const list = $('#nav-list');
  let i = 0;
  list.innerHTML = NAV.map((item) => {
    if (item.group) {
      return `<p class="nav__group" data-nav-group>${item.group}</p>`;
    }
    return `
    <a class="nav__item reveal" style="--i:${i++}" href="${item.href}" data-nav="${item.id}" data-tip="${item.label}">
      <span class="nav__icon">${icons[item.icon]}</span>
      <span class="nav__text">${item.label}</span>
      ${item.badge ? `<span class="nav__badge" data-nav-badge-${item.badge} hidden></span>` : ''}
    </a>`;
  }).join('');
  // 图标占位（顶栏按钮）
  $$('[data-icon]').forEach((el) => {
    el.innerHTML = icons[el.dataset.icon] || '';
  });
  $('#theme-toggle .nav__icon').innerHTML = state.theme === 'dark' ? icons.sun : icons.moon;
}

/* 旧链接（#/categories、#/tags）落到合并后的那一页，不出现空页 */
const NAV_ALIAS = { categories: 'taxonomy', tags: 'taxonomy' };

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
  profile: viewProfile,
  analytics: viewAnalytics,
  posts: viewPosts,
  editor: viewEditor,
  categories: (route, root) => viewTaxonomy(route, root, 'categories'),
  comments: viewComments,
  tags: (route, root) => viewTaxonomy(route, root, 'tags'),
  taxonomy: viewTaxonomy,
  media: viewMedia,
  announcements: viewAnnouncements,
  links: viewLinks,
  festivals: viewFestivals,
  health: viewHealth,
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
    setActiveNav(NAV_ALIAS[route.name] || (route.name === 'editor' ? 'posts' : route.name));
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
    state.cache.hiddenCategories = res.hiddenCategories || [];
  }
  return { ...state.cache.taxonomy, hiddenCategories: state.cache.hiddenCategories || [] };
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
    <div class="dash-grid">
      <section class="card card--fill">
        <div class="card__head">
          <h2 class="card__title">写作节奏</h2>
          <span class="card__meta">按发布日期，最近 28 周</span>
        </div>
        <div id="heatmap"></div>
      </section>
      <section class="card card--fill">
        <div class="card__head">
          <h2 class="card__title">分类分布</h2>
          <a class="btn btn--subtle btn--sm" href="#/taxonomy">管理</a>
        </div>
        <div class="bars bars--fill" id="cat-bars"></div>
        <p class="card__foot" id="cat-foot"></p>
      </section>
      <section class="card card--fill">
        <div class="card__head">
          <h2 class="card__title">最近编辑</h2>
          <a class="btn btn--subtle btn--sm" href="#/posts">全部文章</a>
        </div>
        <div id="recent"></div>
      </section>
      <section class="card card--fill">
        <div class="card__head">
          <h2 class="card__title">内容体检</h2>
          <span class="card__meta" id="check-count"></span>
        </div>
        <div class="checks" id="checks"></div>
        <p class="card__foot" id="check-foot"></p>
      </section>
    </div>
  </div>`;

  const [stats, posts] = await Promise.all([loadStats(true), loadPosts(true)]);
  const t = stats.totals;

  // 月度字数环比：只有真实存在的两个月才拿来比，没有就老实空着
  const months = stats.months || [];
  const curM = months.at(-1);
  const prevM = months.at(-2);
  const wordDelta =
    curM && prevM && prevM.words
      ? Math.round(((curM.words - prevM.words) / prevM.words) * 100)
      : null;

  $('#stat-grid').innerHTML = [
    {
      label: '文章',
      value: t.posts,
      foot: `已发布 ${t.published} · 草稿 ${t.drafts}`,
      tag: t.posts ? `已发 ${Math.round((t.published / t.posts) * 100)}%` : '',
    },
    {
      label: '总字数',
      value: t.words,
      foot: `平均 ${fmtNum(t.avgWords)} 字 / 篇 · 约 ${fmtNum(t.readingMinutes)} 分钟读完`,
      tag: wordDelta === null ? '' : `较上月 ${wordDelta >= 0 ? '+' : ''}${wordDelta}%`,
    },
    {
      label: '本月新增',
      value: t.thisMonth,
      foot: `占全部 ${t.posts ? Math.round((t.thisMonth / t.posts) * 100) : 0}% · 附件 ${t.attachments} 个`,
      tag: '',
    },
    {
      label: '媒体占用',
      value: fmtBytes(stats.media.total),
      foot: `${stats.media.count} 个文件`,
      tag: '',
    },
  ]
    .map(
      (s, i) => `<article class="card stat reveal" style="--i:${i}">
        <span class="stat__label">${s.label}</span>
        <span class="stat__value">${typeof s.value === 'number' ? fmtNum(s.value) : esc(s.value)}</span>
        <span class="stat__foot"><span>${esc(s.foot)}</span>${s.tag ? `<span class="tag tag--muted">${esc(s.tag)}</span>` : ''}</span>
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
  // 窄屏放不下 28 周时默认贴到最右边：读者想看的是最近，不是半年前
  const heatWrap = $('#heatmap .heat-wrap');
  /* 格子边长按卡片实测宽度算：28 列正好铺满，宽度变了重算一次，不靠 squeeze 网格 */
  const fitHeat = () => {
    if (!heatWrap) return;
    const heat = heatWrap.querySelector('.heat');
    const days = heatWrap.querySelector('.heat__days');
    if (!heat || innerWidth <= 720) return;
    const avail = heatWrap.clientWidth - (days ? days.offsetWidth : 0) - 6;
    const cell = Math.max(10, Math.floor((avail - 27 * 3) / 28));
    heatWrap.style.setProperty('--cell', `${cell}px`);
  };
  fitHeat();
  if (heatWrap && !heatWrap._ro) {
    heatWrap._ro = new ResizeObserver(() => fitHeat());
    heatWrap._ro.observe(heatWrap);
  }
  if (heatWrap && heatWrap.scrollWidth > heatWrap.clientWidth + 2) {
    heatWrap.scrollLeft = heatWrap.scrollWidth;
  }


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

  // 底部那行把等高多出来的空间用掉，顺带给一句能读的结论
  const catTotal = stats.categories.reduce((n, c) => n + c.count, 0);
  const topCat = [...stats.categories].sort((a, b) => b.count - a.count)[0];
  $('#cat-foot').textContent = topCat
    ? `共 ${catTotal} 篇 · 最多的是「${topCat.name}」${topCat.count} 篇 · 平均每类 ${Math.round(catTotal / stats.categories.length)} 篇`
    : '还没有文章';

  /* 体检卡：和体检页同一份 health.mjs 结果。
     这里不逐条罗列 —— 同一篇文章的「缺替代文本 + 摘要过长 + 孤岛」原来会占三行、
     标题重复出现三次，读起来像三篇不同的文章。按篇聚合成「哪篇 · 几处 · 都是什么」。 */
  const health = stats.health;
  const openCount = health ? health.counts.error + health.counts.warn + health.counts.info : 0;
  const LEVEL_RANK = { error: 3, warn: 2, info: 1 };
  const byPost = new Map();
  for (const c of health?.issues || []) {
    const key = c.slug || `__${c.title || c.code}`;
    const row = byPost.get(key) || {
      slug: c.slug,
      title: c.title || '站点级问题',
      count: 0,
      level: 'info',
      codes: new Set(),
    };
    row.count += 1;
    row.codes.add(HEALTH_LABEL[c.code] || c.code);
    if ((LEVEL_RANK[c.level] || 0) > (LEVEL_RANK[row.level] || 0)) row.level = c.level;
    byPost.set(key, row);
  }
  const dirtyPosts = [...byPost.values()].sort(
    (a, b) => (LEVEL_RANK[b.level] || 0) - (LEVEL_RANK[a.level] || 0) || b.count - a.count,
  );
  $('#check-count').textContent = health
    ? `${health.score} 分 · ${dirtyPosts.length} 篇 · ${openCount} 条`
    : '';
  $('#checks').innerHTML =
    dirtyPosts
      .slice(0, 4)
      .map(
        (row) => `<div class="check check--${row.level}" ${row.slug ? `data-open="${esc(row.slug)}"` : ''}>
        <span class="check__dot"></span>
        <div class="check__body">
          <strong>${esc(row.title)}</strong>
          <span>${row.count} 处 · ${esc([...row.codes].join('、'))}</span>
        </div>
      </div>`,
      )
      .join('') || '<div class="empty">内容都齐了</div>';
  $('#check-foot').innerHTML = health
    ? `${esc(healthVerdict(health.counts))} <a class="linkish" href="#/health">细看这 ${openCount} 条 →</a>`
    : '';

  requestAnimationFrame(() => {
    $$('.bar__fill').forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
  });

  root.querySelectorAll('[data-open]').forEach((el) => {
    el.addEventListener('click', () => (location.hash = `#/editor/${encodeURIComponent(el.dataset.open)}`));
  });
  $('[data-build-quick]', root).addEventListener('click', () => (location.hash = '#/publish'));
}

/* ============================== 个人 ============================== */

/**
 * 「个人」页：改的是前台那张作者卡与头像。
 *
 * 头像、称呼、简介、联系方式都进 src/data/site.json，顶栏 AuthorCard、
 * 关于页、页脚和 RSS 的作者字段共用同一份；这里不做影子副本，保存即落盘。
 * 站点页面开关与归档统计已经搬到「设置 → 站点与页面」，这一页只管"人是谁"。
 */
async function viewProfile(route, root) {
  setCrumbs(['后台', '个人']);
  const infoRes = await api.get('/api/info');
  const profile = infoRes.profile;
  const media = await loadMedia(true);
  const images = media.items.filter((m) => m.kind === 'image');

  const draft = {
    name: profile.author.name,
    bio: profile.author.bio,
    location: profile.author.location,
    avatar: profile.author.avatar,
    github: profile.contacts.github,
    mail: profile.contacts.mail,
    douyin: profile.contacts.douyin,
  };

  const githubUrl = (handle) => `https://github.com/${String(handle || '').replace(/^@/, '')}`;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">个人</h1>
        <p class="page-lead">顶栏头像卡的来源。改完保存，前台构建一次就生效。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--primary" id="pf-save">${icons.save}<span>保存</span></button>
      </div>
    </div>

    <div class="grid grid--sidebar">
      <div class="stack">
        <section class="card">
          <div class="card__head"><h2 class="card__title">头像</h2><span class="card__meta">public/media</span></div>
          <div class="pf-avatar">
            <span class="pf-avatar__frame">
              <img id="pf-avatar-img" src="${esc(draft.avatar)}" alt="当前头像" />
            </span>
            <div class="pf-avatar__body">
              <p class="pf-avatar__path"><code id="pf-avatar-path">${esc(draft.avatar)}</code></p>
              <div class="row" style="gap:8px">
                <button class="btn btn--secondary btn--sm" id="pf-pick">${icons.media}<span>从媒体库选</span></button>
                <button class="btn btn--subtle btn--sm" id="pf-upload">${icons.upload}<span>上传新图</span></button>
              </div>
              <p class="field__hint" style="margin-top:8px">建议正方形，256–512px。顶栏按 36px 显示，卡片里按 72px。</p>
            </div>
          </div>
          <input type="file" accept="image/*" hidden id="pf-file" />
        </section>

        <section class="card">
          <div class="card__head"><h2 class="card__title">介绍</h2><span class="card__meta">author</span></div>
          <label class="field">
            <span class="field__label">称呼</span>
            <input class="input" id="pf-name" maxlength="40" value="${esc(draft.name)}" />
          </label>
          <label class="field">
            <span class="field__label">一句话简介</span>
            <input class="input" id="pf-bio" maxlength="120" value="${esc(draft.bio)}" />
            <span class="field__hint">头像卡名字下面那行，最多 120 字。</span>
          </label>
          <label class="field">
            <span class="field__label">所在地</span>
            <input class="input" id="pf-location" maxlength="20" value="${esc(draft.location)}" style="max-width:200px" />
          </label>
        </section>

        <section class="card">
          <div class="card__head"><h2 class="card__title">联系方式</h2><span class="card__meta">头像浮层里的三行</span></div>
          <label class="field">
            <span class="field__label">GitHub</span>
            <input class="input" id="pf-github" maxlength="120" value="${esc(draft.github)}" placeholder="账号或主页地址" />
            <span class="field__hint">可以贴 <code>https://github.com/用户名</code>，只存用户名。</span>
          </label>
          <label class="field">
            <span class="field__label">邮箱</span>
            <input class="input" id="pf-mail" type="email" maxlength="120" value="${esc(draft.mail)}" />
          </label>
          <label class="field">
            <span class="field__label">抖音</span>
            <input class="input" id="pf-douyin" maxlength="40" value="${esc(draft.douyin)}" />
            <span class="field__hint">只做展示和复制，不跳到站外。</span>
          </label>
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="card__head"><h2 class="card__title">前台风头像卡</h2><span class="card__meta">实时预览</span></div>
          <div class="pf-preview">
            <div class="pf-preview__head">
              <img id="pf-preview-avatar" src="${esc(draft.avatar)}" alt="" />
              <div>
                <p class="pf-preview__name" id="pf-preview-name">${esc(draft.name)}</p>
                <p class="pf-preview__bio" id="pf-preview-bio">${esc(draft.bio)}</p>
              </div>
            </div>
            <ul class="pf-preview__links">
              <li><span class="pf-preview__icon">${icons.ghMark}</span><span id="pf-preview-github">${esc(draft.github)}</span></li>
              <li><span class="pf-preview__icon">${icons.mailBox}</span><span id="pf-preview-mail">${esc(draft.mail)}</span></li>
              <li><span class="pf-preview__icon">${icons.douyinMark}</span><span id="pf-preview-douyin">${esc(draft.douyin)}</span></li>
            </ul>
            <p class="pf-preview__more">关于我 <span aria-hidden="true">→</span></p>
          </div>
          <p class="field__hint" style="margin-top:10px">图标后面直接跟账号，不加「GitHub：」这类标签 —— 图标本身就是标签。</p>
        </section>

        <section class="card card--flat">
          <div class="card__head"><h2 class="card__title">不在这里改的</h2></div>
          <div class="kv">
            <div class="kv__row"><span class="kv__k">站点名称与描述</span><span class="kv__v"><a href="#/settings">设置 · 站点</a></span></div>
            <div class="kv__row"><span class="kv__k">归档与收藏入口</span><span class="kv__v"><a href="#/settings">设置 · 站点</a></span></div>
            <div class="kv__row"><span class="kv__k">主题与界面风格</span><span class="kv__v"><a href="#/settings">设置 · 外观</a></span></div>
          </div>
        </section>
      </div>
    </div>`;

  requestAnimationFrame(() => {
    $$('.bar__fill', root).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
  });

  /* ---------------- 预览同步 ---------------- */
  const syncPreview = () => {
    draft.name = $('#pf-name').value.trim();
    draft.bio = $('#pf-bio').value.trim();
    draft.github = $('#pf-github').value.trim();
    draft.mail = $('#pf-mail').value.trim();
    draft.douyin = $('#pf-douyin').value.trim();
    $('#pf-preview-name').textContent = draft.name || '未命名';
    $('#pf-preview-bio').textContent = draft.bio || '还没有简介';
    $('#pf-preview-github').textContent = draft.github || '未填写';
    $('#pf-preview-mail').textContent = draft.mail || '未填写';
    $('#pf-preview-douyin').textContent = draft.douyin || '未填写';
  };

  ['#pf-name', '#pf-bio', '#pf-github', '#pf-mail', '#pf-douyin'].forEach((sel) =>
    $(sel).addEventListener('input', syncPreview),
  );

  const setAvatar = (path) => {
    draft.avatar = path;
    $('#pf-avatar-img').src = path;
    $('#pf-preview-avatar').src = path;
    $('#pf-avatar-path').textContent = path;
  };

  /* ---------------- 从媒体库选 ---------------- */
  $('#pf-pick').addEventListener('click', () => {
    const drawer = openDrawer({
      title: '选一张头像',
      body: `<p class="page-lead" style="margin-bottom:12px">媒体库里 ${images.length} 张图片，点一张就用它。</p>
        <div class="pf-picker">
          ${
            images.length
              ? images
                  .map(
                    (m) => `<button type="button" class="pf-picker__item${m.path === draft.avatar ? ' is-active' : ''}" data-pick-avatar="${esc(m.path)}">
                      <img src="${esc(m.path)}" alt="" loading="lazy" />
                      <span>${esc(m.name)}</span>
                    </button>`,
                  )
                  .join('')
              : '<div class="empty">媒体库里还没有图片，先用「上传新图」。</div>'
          }
        </div>`,
    });
    drawer.el.querySelectorAll('[data-pick-avatar]').forEach((btn) =>
      btn.addEventListener('click', () => {
        setAvatar(btn.dataset.pickAvatar);
        drawer.close();
        toast('头像已选中，记得保存');
      }),
    );
  });

  /* ---------------- 上传新头像 ---------------- */
  $('#pf-upload').addEventListener('click', () => $('#pf-file').click());
  $('#pf-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const res = await api.upload([file]);
      const saved = res.uploaded[0];
      if (saved) {
        setAvatar(saved.path);
        state.cache.media = null;
        toast('已上传，记得保存');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  /* ---------------- 保存 ---------------- */
  $('#pf-save').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    syncPreview();
    btn.disabled = true;
    try {
      await api.put('/api/profile', {
        author: {
          name: draft.name,
          bio: draft.bio,
          location: $('#pf-location').value.trim(),
          avatar: draft.avatar,
        },
        contacts: { github: draft.github, mail: draft.mail, douyin: draft.douyin },
      });
      toast('已保存，重新构建后前台生效');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  // 归档年份条要等布局完成才能量到宽度，这里补一帧
  requestAnimationFrame(() => {
    $$('.bar__fill', root).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
  });
}

/* ============================== 数据（阅读量） ============================== */

/** 近 30 天曲线：手写 SVG，不引图表库 */
/* ============================== 数据（阅读量） ============================== */

/**
 * 折线：手写 SVG，不引图表库。
 *
 * points: [{ label, full, count }]，label 画在 X 轴（日 / 周 / 月三种粒度都吃得下），
 * full 只进 <title>，鼠标悬停看完整日期。
 *
 * 宽度按容器实测像素给定，viewBox 与 CSS 尺寸 1:1，所以 11px 的字和 2px 的线
 * 在任何窗口宽度下都是同一个粗细。原来是固定 viewBox 760 + width:100%，
 * 宽屏上整张图连字带线一起被放大，字号和线宽就跟页面其它元素对不上了。
 */
/** 趋势图的 ResizeObserver：全局只留一个，进页面时换新 */
let trendObserver = null;

function trendSvg(points, { title = '阅读趋势', width = 760 } = {}) {
  const W = Math.max(280, Math.round(width));
  const H = W < 520 ? 172 : 208;
  const padL = 10;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const rawMax = Math.max(1, ...points.map((d) => d.count));
  // 5 条水平网格线，所以上界取 4 的倍数，刻度才都是整数
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const step = points.length > 1 ? (W - padL - padR) / (points.length - 1) : 0;
  const x = (i) => padL + i * step;
  const y = (v) => H - padB - (v / max) * (H - padT - padB);

  const pts = points.map((d, i) => [x(i), y(d.count)]);
  const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - padB} L${padL},${H - padB} Z`;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((r) => {
      const gy = padT + r * (H - padT - padB);
      const value = Math.round(max * (1 - r));
      return `<line class="trend__grid" x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" vector-effect="non-scaling-stroke" />
        <text class="trend__tick" x="${padL}" y="${(gy - 4).toFixed(1)}">${value}</text>`;
    })
    .join('');

  /* 标签密度：窄屏 4 个、宽屏 7 个，再多就挤成一团；
     末尾那个「今天」永远画，所以离它太近的常规刻度直接让位 */
  const slots = W < 520 ? 4 : 7;
  const every = Math.max(1, Math.ceil(points.length / slots));
  const lastIdx = points.length - 1;
  const labels = points
    .map((d, i) => {
      const isLast = i === lastIdx;
      const wanted = i % every === 0;
      if (!isLast && (!wanted || (lastIdx - i) * step < 56)) return '';
      return `<text class="trend__tick trend__tick--x" x="${x(i).toFixed(1)}" y="${H - 9}">${esc(d.label)}</text>`;
    })
    .join('');

  const dots = pts
    .map(
      ([px, py], i) =>
        `<circle class="trend__dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.4" vector-effect="non-scaling-stroke"><title>${esc(points[i].full || points[i].label)} · ${points[i].count}</title></circle>`,
    )
    .join('');

  /* 悬停：竖直辅助线 + 跟随读数的标签。只看圆点上的原生 title 太小，
     而点与点之间那一大片空白也应该能读数。 */
  return `<svg class="trend__svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"
    aria-label="${esc(title)}" data-padl="${padL}" data-padb="${padB}" data-padt="${padT}" data-step="${step.toFixed(3)}" data-w="${W}" data-h="${H}">
    <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--colorBrandBackground);stop-opacity:.24" />
      <stop offset="100%" style="stop-color:var(--colorBrandBackground);stop-opacity:0" />
    </linearGradient></defs>
    ${grid}
    <path class="trend__area" d="${area}" fill="url(#trend-fill)" />
    <path class="trend__line" d="${line}" vector-effect="non-scaling-stroke" />
    ${dots}
    ${labels}
    <g class="trend__hover" hidden>
      <line class="trend__cursor" y1="${padT}" y2="${H - padB}" />
      <circle class="trend__cursor-dot" r="3.6" vector-effect="non-scaling-stroke" />
      <text class="trend__hover-label" y="${padT - 6}"></text>
    </g>
    <rect class="trend__hit" x="${padL}" y="${padT}" width="${Math.max(0, W - padL - padR)}"
      height="${Math.max(0, H - padT - padB)}" fill="transparent" style="cursor:crosshair" />
  </svg>`;
}

/**
 * 让趋势图支持鼠标悬停读数。
 *
 * svg 按容器实测宽度 1:1 画，所以横向不用换算：把鼠标位置减掉左内边距、
 * 除以每格步长就是第几个点。两侧各夹一格，避免边缘读数跳到隔壁。
 */
function wireTrendHover(host, points) {
  const svg = host?.querySelector('.trend__svg');
  if (!svg || !points?.length) return;
  const padL = Number(svg.dataset.padl) || 10;
  const step = Number(svg.dataset.step) || 1;
  const group = svg.querySelector('.trend__hover');
  const line = group?.querySelector('.trend__cursor');
  const dot = group?.querySelector('.trend__cursor-dot');
  const label = group?.querySelector('.trend__hover-label');
  const hit = svg.querySelector('.trend__hit');
  if (!group || !line || !dot || !label || !hit) return;

  const show = (idx) => {
    const i = Math.max(0, Math.min(points.length - 1, idx));
    const cx = padL + i * step;
    const srcDot = svg.querySelectorAll('.trend__dot')[i];
    const cy = srcDot ? Number(srcDot.getAttribute('cy')) : 0;
    line.setAttribute('x1', cx);
    line.setAttribute('x2', cx);
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    label.textContent = `${points[i].full || points[i].label} · ${points[i].count}`;
    const anchor = i > points.length - 3 ? 'end' : i < 2 ? 'start' : 'middle';
    label.setAttribute('text-anchor', anchor);
    label.setAttribute('x', cx);
    group.hidden = false;
  };

  const onMove = (e) => {
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / (Number(svg.dataset.w) || rect.width || 1);
    const px = (e.clientX - rect.left) / (scale || 1);
    show(Math.round((px - padL) / (step || 1)));
  };
  const onLeave = () => {
    group.hidden = true;
  };
  hit.addEventListener('pointermove', onMove);
  hit.addEventListener('pointerleave', onLeave);
  hit.addEventListener('pointerdown', onMove);
}

async function viewAnalytics(route, root) {
  setCrumbs(['后台', '数据']);
  let range = route.params.get('range') || '30d';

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
        <div>
          <h2 class="card__title">阅读趋势</h2>
          <span class="card__meta" id="an-trend-meta"></span>
        </div>
        <div class="seg" id="an-range" role="tablist" aria-label="时间范围">
          <button type="button" class="seg__btn" data-range="30d" role="tab">30 天</button>
          <button type="button" class="seg__btn" data-range="quarter" role="tab">季度</button>
          <button type="button" class="seg__btn" data-range="year" role="tab">一年</button>
        </div>
      </div>
      <div class="trend-metrics" id="an-trend-metrics"></div>
      <div id="an-trend"></div>
      <p class="trend-span" id="an-trend-span"></p>
    </section>

    <section class="card">
      <div class="card__head">
        <h2 class="card__title">阅读排行</h2>
        <span class="card__meta" id="an-rank-meta"></span>
      </div>
      <div class="rank" id="an-rank"></div>
    </section>
  </div>`;

  /** 环比 / 同比：null 表示上一窗口没有记录，只写「—」，不编 -100% 这种假涨跌 */
  const rate = (value) => {
    if (value === null) return '—';
    if (value === 0) return '持平';
    return `${value > 0 ? '↑' : '↓'} ${Math.abs(value)}%`;
  };
  const rateClass = (value) =>
    value === null ? 'is-none' : value > 0 ? 'is-up' : value < 0 ? 'is-down' : 'is-flat';

  const fmtRange = (from, to) => {
    const f = (s) => s.replace(/-/g, '/');
    return from === to ? f(from) : `${f(from)} – ${f(to)}`;
  };

  /* ---------- 趋势图：按容器实测宽度画，窗口变了才重画 ---------- */
  let lastTrend = null;
  let chartW = 0;

  const chart = (trend) => {
    const host = $('#an-trend');
    const w = Math.max(280, Math.floor((host?.clientWidth || 720) - 8));
    chartW = w;
    return `<div class="trend">${trendSvg(trend.points, { title: `${trend.label}阅读趋势`, width: w })}</div>`;
  };

  let pending = 0;
  const ro = new ResizeObserver(() => {
    const host = $('#an-trend');
    if (!host || !host.isConnected) {
      ro.disconnect();
      return;
    }
    if (!lastTrend || !host.querySelector('.trend__svg')) return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const w = Math.floor(host.clientWidth - 8);
      // 差 16px 以内不动手，避免拖动窗口时一直重画
      if (Math.abs(w - chartW) < 16) return;
      host.innerHTML = chart(lastTrend);
      wireTrendHover(host, lastTrend.points);
    });
  });
  trendObserver?.disconnect();
  trendObserver = ro;
  ro.observe(root);

  const paint = (data) => {
    const t = data.totals;
    const trend = data.trend;
    lastTrend = trend;
    const s = trend.sums;
    const cards = [
      { label: '总阅读', value: t.views, foot: `平均 ${fmtNum(t.avg)} 次 / 篇` },
      { label: '今日', value: t.today, foot: '按 UTC+8 自然日结算' },
      { label: '近 7 天', value: t.last7, foot: `日均 ${Math.round(t.last7 / 7)} 次` },
      {
        label: trend.label,
        value: s.current,
        foot: `日均 ${Math.round(s.current / (trend.days || 30))} 次`,
        tag: s.delta === null ? '' : `${s.delta >= 0 ? '↑' : '↓'} ${Math.abs(s.delta)}% 环比`,
      },
    ];
    $('#an-grid').innerHTML = cards
      .map(
        (c, i) => `<article class="card stat reveal" style="--i:${i}">
        <span class="stat__label">${c.label}</span>
        <span class="stat__value">${fmtNum(c.value)}</span>
        <span class="stat__foot"><span>${esc(c.foot)}</span>${
          c.tag ? `<span class="tag tag--muted">${esc(c.tag)}</span>` : ''
        }</span>
      </article>`,
      )
      .join('');

    const peak = Math.max(0, ...trend.points.map((p) => p.count));
    $('#an-trend-meta').textContent =
      trend.unit === 'day' ? '按天' : trend.unit === 'week' ? '按周汇总' : '按月汇总';
    $('#an-trend-metrics').innerHTML = `
      <div class="trend-metric">
        <span class="trend-metric__label">${trend.label}阅读</span>
        <span class="trend-metric__value">${fmtNum(s.current)}</span>
        <span class="trend-metric__foot">${fmtRange(trend.spans.from, trend.spans.to)}</span>
      </div>
      <div class="trend-metric">
        <span class="trend-metric__label">环比</span>
        <span class="trend-metric__value ${rateClass(s.delta)}">${rate(s.delta)}</span>
        <span class="trend-metric__foot">上一窗口 ${fmtNum(s.prev)} 次</span>
      </div>
      <div class="trend-metric">
        <span class="trend-metric__label">同比</span>
        <span class="trend-metric__value ${rateClass(s.deltaYoy)}">${rate(s.deltaYoy)}</span>
        <span class="trend-metric__foot">去年同期 ${fmtNum(s.yoy)} 次</span>
      </div>
      <div class="trend-metric">
        <span class="trend-metric__label">峰值</span>
        <span class="trend-metric__value">${fmtNum(peak)}</span>
        <span class="trend-metric__foot">${trend.unit === 'day' ? '单日最高' : trend.unit === 'week' ? '单周最高' : '单月最高'}</span>
      </div>`;

    $('#an-trend').innerHTML = t.views
      ? chart(trend)
      : `<div class="empty">${icons.eye}<strong>还没有阅读记录</strong><span>在浏览器里打开任意一篇文章，这里就会开始有数据。</span></div>`;
    if (t.views) wireTrendHover($('#an-trend'), trend.points);

    $('#an-trend-span').textContent =
      `环比窗口 ${fmtRange(trend.spans.prevFrom, trend.spans.prevTo)} · 同比窗口 ${fmtRange(trend.spans.yoyFrom, trend.spans.yoyTo)}`;

    $$('#an-range [data-range]').forEach((el) => {
      const on = el.dataset.range === trend.range;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', String(on));
    });

    const top = data.posts.filter((p) => p.total > 0).slice(0, 10);
    $('#an-rank-meta').textContent = top.length ? `Top ${top.length}` : '';
    if (!top.length) {
      $('#an-rank').innerHTML = `<div class="empty">${icons.post}<strong>还没有可排行的文章</strong><span>先让几篇文章被读到。</span></div>`;
      return;
    }
    const max = top[0].total || 1;
    $('#an-rank').innerHTML = top
      .map(
        (p, i) => `<div class="rank__row reveal" style="--i:${Math.min(i, 5)}" data-open="${esc(p.slug.replace(/^\/posts\//, ''))}">
        <span class="rank__no${i < 3 ? ' is-top' : ''}">${i + 1}</span>
        <div class="rank__body">
          <div class="rank__title">
            <strong>${esc(p.title)}</strong>
            ${p.draft ? '<span class="tag tag--warning">草稿</span>' : ''}
            ${p.category ? `<span class="tag tag--muted">${esc(p.category)}</span>` : ''}
          </div>
          <span class="rank__bar"><span class="rank__fill" data-w="${(p.total / max).toFixed(3)}"></span></span>
        </div>
        <div class="rank__stats">
          <span class="rank__num">${fmtNum(p.total)}</span>
          <span class="rank__sub">近 30 天 ${fmtNum(p.last30)} · ${fmtNum(p.comments)} 评论 · ${fmtNum(p.likes || 0)} 赞</span>
        </div>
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
      paint(await api.get(`/api/admin/views?range=${encodeURIComponent(range)}`));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  $('#an-range').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-range]');
    if (!btn || btn.dataset.range === range) return;
    range = btn.dataset.range;
    history.replaceState(null, '', `#/analytics?range=${range}`);
    load();
  });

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
    <div class="card card--flat" style="padding:12px;margin-bottom:12px">
      <div class="toolbar">
        <div class="search toolbar__search">
          <span class="search__icon">${icons.search}</span>
          <input class="search__input" id="post-search" style="width:100%" placeholder="搜索标题、摘要、标签" value="${esc(q)}" />
        </div>
        <div class="toolbar__filters">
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
        </div>
        <span class="toolbar__meta" id="post-count"></span>
      </div>
    </div>
    <div class="bulkbar bulkbar--pop" id="post-bulk" hidden>
      <span class="bulkbar__label" id="post-bulk-label">未选择</span>
      <span class="spacer"></span>
      <button class="btn btn--subtle btn--sm" data-bulk="publish" disabled>${icons.check}<span>发布</span></button>
      <button class="btn btn--subtle btn--sm" data-bulk="draft" disabled>${icons.edit}<span>转草稿</span></button>
      <select class="select select--sm" id="bulk-category" aria-label="批量改分类" disabled>
        <option value="">改分类…</option>
      </select>
      <button class="btn btn--subtle btn--sm bulkbar__danger" data-bulk="delete" disabled>${icons.trash}<span>删除</span></button>
      <button class="btn btn--subtle btn--sm" data-bulk-clear disabled>取消选择</button>
    </div>
    <div id="post-table"></div>`;

  const taxonomy = await loadTaxonomy();
  $('#filter-category').innerHTML =
    '<option value="">全部分类</option>' +
    taxonomy.categories
      .map((c) => `<option value="${esc(c.name)}" ${category === c.name ? 'selected' : ''}>${esc(c.name)}（${c.count}）</option>`)
      .join('');
  $('#bulk-category').innerHTML =
    '<option value="">改分类…</option>' +
    taxonomy.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');

  /** 当前列表与勾选集合；列表刷新时只保留还在的 slug */
  let current = [];
  const picked = new Set();

  const paintBulk = () => {
    const n = picked.size;
    $('#post-bulk-label').innerHTML = n ? `已选 <b>${n}</b> 篇` : '未选择';
    $('#post-bulk').hidden = n === 0;
    $('#post-bulk').classList.toggle('has-selection', n > 0);
    $$('#post-bulk [data-bulk]').forEach((el) => (el.disabled = n === 0));
    $('#bulk-category').disabled = n === 0;
    $('[data-bulk-clear]').disabled = n === 0;
    const all = $('#post-all');
    if (all) {
      all.checked = current.length > 0 && current.every((p) => picked.has(p.slug));
      all.indeterminate = n > 0 && !all.checked;
    }
  };

  const render = async () => {
    const params = new URLSearchParams();
    if (state.filters.q) params.set('q', state.filters.q);
    if (state.filters.category) params.set('category', state.filters.category);
    if (state.filters.status) params.set('status', state.filters.status);
    if (state.filters.sort) params.set('sort', state.filters.sort);
    if (tag) params.set('tag', tag);
    const res = await api.get(`/api/posts?${params.toString()}`);
    const posts = res.posts;
    current = posts;
    for (const slug of [...picked]) if (!posts.some((p) => p.slug === slug)) picked.delete(slug);
    $('#post-count').textContent = `${res.total} 篇${tag ? ` · 标签「${tag}」` : ''}`;
    const host = $('#post-table');
    if (!posts.length) {
      host.innerHTML = `<div class="table"><div class="empty">${icons.post}<strong>没有匹配的文章</strong><span>换个关键词，或者新建一篇。</span></div></div>`;
      paintBulk();
      return;
    }
    const sortBtn = (field, label, extra = '') =>
      `<button type="button" class="th--sort${extra ? ` ${extra}` : ''}${state.filters.sort === field ? ' is-sorted' : ''}"
        data-sort="${field}" aria-label="按${label}排序">${label}${icons.caretDown}</button>`;
    host.innerHTML = `<div class="table table--pick table--sticky">
      <div class="table__head">
        <span class="table__pick"><input type="checkbox" class="pick" id="post-all" aria-label="全选当前列表" /></span>
        ${sortBtn('title', '标题')}<span class="table__cell--sm">分类</span>${sortBtn('date', '日期', 'table__cell--md')}${sortBtn('words', '字数', 'table__cell--hide')}<span>状态</span>
      </div>
      ${posts
        .map(
          (p, i) => `<div class="table__row reveal${picked.has(p.slug) ? ' is-selected' : ''}" style="--i:${Math.min(i, 8)}" data-open="${esc(p.slug)}">
          <span class="table__pick">
            <input type="checkbox" class="pick" data-pick="${esc(p.slug)}" aria-label="选择《${esc(p.title)}》"${picked.has(p.slug) ? ' checked' : ''} />
          </span>
          <div class="table__title">
            <strong>${esc(p.title)}</strong>
            <span>${esc(p.description || p.slug)}</span>
          </div>
          <span class="table__cell table__cell--sm"><span class="tag tag--muted">${esc(p.category)}</span></span>
          <span class="table__cell table__cell--md">${fmtDate(p.pubDate)}</span>
          <span class="table__cell table__cell--hide">${fmtNum(p.words)}</span>
          <span class="table__cell">${p.draft ? '<span class="tag tag--warning">草稿</span>' : '<span class="tag tag--success">已发布</span>'}</span>
        </div>`,
        )
        .join('')}
    </div>`;
    host.querySelectorAll('[data-pick]').forEach((box) =>
      box.addEventListener('click', (e) => e.stopPropagation()),
    );
    host.querySelectorAll('[data-pick]').forEach((box) =>
      box.addEventListener('change', () => {
        const slug = box.dataset.pick;
        if (box.checked) picked.add(slug);
        else picked.delete(slug);
        box.closest('.table__row')?.classList.toggle('is-selected', box.checked);
        paintBulk();
      }),
    );
    $$('[data-sort]', host).forEach((btn) =>
      btn.addEventListener('click', () => {
        if (state.filters.sort === btn.dataset.sort) return;
        state.filters.sort = btn.dataset.sort;
        $('#filter-sort').value = btn.dataset.sort;
        sync();
      }),
    );
    $('#post-all', host)?.addEventListener('change', (e) => {
      const on = e.target.checked;
      picked.clear();
      if (on) current.forEach((p) => picked.add(p.slug));
      $$('#post-table [data-pick]').forEach((box) => {
        box.checked = on;
        box.closest('.table__row')?.classList.toggle('is-selected', on);
      });
      paintBulk();
    });
    host.querySelectorAll('[data-open]').forEach((el) =>
      el.addEventListener('click', () => (location.hash = `#/editor/${encodeURIComponent(el.dataset.open)}`)),
    );
    paintBulk();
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

  // 全选框在表头里，随每次渲染重建，绑定放在 render 内

  $('[data-bulk-clear]').addEventListener('click', () => {
    picked.clear();
    $$('#post-table [data-pick]').forEach((box) => {
      box.checked = false;
      box.closest('.table__row')?.classList.remove('is-selected');
    });
    $('#bulk-category').value = '';
    paintBulk();
  });

  /* 批量分类：改了 select 立刻执行，然后把 select 复位 */
  $('#bulk-category').addEventListener('change', async (e) => {
    const category = e.target.value;
    if (!category || !picked.size) return;
    const btn = e.target;
    btn.disabled = true;
    try {
      const res = await api.post('/api/posts/bulk', { action: 'category', slugs: [...picked], category });
      toast(`已把 ${res.affected} 篇移到「${category}」${res.failed.length ? `，${res.failed.length} 篇失败` : ''}`);
      picked.clear();
      state.cache.posts = null;
      state.cache.stats = null;
      state.cache.taxonomy = null;
      e.target.value = '';
      await render();
      refreshNavBadges();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = picked.size === 0;
    }
  });

  $('#post-bulk').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-bulk]');
    if (!btn || !picked.size) return;
    const action = btn.dataset.bulk;
    const slugs = [...picked];

    if (action === 'delete') {
      const titles = current
        .filter((p) => picked.has(p.slug))
        .slice(0, 4)
        .map((p) => `<li>${esc(p.title)}</li>`)
        .join('');
      const yes = await dangerDialog({
        title: `删除 ${slugs.length} 篇文章`,
        body: `<p>Markdown 文件会从 <code>src/content/blog</code> 里删掉，评论和阅读量数据不会跟着清。</p>
          <ul class="danger-list">${titles}${slugs.length > 4 ? `<li>…还有 ${slugs.length - 4} 篇</li>` : ''}</ul>`,
        confirmText: '删除文章',
      });
      if (!yes) return;
    }

    btn.disabled = true;
    btn.classList.add('is-busy');
    try {
      const res = await api.post('/api/posts/bulk', { action, slugs });
      const verb = { publish: '已发布', draft: '已转为草稿', delete: '已删除' }[action] || '已处理';
      toast(`${verb} ${res.affected} 篇${res.failed.length ? `，${res.failed.length} 篇失败` : ''}`);
      if (res.failed.length) console.warn('批量操作失败', res.failed);
      picked.clear();
      state.cache.posts = null;
      state.cache.stats = null;
      state.cache.taxonomy = null;
      if (action === 'delete' && !state.filters.status) {
        /* 删除后总数变了，统计卡和侧栏徽章要重算 */
        await loadStats(true).catch(() => {});
      }
      await render();
      refreshNavBadges();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.classList.remove('is-busy');
      paintBulk();
    }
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
        series: '',
        seriesOrder: '',
        pubDate: todayISO(),
        updatedDate: '',
        draft: true,
        scheduled: false,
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
    <div class="editor" data-view="md">
      <div class="editor__main">
        <div class="row" style="gap:8px">
          <button class="btn btn--primary" data-save>${icons.save}<span>保存</span></button>
          <button class="btn btn--secondary" data-toggle-preview>${icons.eye}<span>预览</span></button>
          <button class="btn btn--secondary" data-preview-link>${icons.external}<span>预览链接</span></button>
          ${isNew ? '' : `<button class="btn btn--secondary" data-history>${icons.history}<span>修订历史</span></button>`}
          ${isNew ? '' : `<a class="btn btn--secondary" data-open-site href="${esc(siteHref(`posts/${post.slug}/`))}" target="_blank" rel="noreferrer">${icons.external}<span>看前台</span></a>`}
          <span class="spacer"></span>
          <span class="card__meta" data-status></span>
        </div>
        <input class="editor__title" data-field="title" placeholder="标题" value="${esc(post.frontmatter.title)}" />
        <div class="seg seg--editor" role="tablist" aria-label="编辑、预览或文章信息" data-editor-tabs>
          <button class="seg__btn" role="tab" data-editor-tab="md" aria-selected="true">写</button>
          <button class="seg__btn" role="tab" data-editor-tab="preview" aria-selected="false">预览</button>
          <button class="seg__btn" role="tab" data-editor-tab="side" aria-selected="false">信息</button>
        </div>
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
            <span class="field__hint" style="margin-top:-4px">草稿 + 发布日期 + 下面那个「到点自动发布」= 定时发布：每天你设的时间（默认 08:00，在「设置 → 定时构建」里改）检查一次，日期到了自动转正式并构建。</span>
            <label class="switch">
              <input type="checkbox" data-field="scheduled" ${post.frontmatter.scheduled ? 'checked' : ''} />
              <span class="switch__track"><span class="switch__thumb"></span></span>
              <span>到点自动发布（定时）</span>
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

        <section class="card">
          <div class="card__head"><h2 class="card__title">系列（专栏）</h2></div>
          <div class="stack" style="gap:12px">
            <label class="field">
              <span class="field__label">归到哪个系列</span>
              <select class="select" data-field="series">
                <option value="" ${post.frontmatter.series ? '' : 'selected'}>不属于系列</option>
                ${taxonomy.series
                  .map(
                    (s) =>
                      `<option value="${esc(s.slug)}" ${post.frontmatter.series === s.slug ? 'selected' : ''}>${esc(s.title)}（${s.count} 篇）</option>`,
                  )
                  .join('')}
              </select>
              <span class="field__hint">系列的中文名与说明写在 src/data/series.json，这里只选归属。</span>
            </label>
            <label class="field">
              <span class="field__label">在系列里的序号</span>
              <input class="input" type="number" min="1" step="1" data-field="seriesOrder" value="${esc(post.frontmatter.seriesOrder)}" />
              <span class="field__hint">从 1 开始。留空则按发布时间接在系列末尾。</span>
            </label>
          </div>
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
      series: $('[data-field=series]', root).value,
      seriesOrder: (() => {
        const raw = $('[data-field=seriesOrder]', root).value.trim();
        return raw === '' ? '' : Number(raw);
      })(),
      pubDate: $('[data-field=pubDate]', root).value || todayISO(),
      draft: $('[data-field=draft]', root).checked,
      scheduled: $('[data-field=scheduled]', root).checked,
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
  /* 窄屏：写 / 预览 / 信息 三档切换，不用滚两遍 */
  const editorEl = $('.editor', root);
  $$('[data-editor-tab]', root).forEach((btn) =>
    btn.addEventListener('click', () => {
      const view = btn.dataset.editorTab;
      editorEl.dataset.view = view;
      $$('[data-editor-tab]', root).forEach((el) => el.setAttribute('aria-selected', String(el === btn)));
    }),
  );

  $('[data-toggle-preview]', root).addEventListener('click', (e) => {
    const split = $('[data-split]', root);
    split.classList.toggle('is-single');
    const single = split.classList.contains('is-single');
    $('[data-preview-pane]', root).hidden = single;
    e.currentTarget.querySelector('span').textContent = single ? '分屏' : '预览';
  });

  /* ---------- 修订历史：git log 就是版本表 ---------- */
  $('[data-history]', root)?.addEventListener('click', async () => {
    const d = openDrawer({
      title: `修订历史 · ${post.frontmatter.title || post.slug}`,
      wide: true,
      body: `<div class="empty">${icons.history}<strong>正在读 git 记录</strong><span>机械盘上可能要一两秒。</span></div>`,
    });
    const bodyEl2 = d.el.querySelector('.drawer__body');
    let commits = [];
    try {
      const res = await api.get(`/api/posts/${encodeURIComponent(post.slug)}/history`);
      commits = res.commits || [];
    } catch (err) {
      bodyEl2.innerHTML = `<div class="empty">${icons.warning}<strong>${esc(err.message)}</strong><span>后台需要在项目根目录、且这台机器上有 git。</span></div>`;
      return;
    }
    if (!commits.length) {
      bodyEl2.innerHTML = `<div class="empty">${icons.history}<strong>还没有提交记录</strong><span>这篇写过但没提交过，恢复功能没有参照。先在「构建与发布」提交一次。</span></div>`;
      return;
    }

    bodyEl2.innerHTML = `
      <p class="field__hint" style="margin:0">每篇的提交都在这里。左边选一版，右边看这次提交对这篇的改动；「恢复」只写工作区，不自动提交 —— 恢复完先去「构建与发布」看 diff。</p>
      <div class="hist">
        <div class="hist__list" data-hist-list>
          ${commits
            .map(
              (c, i) => `<button type="button" class="hist__row${i === 0 ? ' is-active' : ''}" data-sha="${esc(c.sha)}">
                <span class="hist__date">${esc(c.date)}</span>
                <span class="hist__subject">${esc(c.subject)}</span>
                <span class="hist__meta">${esc(c.short)} · ${esc(c.author)}</span>
              </button>`,
            )
            .join('')}
        </div>
        <div class="hist__detail" data-hist-detail><div class="empty">${icons.history}<strong>选一版</strong><span>右栏显示这次提交对这篇的 diff。</span></div></div>
      </div>`;

    const listEl = $('[data-hist-list]', bodyEl2);
    const detailEl = $('[data-hist-detail]', bodyEl2);

    const diffHtml = (diff) => {
      if (!diff.trim()) return '<p class="field__hint">这次提交只动了 frontmatter 之外的元信息，没取出 diff。</p>';
      return `<pre class="hist__diff">${diff
        .split('\n')
        .slice(0, 400)
        .map((line) => {
          const cls = line.startsWith('+++') || line.startsWith('---')
            ? 'hist__line hist__line--meta'
            : line.startsWith('@@')
              ? 'hist__line hist__line--hunk'
              : line.startsWith('+')
                ? 'hist__line hist__line--add'
                : line.startsWith('-')
                  ? 'hist__line hist__line--del'
                  : 'hist__line';
          return `<span class="${cls}">${esc(line) || ' '}</span>`;
        })
        .join('')}</pre>`;
    };

    const openEntry = async (sha, btn) => {
      listEl.querySelectorAll('.hist__row').forEach((r) => r.classList.toggle('is-active', r === btn));
      detailEl.innerHTML = `<div class="empty">${icons.spinner}<strong>读取中</strong></div>`;
      try {
        const res = await api.get(`/api/posts/${encodeURIComponent(post.slug)}/history/${sha}`);
        const e = res.entry;
        detailEl.innerHTML = `
          <div class="hist__entry-head">
            <p class="hist__entry-subject">${esc(e.subject)}</p>
            <p class="hist__entry-meta"><code>${esc(e.short)}</code> · ${esc(e.date)} · ${esc(e.author)}</p>
          </div>
          ${diffHtml(e.diff || '')}
          <div class="row" style="margin-top:12px">
            <span class="field__hint" style="margin:0">当前文件会另存到 <code>data/restore-backup/</code></span>
            <span class="spacer"></span>
            <button class="btn btn--danger btn--sm" data-restore>${icons.history}<span>恢复这一版</span></button>
          </div>`;
        detailEl.querySelector('[data-restore]').addEventListener('click', async () => {
          const yes = await confirmDialog({
            title: '恢复到这一版？',
            body: `<p><strong>${esc(post.frontmatter.title || post.slug)}</strong> 的正文与 frontmatter 会被 <code>${esc(e.short)}</code> 这一版覆盖。</p>
              <p class="field__hint">当前内容会另存一份到 <code>data/restore-backup/</code>，git 里也留着，所以不是不可逆。恢复后别急着提交，先看 diff。</p>`,
            confirmText: '恢复',
            danger: true,
          });
          if (!yes) return;
          try {
            await api.post(`/api/posts/${encodeURIComponent(post.slug)}/restore`, { sha: e.sha });
            state.cache.posts = null;
            state.cache.stats = null;
            d.close();
            toast('已恢复到这一版，检查 diff 后再提交');
            await renderRoute();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      } catch (err) {
        detailEl.innerHTML = `<div class="empty">${icons.warning}<strong>${esc(err.message)}</strong></div>`;
      }
    };

    listEl.querySelectorAll('.hist__row').forEach((btn) =>
      btn.addEventListener('click', () => openEntry(btn.dataset.sha, btn)),
    );
    openEntry(commits[0].sha, listEl.querySelector('.hist__row'));
  });

  /* ---------- 草稿预览链接 ---------- */
  $('[data-preview-link]', root).addEventListener('click', async () => {
    const d = openDrawer({
      title: '预览链接',
      body: `<p class="field__hint" style="margin:0">前台是静态站，草稿不进构建。这里用编辑器里当前的内容（含未保存的改动）生成一个带令牌的临时页面，谁拿到链接谁能看。</p>
        <label class="field">
          <span class="field__label">有效期</span>
          <select class="select" data-prev-hours>
            <option value="24">24 小时</option>
            <option value="72" selected>3 天</option>
            <option value="168">7 天</option>
          </select>
        </label>
        <div class="row">
          <button class="btn btn--primary" data-prev-create>${icons.plus}<span>生成链接</span></button>
          <span class="spacer"></span>
          <span class="field__hint" data-prev-hint style="margin:0"></span>
        </div>
        <div data-prev-result></div>
        <div>
          <div class="row" style="margin-bottom:6px"><strong style="font-size:13px">还在生效的链接</strong><span class="spacer"></span><span class="card__meta" data-prev-count></span></div>
          <div class="prev-list" data-prev-list><div class="field__hint">读取中…</div></div>
        </div>`,
    });

    const resultBox = d.el.querySelector('[data-prev-result]');
    const listBox = d.el.querySelector('[data-prev-list]');
    const hint = d.el.querySelector('[data-prev-hint]');

    const copy = async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        toast('链接已复制');
      } catch {
        toast('复制失败，浏览器不允许', 'error');
      }
    };

    const paintList = (items) => {
      const live = items.filter((i) => !i.expired);
      d.el.querySelector('[data-prev-count]').textContent = `${live.length} 个`;
      listBox.innerHTML = live.length
        ? live
            .map(
              (i) => `<div class="prev-row">
                <div class="prev-row__main">
                  <p class="prev-row__title">${esc(i.title || i.slug || '未命名')}</p>
                  <p class="prev-row__meta"><code>/preview/${esc(i.token)}</code> · ${fmtDateTime(i.expiresAt)} 到期</p>
                </div>
                <button class="iconbtn" data-prev-copy="${esc(i.token)}" title="复制链接">${icons.copy}</button>
                <button class="iconbtn" data-prev-open="${esc(i.token)}" title="打开">${icons.external}</button>
                <button class="iconbtn prev-row__x" data-prev-del="${esc(i.token)}" title="吊销">${icons.trash}</button>
              </div>`,
            )
            .join('')
        : '<p class="field__hint" style="margin:0">没有生效中的链接。</p>';
    };

    const baseOf = (res) => res.base || '';

    const loadList = async () => {
      try {
        const res = await api.get('/api/previews');
        hint.textContent = res.lan
          ? '当前允许局域网访问，链接可直接发给同一网段的人'
          : '后台只听本机，链接在本机浏览器打开';
        paintList(res.items || []);
        return res;
      } catch (err) {
        listBox.innerHTML = `<p class="field__hint" style="margin:0">${esc(err.message)}</p>`;
        return { items: [], base: '' };
      }
    };

    const meta = await loadList();

    listBox.addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-prev-copy]');
      const openBtn = e.target.closest('[data-prev-open]');
      const delBtn = e.target.closest('[data-prev-del]');
      if (copyBtn) return copy(`${meta.base}/preview/${copyBtn.dataset.prevCopy}`);
      if (openBtn) return window.open(`${meta.base}/preview/${openBtn.dataset.prevOpen}`, '_blank', 'noreferrer');
      if (delBtn) {
        try {
          const res = await api.del(`/api/previews/${delBtn.dataset.prevDel}`);
          paintList(res.items || []);
          toast('链接已吊销');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    });

    d.el.querySelector('[data-prev-create]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const data = collect();
      if (!data.frontmatter.title) {
        toast('先写个标题', 'error');
        return;
      }
      const hours = Number(d.el.querySelector('[data-prev-hours]').value) || 72;
      const html = buildPreviewHtml({
        title: data.frontmatter.title,
        description: data.frontmatter.description,
        bodyHtml: renderMarkdown(data.body),
        slug: post.slug || '',
        category: data.frontmatter.category,
        pubDate: data.frontmatter.pubDate,
        words: countChars(data.body),
      });
      btn.disabled = true;
      try {
        const res = await api.post('/api/previews', {
          slug: post.slug || '',
          title: data.frontmatter.title,
          html,
          hours,
        });
        resultBox.innerHTML = `<div class="prev-made">
          <p class="prev-made__label">链接已生成，${esc(String(res.hours))} 小时后失效</p>
          <p class="prev-made__url" data-prev-url>${esc(res.url)}</p>
          <div class="prev-made__row">
            <button class="btn btn--secondary btn--sm" data-prev-copy-now>${icons.copy}<span>复制链接</span></button>
            <button class="btn btn--secondary btn--sm" data-prev-open-now>${icons.external}<span>打开</span></button>
          </div>
        </div>`;
        paintList(res.items || []);
        resultBox.querySelector('[data-prev-copy-now]').addEventListener('click', () => copy(res.url));
        resultBox.querySelector('[data-prev-open-now]').addEventListener('click', () =>
          window.open(res.url, '_blank', 'noreferrer'),
        );
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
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

/* ============================== 分类与标签 ============================== */

/**
 * 分类和标签原来各占一页，做的事是同一件：看内容怎么被组织、怎么跳去筛选文章。
 * 合成一页，用分段控件切换 —— 分类少而固定（还能隐藏），标签多而散，
 * 分开看比混在一屏更清楚，但没必要占两个导航位。
 */
async function viewTaxonomy(route, root, forcedTab) {
  setCrumbs(['后台', '分类与标签']);
  let tab = forcedTab || route.params.get('tab') || 'categories';
  if (tab !== 'tags') tab = 'categories';

  const [taxonomy, stats] = await Promise.all([loadTaxonomy(true), loadStats(true)]);
  const byName = new Map(stats.categories.map((c) => [c.name, c]));
  const maxWords = Math.max(1, ...stats.categories.map((c) => c.words));
  const tags = [...taxonomy.tags].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
  const tagMax = Math.max(1, ...tags.map((t) => t.count));
  const totalRefs = tags.reduce((n, t) => n + t.count, 0);
  const cloudLevel = (count) => (count >= 3 ? ' cloud-chip--l3' : count === 2 ? ' cloud-chip--l2' : '');
  let hidden = [...(taxonomy.hiddenCategories || [])];
  const isHidden = (slug) => hidden.includes(slug);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">分类与标签</h1>
        <p class="page-lead">分类是固定五个、决定导航与列表骨架；标签随写随长、用来串同类内容。管入口、看分布都在这一页。</p>
      </div>
      <div class="page-actions">
        <div class="seg" role="tablist" aria-label="分类或标签">
          <button type="button" class="seg__btn" role="tab" data-tax-tab="categories" aria-selected="${tab === 'categories'}">分类 · ${taxonomy.categories.length}</button>
          <button type="button" class="seg__btn" role="tab" data-tax-tab="tags" aria-selected="${tab === 'tags'}">标签 · ${tags.length}</button>
        </div>
      </div>
    </div>
    <div data-tax-panel></div>`;

  const categoriesHtml = () => `
    <div class="infobar infobar--info" style="margin-bottom:14px">
      <span class="infobar__icon">${icons.info}</span>
      <div class="infobar__text">
        <strong>${hidden.length ? `已隐藏 ${hidden.length} 个分类` : '全部分类都在前台显示'}</strong>
        <span>隐藏只撤掉导航、分类菜单和首页分类带里的入口；文章照旧、分类页地址能直接打开、RSS 也不动。改完要重新构建。</span>
      </div>
    </div>
    <div class="grid grid--2">
      ${taxonomy.categories
        .map((c, i) => {
          const extra = byName.get(c.name) || { count: 0, words: 0, drafts: 0 };
          const off = isHidden(c.slug);
          return `<article class="card card--hover reveal${off ? ' is-hidden-cat' : ''}" style="--i:${Math.min(i, 6)}" data-cat="${esc(c.slug)}">
          <div class="card__head">
            <div>
              <h2 class="card__title">${esc(c.name)}</h2>
              <span class="card__meta">/${esc(c.slug)}/</span>
            </div>
            <span class="tag tag--brand">${extra.count} 篇</span>
          </div>
          <p style="color:var(--colorNeutralForeground2);margin-bottom:12px">${esc(c.lead)}</p>
          <div class="bar" style="grid-template-columns:minmax(0,1fr) 66px">
            <span class="bar__track"><span class="bar__fill" data-w="${(extra.words / maxWords).toFixed(3)}"></span></span>
            <span class="bar__value">${fmtNum(extra.words)} 字</span>
          </div>
          <div class="row" style="margin-top:14px">
            <a class="btn btn--secondary btn--sm" href="#/posts?category=${encodeURIComponent(c.name)}">查看文章</a>
            ${extra.drafts ? `<span class="tag tag--warning">${extra.drafts} 篇草稿</span>` : ''}
            ${off ? '<span class="tag tag--muted">前台已隐藏</span>' : ''}
            <span class="spacer"></span>
            <button class="iconbtn" data-hide="${esc(c.slug)}" aria-pressed="${off}"
              title="${off ? '恢复显示' : '隐藏'}" aria-label="${off ? `恢复显示「${esc(c.name)}」` : `隐藏「${esc(c.name)}」`}">
              ${off ? icons.eye : icons.eyeOff}
            </button>
            <a class="iconbtn" href="/categories/${esc(c.slug)}/" target="_blank" rel="noreferrer"
              title="打开分类页" aria-label="打开「${esc(c.name)}」分类页">${icons.external}</a>
          </div>
          <p class="field__hint" style="margin-top:10px">
            ${off ? '<b>现在藏在导航、分类菜单和首页分类带之外</b>，文章还在，直接访问地址也打得开。' : esc(c.emptyNote)}
          </p>
        </article>`;
        })
        .join('')}
    </div>
    <p class="field__hint" style="margin-top:16px">藏在 <code>src/data/site.json</code> 的 <code>hiddenCategories</code>。改完要重新构建，前台才生效。</p>`;

  const tagsHtml = () =>
    tags.length
      ? `<div class="grid grid--sidebar">
        <section class="card">
          <div class="card__head">
            <h2 class="card__title">全部标签</h2>
            <span class="card__meta">${tags.length} 个 · ${totalRefs} 次引用 · 按引用次数排</span>
          </div>
          <div class="bars">
            ${tags
              .map(
                (t, i) => `<a class="bar taglist-row reveal" style="--i:${Math.min(i, 12)}" href="#/posts?tag=${encodeURIComponent(t.name)}">
                <span class="bar__name">${esc(t.name)}</span>
                <span class="bar__track"><span class="bar__fill" data-w="${(t.count / tagMax).toFixed(3)}"></span></span>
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
              标签写在文章 frontmatter 的 <code>tags</code> 数组里，编辑器右栏可以直接加减。前台 <code>/tags/</code> 汇总全部标签。
            </p>
          </section>
        </div>
      </div>`
      : `<div class="card"><div class="empty">${icons.tag}<strong>还没有标签</strong><span>在编辑器右侧给文章加标签。</span></div></div>`;

  const panel = $('[data-tax-panel]', root);

  const paint = () => {
    panel.innerHTML = tab === 'categories' ? categoriesHtml() : tagsHtml();
    $$('[data-tax-tab]', root).forEach((btn) =>
      btn.setAttribute('aria-selected', String(btn.dataset.taxTab === tab)),
    );
    history.replaceState(null, '', `#/taxonomy?tab=${tab}`);
    requestAnimationFrame(() =>
      $$('.bar__fill', panel).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`)),
    );

    panel.querySelectorAll('[data-hide]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const slug = btn.dataset.hide;
        btn.disabled = true;
        const next = isHidden(slug) ? hidden.filter((s) => s !== slug) : [...hidden, slug];
        try {
          const res = await api.put('/api/categories/hidden', { hidden: next });
          hidden = res.hiddenCategories || next;
          const off = isHidden(slug);
          toast(off ? '已隐藏，重新构建后前台生效' : '已恢复显示，重新构建后前台生效');
          // 整块重画：顶部说明条、卡片状态和按钮图标都跟着变，不会只改一半
          paint();
        } catch (err) {
          toast(err.message, 'error');
          btn.disabled = false;
        }
      }),
    );
  };

  $$('[data-tax-tab]', root).forEach((btn) =>
    btn.addEventListener('click', () => {
      tab = btn.dataset.taxTab;
      paint();
    }),
  );

  paint();
}


/* ============================== 评论 ============================== */

const COMMENT_STATUS = {
  approved: { label: '已通过', chip: 'chip--ok', tag: 'tag--success' },
  pending: { label: '待审核', chip: 'chip--draft', tag: 'tag--warning' },
  spam: { label: '垃圾', chip: 'chip--off', tag: 'tag--danger' },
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
      <div class="toolbar">
        <div class="search toolbar__search">
          <span class="search__icon">${icons.search}</span>
          <input class="search__input" id="cmt-search" style="width:100%" placeholder="搜昵称、邮箱、内容或文章" value="${esc(q)}" />
        </div>
        <div class="toolbar__filters">
          <select class="select" id="cmt-post" style="width:200px" aria-label="按文章筛选">
            <option value="">全部文章</option>
          </select>
        </div>
        <span class="toolbar__meta" id="cmt-count"></span>
        <button class="btn btn--subtle btn--sm" id="cmt-refresh">${icons.refresh}<span>刷新</span></button>
      </div>
    </div>
    <div class="bulkbar bulkbar--pop" id="cmt-bulk" hidden>
      <label class="cmt-bulk__label"><input type="checkbox" class="cmt-check" id="cmt-all" style="margin:0" /> 全选</label>
      <span class="cmt-bulk__label" id="cmt-bulk-label">未选择</span>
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
    bar.classList.toggle('has-selection', selected.size > 0);
    // 没勾选时整条收起：留着一条全是灰按钮的横条只是噪音
    bar.hidden = selected.size === 0;
    $('#cmt-bulk-label').innerHTML = selected.size ? `已选 <b>${selected.size}</b> 条` : '未选择';
    $$('#cmt-bulk [data-bulk]').forEach((el) => (el.disabled = selected.size === 0));
    $('[data-bulk-clear]').disabled = selected.size === 0;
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

  /* 分页：一屏滚 40 条找不着北，按 20 条翻页并保留当前页 */
  const PAGE_SIZE = 20;
  let page = 1;

  const renderList = () => {
    const host = $('#cmt-list');
    if (!items.length) {
      host.innerHTML = `<div class="table"><div class="empty">${icons.comment}<strong>${
        status === 'pending' ? '没有待审核的评论' : status === 'spam' ? '垃圾箱是空的' : '还没有评论'
      }</strong><span>${status ? '换个筛选看看。' : '等第一条评论，或者去文章页自己发一条试试。'}</span></div></div>`;
      return;
    }
    const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    if (page > pages) page = pages;
    const slice = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const byId = new Map(items.map((c) => [c.id, c]));
    host.innerHTML = `<div class="cmt-list">
      ${slice
        .map((c, i) => {
          const meta = COMMENT_STATUS[c.status] || COMMENT_STATUS.pending;
          const parent = c.parentId ? byId.get(c.parentId) : null;
          const initial = (c.name || '?').trim().slice(0, 1).toUpperCase();
          const device = [c.device?.form, c.device?.browser, c.device?.os].filter(Boolean).join(' · ');
          const likes = Array.isArray(c.likeIps) ? c.likeIps.length : 0;
          const reports = Array.isArray(c.reports) ? c.reports.length : 0;
          return `<article class="cmt-row reveal${selected.has(c.id) ? ' is-selected' : ''}" style="--i:${Math.min(i, 5)}" data-id="${esc(c.id)}">
          <input type="checkbox" class="cmt-check" data-pick="${esc(c.id)}" aria-label="选择这条评论"${selected.has(c.id) ? ' checked' : ''} />
          <span class="cmt-avatar${c.isAdmin ? ' cmt-avatar--admin' : ''}">${esc(initial)}</span>
          <div class="cmt-main">
            <div class="cmt-head">
              <span class="cmt-name">${esc(c.name)}</span>
              ${c.isAdmin && c.name !== '博主' ? '<span class="tag tag--brand">博主</span>' : ''}
              ${c.email ? `<span class="cmt-mail">${esc(c.email)}</span>` : ''}
              <span class="tag ${meta.tag || 'tag--muted'}">${meta.label}</span>
              ${c.spamReason ? `<span class="tag tag--muted">${esc(c.spamReason)}</span>` : ''}
              ${reports ? `<span class="tag tag--danger">被举报 ${reports}</span>` : ''}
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
              <button class="btn btn--subtle btn--sm" data-act="reply">${icons.reply}<span>回复</span></button>
              <div class="menu-wrap">
                <button class="iconbtn iconbtn--sm" data-menu aria-label="更多操作" aria-haspopup="menu" aria-expanded="false">${icons.more}</button>
                <div class="menu" role="menu" hidden>
                  <button class="menu__item" role="menuitem" data-act="edit">${icons.edit}<span>编辑内容</span></button>
                  <button class="menu__item" role="menuitem" data-act="copy">${icons.copy}<span>复制链接</span></button>
                  ${
                    c.status !== 'spam'
                      ? `<button class="menu__item" role="menuitem" data-act="spam">${icons.shield}<span>标记垃圾</span></button>`
                      : ''
                  }
                  <div class="menu__sep"></div>
                  <button class="menu__item menu__item--danger" role="menuitem" data-act="delete">${icons.trash}<span>删除</span></button>
                </div>
              </div>
            </div>
          </div>
        </article>`;
        })
        .join('')}
    </div>
    ${
      pages > 1
        ? `<div class="pager" role="navigation" aria-label="评论分页">
            <button class="btn btn--subtle btn--sm" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>上一页</button>
            <span class="pager__info">第 ${page} / ${pages} 页 · 共 ${items.length} 条</span>
            <button class="btn btn--subtle btn--sm" data-page="${page + 1}" ${page === pages ? 'disabled' : ''}>下一页</button>
          </div>`
        : ''
    }`;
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
      page = 1;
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

  // 行内"更多"菜单：一次只开一个，点别处或按 Esc 收起
  const closeMenus = () => {
    $$('#cmt-list .menu').forEach((m) => (m.hidden = true));
    $$('#cmt-list [data-menu]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  };
  $('#cmt-list').addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-menu]');
    if (trigger) {
      const menu = trigger.parentElement.querySelector('.menu');
      const willOpen = menu.hidden;
      closeMenus();
      if (willOpen) {
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        $('.menu__item', menu)?.focus();
      }
      return;
    }
    const pageBtn = e.target.closest('[data-page]');
    if (pageBtn) {
      page = Number(pageBtn.dataset.page) || 1;
      renderList();
      $('#cmt-list')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });
  root.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-wrap')) closeMenus();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenus();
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
      const picked = items.filter((c) => selected.has(c.id));
      const yes = await dangerDialog({
        title: `删除 ${selected.size} 条评论`,
        body: '<p>评论连同它下面的回复一起删掉。访客页面上的对应楼层会消失，不能恢复。</p>',
        facts: picked.map((c) => `${c.name}：${c.content.slice(0, 40)}${c.content.length > 40 ? '…' : ''}`),
        confirmText: '删除这些评论',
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
    closeMenus();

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
        const yes = await dangerDialog({
          title: `删除 ${item.name} 的评论`,
          body: `<p>这条评论和它下面的回复一起消失，访客刷新后那一层就没了。<br />原文：</p>
            <blockquote class="danger-quote">${esc(item.content.slice(0, 160))}${item.content.length > 160 ? '…' : ''}</blockquote>`,
          facts: [`文章：${item.postTitle || item.postSlug}`, `时间：${fmtDateTime(item.createdAt)}`],
          confirmText: '删除这条评论',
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
  let q = route.params.get('q') || '';
  let kind = route.params.get('kind') || '';
  let sort = route.params.get('sort') || 'new';
  let page = Math.max(1, Number(route.params.get('page') || 1) || 1);
  let showVariants = route.params.get('variants') === '1';

  const media = await loadMedia(true);
  const PER = 28;
  const KIND_LABEL = { image: '图片', audio: '音频', video: '视频', file: '文件' };
  const KIND_ICON = { image: icons.media, audio: icons.wave, video: icons.play, file: icons.file };
  /* 类型计数：图片 / 音频 / 视频 各自多少个，直接写在筛选下拉里，
     否则一排图片铺满前三页，看不出库里其实还有播客和视频。
     派生文件（variants）按当前开关算，不然「图片 · 123」和列表里的 42 对不上。 */
  const kindCount = (k) =>
    media.items.filter((m) => m.kind === k && (showVariants || m.group !== 'variants')).length;

  const kindOptions = () =>
    [
      ['', `全部类型 · ${kindCount('image') + kindCount('audio') + kindCount('video') + kindCount('file')}`],
      ['image', `图片 · ${kindCount('image')}`],
      ['audio', `音频 · ${kindCount('audio')}`],
      ['video', `视频 · ${kindCount('video')}`],
      ['file', `其他文件 · ${kindCount('file')}`],
    ]
      .map(([v, t]) => `<option value="${v}">${t}</option>`)
      .join('');

  root.innerHTML = `
    <div data-media-page>
      <div class="page-head">
        <div>
          <h1 class="page-title">媒体库</h1>
          <p class="page-lead">文件落在 <code>public/media</code>，按类型分目录。共 ${media.usage.count} 个文件，${fmtBytes(media.usage.total)}。</p>
        </div>
        <div class="page-actions">
          <button class="btn btn--secondary" data-upload-btn>${icons.upload}<span>上传文件</span></button>
        </div>
      </div>

      <div class="card card--flat" style="padding:12px;margin-bottom:12px">
        <div class="toolbar">
          <div class="search toolbar__search">
            <span class="search__icon">${icons.search}</span>
            <input class="search__input" id="media-search" style="width:100%" placeholder="按文件名搜索" value="${esc(q)}" />
          </div>
          <div class="toolbar__filters">
            <select class="select" id="media-kind" aria-label="按类型筛选">
              ${kindOptions()}
            </select>
            <select class="select" id="media-sort" aria-label="排序">
              <option value="new">最新上传</option>
              <option value="name">按文件名</option>
              <option value="size">按体积</option>
            </select>
            <label class="switch switch--sm" title="压缩/转 WebP 生成的派生文件，默认不列出来">
              <input type="checkbox" id="media-variants"${showVariants ? ' checked' : ''} />
              <span class="switch__track"><span class="switch__thumb"></span></span>
              <span>含派生文件</span>
            </label>
          </div>
          <span class="toolbar__meta" id="media-count"></span>
        </div>
      </div>

      <div class="bulkbar bulkbar--pop" id="media-bulk" hidden>
        <label class="bulkbar__check">
          <input type="checkbox" class="pick" id="media-all" aria-label="全选当前页" />
          <span>全选本页</span>
        </label>
        <span class="bulkbar__label" id="media-bulk-label">未选择</span>
        <span class="spacer"></span>
        <button class="btn btn--subtle btn--sm" data-media-bulk="optimize" disabled>${icons.wand}<span>压缩 / 转 WebP</span></button>
        <button class="btn btn--subtle btn--sm bulkbar__danger" data-media-bulk="delete" disabled>${icons.trash}<span>删除</span></button>
        <button class="btn btn--subtle btn--sm" data-media-clear disabled>取消选择</button>
      </div>

      <div class="dropzone" data-drop hidden>
        ${icons.upload}
        <p style="margin-top:8px"><strong>松手就上传</strong></p>
      </div>
      <input type="file" multiple hidden data-file-input />
      <input type="file" hidden data-replace-input />
      <div class="media-grid" id="media-grid"></div>
      <div class="pager" id="media-pager" hidden></div>
    </div>`;

  const fileInput = $('[data-file-input]', root);
  const replaceInput = $('[data-replace-input]', root);
  const grid = $('#media-grid', root);
  const pager = $('#media-pager', root);
  const picked = new Set();
  let shown = [];
  let replaceTarget = '';

  const filtered = () => {
    const needle = q.trim().toLowerCase();
    const list = media.items.filter((m) => {
      /* 按 kind 筛，不是按目录名：group 是 images / files，kind 才是 image / file */
      if (kind && m.kind !== kind) return false;
      /* 压缩与转 WebP 生成的派生文件单独放在 variants/，默认不占列表 */
      if (!showVariants && m.group === 'variants') return false;
      if (!needle) return true;
      return m.name.toLowerCase().includes(needle) || m.path.toLowerCase().includes(needle);
    });
    const sorted = [...list];
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
    else if (sort === 'size') sorted.sort((a, b) => b.size - a.size);
    else sorted.sort((a, b) => b.modified - a.modified);
    return sorted;
  };

  const paintBulk = () => {
    const n = picked.size;
    $('#media-bulk-label').innerHTML = n ? `已选 <b>${n}</b> 个` : '未选择';
    $('#media-bulk').hidden = n === 0;
    $('#media-bulk').classList.toggle('has-selection', n > 0);
    $$('#media-bulk [data-media-bulk]').forEach((el) => (el.disabled = n === 0));
    $('[data-media-clear]', root).disabled = n === 0;
    const all = $('#media-all');
    if (all) {
      all.checked = shown.length > 0 && shown.every((m) => picked.has(m.path));
      all.indeterminate = n > 0 && !all.checked;
    }
  };

  /* ---------- 图片压缩 / 转 WebP ---------- */
  const IMAGE_OK = /\.(jpe?g|png|webp|avif)$/i;

  const openOptimize = (targets) => {
    const pickedItems = media.items.filter((m) => targets.includes(m.path));
    const totalBefore = pickedItems.reduce((n, m) => n + m.size, 0);

    const d = openDrawer({
      title: `优化 ${pickedItems.length} 张图`,
      body: `
        <p class="field__hint" style="margin:0">会在原目录旁边生成 <code>名字.webp</code> 和 <code>名字-宽度.webp</code>，原图保留；勾了「覆盖原图」才会原地重编码（格式、文件名不变，正文引用不用改）。</p>
        <div class="kv">
          <div class="kv__row"><span class="kv__k">文件</span><span class="kv__v">${fmtNum(pickedItems.length)} 张 · ${fmtBytes(totalBefore)}</span></div>
          ${pickedItems
            .slice(0, 6)
            .map(
              (m) =>
                `<div class="kv__row"><span class="kv__k kv__k--trunc" title="${esc(m.name)}">${esc(m.name)}</span><span class="kv__v">${fmtBytes(m.size)}</span></div>`,
            )
            .join('')}
          ${pickedItems.length > 6 ? `<div class="kv__row"><span class="kv__k">还有</span><span class="kv__v">${pickedItems.length - 6} 张</span></div>` : ''}
        </div>
        <label class="field">
          <span class="field__label">质量 <b data-opt-q-label>82</b></span>
          <input type="range" min="55" max="95" step="1" value="82" data-opt-quality style="width:100%" />
          <span class="field__hint">60–75 适合截图，80–88 适合照片；低于 55 会出现明显色块。</span>
        </label>
        <div class="field">
          <span class="field__label">额外宽度（另存为 -宽度.webp）</span>
          <div class="opt-widths">
            <label class="opt-width"><input type="checkbox" value="640" checked /><span>640</span></label>
            <label class="opt-width"><input type="checkbox" value="960" checked /><span>960</span></label>
            <label class="opt-width"><input type="checkbox" value="1440" checked /><span>1440</span></label>
          </div>
          <span class="field__hint">只往小了做；比原图还宽的档会跳过。</span>
        </div>
        <label class="switch">
          <input type="checkbox" data-opt-replace />
          <span class="switch__track"><span class="switch__thumb"></span></span>
          <span>覆盖原图（路径不变）</span>
        </label>
        <div data-opt-result></div>`,
      foot: `<button class="btn btn--secondary" data-opt-close>取消</button>
        <button class="btn btn--primary" data-opt-run>${icons.wand}<span>开始处理</span></button>`,
    });

    const qInput = d.el.querySelector('[data-opt-quality]');
    const qLabel = d.el.querySelector('[data-opt-q-label]');
    const resultBox = d.el.querySelector('[data-opt-result]');
    qInput.addEventListener('input', () => (qLabel.textContent = qInput.value));
    d.el.querySelector('[data-opt-close]').addEventListener('click', () => d.close());

    const run = async (e) => {
      const btn = e.currentTarget;
      const widths = [...d.el.querySelectorAll('.opt-width input:checked')].map((i) => Number(i.value));
      const replace = d.el.querySelector('[data-opt-replace]').checked;
      btn.disabled = true;
      btn.querySelector('span').textContent = '处理中…';
      resultBox.innerHTML = `<p class="field__hint">处理中，图多的话要等一会儿…</p>`;
      try {
        const res = await api.post('/api/media/optimize', {
          paths: targets,
          quality: Number(qInput.value),
          widths,
          replace,
        });
        const t = res.totals;
        resultBox.innerHTML = `
          <div class="opt-done">
            <p class="opt-done__head">省下 <b>${fmtBytes(t.saved)}</b>（${t.ratio}%），${t.count} 张处理完${t.failed ? `，${t.failed} 张跳过` : ''}</p>
            <p class="field__hint" style="margin:4px 0 10px">${fmtBytes(t.before)} → ${fmtBytes(t.after)} · 新生成 ${t.created} 个文件</p>
            <div class="opt-list">
              ${(res.items || [])
                .map(
                  (it) => `<div class="opt-row">
                    <span class="opt-row__name">${esc(it.name)}</span>
                    <span class="opt-row__nums">${it.error ? `<span class="chip chip--off">${esc(it.error)}</span>` : `${fmtBytes(it.before)} → ${fmtBytes(it.after || it.before)}`}</span>
                    <span class="opt-row__ratio">${it.error ? '' : `−${it.ratio}%`}</span>
                  </div>`,
                )
                .join('')}
            </div>
            <p class="field__hint" style="margin-top:10px">${replace ? '原图已按同样格式重编码，引用不用动。' : '原图没动，要用新的就把正文里的路径换成上面的 .webp。'}</p>
          </div>`;
        toast(`优化完成，省 ${fmtBytes(t.saved)}`);
        state.cache.media = null;
        d.el.querySelector('[data-opt-run]').style.display = 'none';
        d.el.querySelector('[data-opt-close]').textContent = '关闭并刷新';
        d.el.querySelector('[data-opt-close]').onclick = async () => {
          d.close();
          await viewMedia(route, root);
        };
      } catch (err) {
        toast(err.message, 'error');
        resultBox.innerHTML = `<p class="field__hint" style="color:var(--colorPaletteRedForeground1)">${esc(err.message)}</p>`;
        btn.disabled = false;
        btn.querySelector('span').textContent = '开始处理';
      }
    };
    d.el.querySelector('[data-opt-run]').addEventListener('click', run);
  };

  const bindCard = (card) => {
    const box = $('[data-pick]', card);
    box?.addEventListener('click', (e) => e.stopPropagation());

    card.querySelector('[data-view]')?.addEventListener('click', () => {
      const path = card.dataset.path;
      const item = media.items.find((m) => m.path === path);
      if (item) openPreview(item);
    });

    card.querySelector('[data-copy]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(card.dataset.path);
        toast(`已复制 ${card.dataset.path}`);
      } catch {
        toast('复制失败，浏览器不允许', 'error');
      }
    });

    card.querySelector('[data-replace]')?.addEventListener('click', () => {
      replaceTarget = card.dataset.path;
      replaceInput.value = '';
      replaceInput.click();
    });

    card.querySelector('[data-del]')?.addEventListener('click', async () => {
      const path = card.dataset.path;
      const ok = await dangerDialog({
        title: '删除这个文件',
        body: `<p><code>${esc(path)}</code> 会从磁盘删掉，文章里引用它的话会变成裂图。</p>`,
        confirmText: '删除文件',
      });
      if (!ok) return;
      try {
        await api.del('/api/media', { path });
        toast('已删除');
        await viewMedia(route, root);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  };

  const previewBody = (item) =>
    item.kind === 'image'
      ? `<div class="preview preview--image"><img src="${esc(item.path)}" alt="${esc(item.name)}" /></div>`
      : item.kind === 'video'
        ? `<div class="preview"><video src="${esc(item.path)}" controls preload="metadata"></video></div>`
        : item.kind === 'audio'
          ? `<div class="preview preview--audio">
               <div class="audio-card">
                 <span class="audio-card__icon">${icons.wave}</span>
                 <div class="audio-card__text">
                   <strong>${esc(item.name)}</strong>
                   <span>${fmtBytes(item.size)} · 音频</span>
                 </div>
               </div>
               <div class="audio-player">
                 <button type="button" class="audio-player__btn" data-audio-toggle aria-label="播放">${icons.playFill}</button>
                 <input type="range" class="audio-player__seek" data-audio-seek min="0" max="1000" value="0" step="1" aria-label="播放进度" />
                 <span class="audio-player__time"><b data-audio-cur>0:00</b><span aria-hidden="true">/</span><span data-audio-dur>--:--</span></span>
               </div>
               <audio data-audio src="${esc(item.path)}" preload="metadata"></audio>
             </div>`
          : `<div class="preview preview--file">${icons.file}<span>这个类型不能内嵌预览，用下面的按钮在新标签里打开。</span></div>`;

  const previewMeta = (item) => {
    /* group 是目录名（images / audio …），kind 才是类型（image / audio …）。
       以前这里读 group，抽屉里"类型"就显示成 images。 */
    const kindLabel = KIND_LABEL[item.kind] || '文件';
    return `<div class="kv" style="margin-top:14px">
      <div class="kv__row kv--path"><span class="kv__k">路径</span><span class="kv__v"><code>${esc(item.path)}</code></span></div>
      <div class="kv__row"><span class="kv__k">类型</span><span class="kv__v">${esc(kindLabel)}</span></div>
      <div class="kv__row"><span class="kv__k">体积</span><span class="kv__v">${fmtBytes(item.size)}</span></div>
      <div class="kv__row"><span class="kv__k">修改</span><span class="kv__v">${esc(fmtDateTime(new Date(item.modified).toISOString()))}</span></div>
    </div>`;
  };

  const openPreview = (startItem) => {
    // 按当前筛选与排序走一遍：上一张 / 下一张跟你在列表里看到的顺序一致
    const order = filtered();
    let idx = Math.max(0, order.findIndex((m) => m.path === startItem.path));
    let item = order[idx] || startItem;

    const drawer = openDrawer({ title: item.name, body: '<div class="skeleton" style="height:180px"></div>' });

    const paint = () => {
      drawer.el.querySelector('.drawer__title').textContent = item.name;
      const many = order.length > 1;
      /* 图片 / 视频把箭头浮在画面上；音频和文件没有画面，浮标会压住播放条，改放到底栏 */
      const overlayNav = many && (item.kind === 'image' || item.kind === 'video');
      drawer.el.querySelector('.drawer__body').innerHTML = `
        <div class="preview-holder">
          ${previewBody(item)}
          ${
            overlayNav
              ? `<div class="drawer__nav">
                  <button class="iconbtn" data-nav="-1" aria-label="上一张">${icons.arrowLeft}</button>
                  <button class="iconbtn" data-nav="1" aria-label="下一张">${icons.arrowRight}</button>
                </div>`
              : ''
          }
        </div>
        ${previewMeta(item)}`;
      const foot = drawer.el.querySelector('.drawer__foot') || document.createElement('div');
      foot.className = 'drawer__foot';
      foot.innerHTML = `
        ${
          many && !overlayNav
            ? `<button class="iconbtn" data-nav="-1" aria-label="上一个">${icons.arrowLeft}</button>
               <button class="iconbtn" data-nav="1" aria-label="下一个">${icons.arrowRight}</button>`
            : ''
        }
        <span class="drawer__foot-meta">${many ? `${idx + 1} / ${order.length}` : ''}</span>
        <button class="btn btn--subtle" data-p-open>${icons.external}<span>新标签打开</span></button>
        ${item.kind === 'image' && IMAGE_OK.test(item.name) ? `<button class="btn btn--subtle" data-p-opt>${icons.wand}<span>压缩 / 转 WebP</span></button>` : ''}
        <button class="btn btn--secondary" data-p-copy>${icons.copy}<span>复制路径</span></button>
        <button class="btn btn--primary" data-p-replace>${icons.upload}<span>替换文件</span></button>`;
      if (!foot.parentElement) drawer.el.appendChild(foot);

      /* 音频用自绘播放器：原生 <audio controls> 的胶囊宽度由浏览器决定，
         会在加载和打开抽屉时变长变短，和 Fluent 的控件也对不上 */
      const raw = drawer.el.querySelector('[data-audio]');
      if (raw) {
        const btn = drawer.el.querySelector('[data-audio-toggle]');
        const seek = drawer.el.querySelector('[data-audio-seek]');
        const cur = drawer.el.querySelector('[data-audio-cur]');
        const dur = drawer.el.querySelector('[data-audio-dur]');
        const mmss = (s) => {
          if (!Number.isFinite(s) || s < 0) return '0:00';
          const m = Math.floor(s / 60);
          const sec = Math.floor(s % 60);
          return `${m}:${String(sec).padStart(2, '0')}`;
        };
        const paintSeek = () => {
          const p = raw.duration ? raw.currentTime / raw.duration : 0;
          const pct = Math.max(0, Math.min(100, p * 100));
          seek.value = String(Math.round(pct * 10));
          seek.style.setProperty('--p', `${pct.toFixed(2)}%`);
          cur.textContent = mmss(raw.currentTime);
        };
        const paintDur = () => {
          dur.textContent = mmss(raw.duration);
          paintSeek();
        };
        if (raw.readyState >= 1) paintDur();
        else raw.addEventListener('loadedmetadata', paintDur, { once: true });
        raw.addEventListener('timeupdate', paintSeek);
        raw.addEventListener('play', () => {
          btn.innerHTML = icons.pauseFill;
          btn.setAttribute('aria-label', '暂停');
        });
        raw.addEventListener('pause', () => {
          btn.innerHTML = icons.playFill;
          btn.setAttribute('aria-label', '播放');
        });
        raw.addEventListener('ended', () => {
          raw.currentTime = 0;
          paintSeek();
        });
        btn.addEventListener('click', () => {
          if (raw.paused) raw.play().catch(() => {});
          else raw.pause();
        });
        seek.addEventListener('input', () => {
          const v = Number(seek.value) / 1000;
          if (Number.isFinite(raw.duration)) raw.currentTime = v * raw.duration;
          seek.style.setProperty('--p', `${(v * 100).toFixed(2)}%`);
          cur.textContent = mmss(v * (Number.isFinite(raw.duration) ? raw.duration : 0));
        });
        paintSeek();
      }
    };

    const step = (delta) => {
      if (order.length < 2) return;
      idx = (idx + delta + order.length) % order.length;
      item = order[idx];
      paint();
    };

    drawer.el.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        step(Number(nav.dataset.nav));
        return;
      }
      if (e.target.closest('[data-p-open]')) window.open(item.path, '_blank');
      else if (e.target.closest('[data-p-opt]')) {
        drawer.close();
        openOptimize([item.path]);
      } else if (e.target.closest('[data-p-copy]')) {
        navigator.clipboard
          .writeText(item.path)
          .then(() => toast('路径已复制'))
          .catch(() => toast('复制失败', 'error'));
      } else if (e.target.closest('[data-p-replace]')) {
        replaceTarget = item.path;
        replaceInput.value = '';
        drawer.close();
        replaceInput.click();
      }
    });

    drawer.el.addEventListener('keydown', (e) => {
      // 图片浏览时左右键翻页，键盘也能用
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      if (e.target.closest('input, textarea, select, audio, video')) return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    });

    paint();
  };

  const render = () => {
    const list = filtered();
    const totalPages = Math.max(1, Math.ceil(list.length / PER));
    if (page > totalPages) page = totalPages;
    shown = list.slice((page - 1) * PER, page * PER);

    $('#media-count').textContent = `${list.length} 个${q || kind ? '（已筛选）' : ''}`;

    if (!media.items.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1"><div class="empty">${icons.media}<strong>媒体库是空的</strong><span>把图片、音频、视频拖进来。</span></div></div>`;
      pager.hidden = true;
      paintBulk();
      return;
    }
    if (!list.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1"><div class="empty">${icons.search}<strong>没有匹配的文件</strong><span>换个关键词，或者把类型筛选清掉。</span></div></div>`;
      pager.hidden = true;
      paintBulk();
      return;
    }

    grid.innerHTML = shown
      .map((m, i) => {
        const label = KIND_LABEL[m.kind] || m.group;
        /* 图片直接缩略；视频用 <video preload="metadata"> 取第一帧当封面，比一个灰底播放符更能认出来 */
        const thumb =
          m.kind === 'image'
            ? `<img src="${esc(m.path)}" alt="" loading="lazy" />`
            : m.kind === 'video'
              ? `<video class="media__video" src="${esc(m.path)}" preload="metadata" muted playsinline></video>
                 <span class="media__play" aria-hidden="true">${icons.play}</span>`
              : `<span class="media__glyph">${KIND_ICON[m.kind] || icons.file}</span>`;
        return `<article class="media media--pick reveal${picked.has(m.path) ? ' is-selected' : ''}" style="--i:${Math.min(i, 10)}" data-path="${esc(m.path)}">
          <label class="media__check" title="选择">
            <input type="checkbox" class="pick" data-pick="${esc(m.path)}" aria-label="选择 ${esc(m.name)}"${picked.has(m.path) ? ' checked' : ''} />
          </label>
          <button type="button" class="media__thumb" data-view title="预览">
            ${thumb}
            <span class="media__kind">${esc(label)}</span>
          </button>
          <div class="media__body">
            <p class="media__name" title="${esc(m.name)}">${esc(m.name)}</p>
            <p class="media__meta"><span>${fmtBytes(m.size)}</span><span>${timeAgo(m.modified)}</span></p>
          </div>
          <div class="media__actions">
            <button class="iconbtn" data-replace title="替换文件">${icons.upload}</button>
            <button class="iconbtn" data-copy title="复制路径">${icons.copy}</button>
            <button class="iconbtn" data-del title="删除">${icons.trash}</button>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('.media').forEach(bindCard);
    grid.querySelectorAll('[data-pick]').forEach((box) =>
      box.addEventListener('change', () => {
        const path = box.dataset.pick;
        if (box.checked) picked.add(path);
        else picked.delete(path);
        box.closest('.media')?.classList.toggle('is-selected', box.checked);
        paintBulk();
      }),
    );

    pager.hidden = totalPages <= 1;
    if (totalPages > 1) {
      pager.innerHTML = `
        <button class="btn btn--subtle btn--sm" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>上一页</button>
        <span class="pager__info">第 ${page} / ${totalPages} 页 · 每页 ${PER} 个</span>
        <button class="btn btn--subtle btn--sm" data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''}>下一页</button>`;
      pager.querySelectorAll('[data-page]').forEach((btn) =>
        btn.addEventListener('click', () => {
          page = Number(btn.dataset.page);
          render();
          root.querySelector('[data-media-page]')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }),
      );
    }

    paintBulk();
  };

  const sync = () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (kind) params.set('kind', kind);
    if (sort !== 'new') params.set('sort', sort);
    if (showVariants) params.set('variants', '1');
    if (page > 1) params.set('page', String(page));
    history.replaceState(null, '', `#/media${params.toString() ? `?${params}` : ''}`);
  };

  $('#media-search').addEventListener(
    'input',
    debounce((e) => {
      q = e.target.value.trim();
      page = 1;
      sync();
      render();
    }, 240),
  );
  $('#media-kind').value = kind;
  $('#media-sort').value = sort;
  $('#media-kind').addEventListener('change', (e) => {
    kind = e.target.value;
    page = 1;
    sync();
    render();
  });
  $('#media-sort').addEventListener('change', (e) => {
    sort = e.target.value;
    page = 1;
    sync();
    render();
  });

  $('#media-variants').addEventListener('change', (e) => {
    showVariants = e.target.checked;
    page = 1;
    const sel = $('#media-kind');
    const keep = sel.value;
    sel.innerHTML = kindOptions();
    sel.value = keep;
    sync();
    render();
  });

  $('#media-all').addEventListener('change', (e) => {
    const on = e.target.checked;
    if (on) shown.forEach((m) => picked.add(m.path));
    else shown.forEach((m) => picked.delete(m.path));
    grid.querySelectorAll('[data-pick]').forEach((box) => {
      box.checked = on;
      box.closest('.media')?.classList.toggle('is-selected', on);
    });
    paintBulk();
  });

  $('[data-media-clear]', root).addEventListener('click', () => {
    picked.clear();
    grid.querySelectorAll('[data-pick]').forEach((box) => {
      box.checked = false;
      box.closest('.media')?.classList.remove('is-selected');
    });
    paintBulk();
  });

  $('#media-bulk').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-media-bulk]');
    if (!btn || !picked.size) return;
    const paths = [...picked];
    if (btn.dataset.mediaBulk === 'optimize') {
      openOptimize(paths);
      return;
    }
    const bytes = media.items.filter((m) => picked.has(m.path)).reduce((n, m) => n + m.size, 0);
    const yes = await dangerDialog({
      title: `删除 ${paths.length} 个文件`,
      body: `<p>这些文件会从磁盘直接删掉，共 ${fmtBytes(bytes)}。文章里还在引用的地方会变成裂图。</p>`,
      confirmText: '删除文件',
      facts: paths.slice(0, 5),
    });
    if (!yes) return;
    btn.disabled = true;
    try {
      const res = await api.del('/api/media', { paths });
      toast(`已删除 ${res.deleted.length} 个${res.failed.length ? `，${res.failed.length} 个失败` : ''}`);
      if (res.failed.length) console.warn('删除失败', res.failed);
      picked.clear();
      await viewMedia(route, root);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });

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

  /* 替换：同名同路径覆盖，文章引用不用改 */
  replaceInput.addEventListener('change', async () => {
    const file = replaceInput.files?.[0];
    if (!file || !replaceTarget) return;
    const target = replaceTarget;
    replaceTarget = '';
    const before = media.items.find((m) => m.path === target);
    if (before && before.kind !== 'file' && !file.name.toLowerCase().endsWith(target.slice(target.lastIndexOf('.')).toLowerCase())) {
      // 允许换格式，但提醒一句，避免把 mp4 塞进 png 的路径里
      const ok = await confirmDialog({
        title: '扩展名不一样',
        body: `<p>路径仍是 <code>${esc(target)}</code>，但新文件是 <code>${esc(file.name.split('.').pop())}</code>。浏览器会按扩展名解析，可能导致打不开。</p>`,
        confirmText: '照样替换',
        danger: true,
      });
      if (!ok) return;
    }
    const fd = new FormData();
    fd.append('file', file, file.name);
    toast('正在替换…');
    try {
      const res = await request(`/api/media/replace?path=${encodeURIComponent(target)}`, {
        method: 'POST',
        body: fd,
        raw: true,
      });
      state.cache.media = null;
      toast(`已替换 ${res.path}`);
      await viewMedia(route, root);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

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

  render();
}

/* ============================== 内容体检 ============================== */

const HEALTH_LABEL = {
  'dead-link': '死链',
  'dead-cover': '封面丢失',
  'image-alt': '缺替代文本',
  'desc-long': '摘要过长',
  'desc-empty': '缺摘要',
  'title-dup': '标题重复',
  orphan: '孤岛文章',
  'future-published': '未来日期',
  'scheduled-published': '定时标记无效',
  'broken-frontmatter': '结构损坏',
};

const HEALTH_LEVEL = { error: '错误', warn: '提醒', info: '建议' };

/* 分数配色与评语只有一处定义：仪表盘卡片和体检页读同一套，
   否则同一天两处说法不一样，看的人会先怀疑数据。 */
const healthScoreColor = (score) =>
  score >= 90
    ? 'var(--colorPaletteGreenForeground1)'
    : score >= 70
      ? 'var(--colorBrandForeground1)'
      : 'var(--colorPaletteRedForeground1)';

const healthVerdict = (counts) =>
  counts.error > 0
    ? `${counts.error} 处错误会让读者点进 404，先清掉。`
    : counts.warn > 0
      ? `没有会 404 的错，${counts.warn} 处提醒是读者能忍但该补的。`
      : counts.info > 0
        ? `${counts.info} 条建议：孤岛文章、内链这类，越写越多自然会有。`
        : '这一轮很干净，可以放心发。';

const healthRing = (score) => {
  const r = 34;
  const c = 2 * Math.PI * r;
  const on = (Math.max(0, Math.min(100, score)) / 100) * c;
  return `<svg class="health-ring" viewBox="0 0 84 84" aria-hidden="true">
    <circle class="health-ring__track" cx="42" cy="42" r="${r}" />
    <circle class="health-ring__value" cx="42" cy="42" r="${r}"
      stroke="${healthScoreColor(score)}" stroke-dasharray="${on.toFixed(1)} ${c.toFixed(1)}" />
  </svg>`;
};

async function viewHealth(route, root) {
  setCrumbs(['后台', '内容体检']);
  let level = route.params.get('level') || '';
  let code = route.params.get('code') || '';

  const skeleton = `
    <div class="page-head">
      <div>
        <h1 class="page-title">内容体检</h1>
        <p class="page-lead">扫全站：死链、封面丢失、图片缺替代文本、摘要过长、标题重复、孤岛文章、未来日期。只查能判定的事实，不打文笔分。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--secondary" data-rescan>${icons.refresh}<span>重新扫描</span></button>
      </div>
    </div>
    <div class="card"><div class="empty">${icons.health}<strong>正在扫…</strong><span>几秒钟，看文件多少。</span></div></div>`;
  root.innerHTML = skeleton;

  let report = null;

  const paint = () => {
    const h = report;
    const list = h.issues.filter(
      (it) => (!level || it.level === level) && (!code || it.code === code),
    );
    const head = report.counts;
    const verdict = healthVerdict(head);

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">内容体检</h1>
          <p class="page-lead">扫全站：死链、封面丢失、图片缺替代文本、摘要过长、标题重复、孤岛文章、未来日期。只查能判定的事实，不打文笔分。</p>
        </div>
        <div class="page-actions">
          <button class="btn btn--secondary" data-rescan>${icons.refresh}<span>重新扫描</span></button>
        </div>
      </div>

      <div class="health-top">
        <section class="card health-score">
          <div class="health-score__ring">
            ${healthRing(h.score)}
            <div class="health-score__num" style="color:${healthScoreColor(h.score)}">${h.score}</div>
          </div>
          <div class="health-score__side">
            <p class="health-score__verdict">${esc(verdict)}</p>
            <p class="health-score__meta">${fmtNum(h.totals.posts)} 篇（含 ${fmtNum(h.totals.drafts)} 篇草稿） · ${timeAgo(new Date(h.scannedAt).getTime())}扫的</p>
          </div>
        </section>

        <section class="card">
          <div class="card__head"><h2 class="card__title">按严重度</h2><span class="card__meta">点一下只看这一类</span></div>
          <div class="health-levels">
            ${['error', 'warn', 'info']
              .map(
                (lv) => `<button type="button" class="health-level health-level--${lv}${level === lv ? ' is-active' : ''}" data-level="${lv}">
                  <span class="health-level__n">${fmtNum(head[lv])}</span>
                  <span class="health-level__t">${HEALTH_LEVEL[lv]}</span>
                </button>`,
              )
              .join('')}
          </div>
          <div class="health-codes">
            ${(h.codes || [])
              .map(
                (c) => `<button type="button" class="health-code${code === c.code ? ' is-active' : ''}" data-code="${esc(c.code)}" aria-pressed="${code === c.code}">
                  ${esc(HEALTH_LABEL[c.code] || c.code)}<span class="health-code__n">${c.count}</span>
                </button>`,
              )
              .join('') || '<span class="muted">没有发现问题</span>'}
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card__head">
          <h2 class="card__title">问题清单</h2>
          <span class="card__meta">${fmtNum(list.length)} 条${level || code ? '（已筛选）' : ''}${
            level || code
              ? ` · <button class="linkish" data-clear>清掉筛选</button>`
              : ''
          }</span>
        </div>
        ${
          list.length
            ? `<div class="health-list">${list
                .map((it) => {
                  const targets = (it.targets || [])
                    .map((t) => `<code class="health-target">${esc(t)}</code>`)
                    .join('');
                  return `<article class="health-row health-row--${it.level}">
                    <span class="health-row__dot" aria-hidden="true"></span>
                    <div class="health-row__body">
                      <p class="health-row__title">
                        ${it.slug ? `<a href="#/editor/${encodeURIComponent(it.slug)}">${esc(it.title || it.slug)}</a>` : esc(it.title)}
                        <span class="health-tag">${esc(HEALTH_LABEL[it.code] || it.code)}</span>
                        ${it.draft ? '<span class="chip chip--draft">草稿</span>' : ''}
                      </p>
                      <p class="health-row__detail">${esc(it.detail)}</p>
                      ${targets ? `<p class="health-row__targets">${targets}</p>` : ''}
                    </div>
                    ${
                      it.slug
                        ? `<a class="btn btn--subtle btn--sm" href="#/editor/${encodeURIComponent(it.slug)}">${icons.edit}<span>去改</span></a>`
                        : ''
                    }
                  </article>`;
                })
                .join('')}</div>`
            : `<div class="empty">${icons.check}<strong>这一类是空的</strong><span>${
                level || code ? '换个筛选条件，或者把筛选清掉。' : '没有发现能判定为问题的地方。'
              }</span></div>`
        }
      </section>`;

    $$('[data-level]', root).forEach((btn) =>
      btn.addEventListener('click', () => {
        level = level === btn.dataset.level ? '' : btn.dataset.level;
        sync();
        paint();
      }),
    );
    $$('[data-code]', root).forEach((btn) =>
      btn.addEventListener('click', () => {
        code = code === btn.dataset.code ? '' : btn.dataset.code;
        sync();
        paint();
      }),
    );
    $('[data-clear]', root)?.addEventListener('click', () => {
      level = '';
      code = '';
      sync();
      paint();
    });
    $('[data-rescan]', root).addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const res = await api.get('/api/health?refresh=1');
        report = res.health;
        paint();
        toast('已重新扫描');
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });
  };

  const sync = () => {
    const params = new URLSearchParams();
    if (level) params.set('level', level);
    if (code) params.set('code', code);
    history.replaceState(null, '', `#/health${params.toString() ? `?${params}` : ''}`);
  };

  try {
    const res = await api.get('/api/health?refresh=1');
    report = res.health;
    paint();
  } catch (err) {
    root.innerHTML = `<div class="empty">${icons.warning}<strong>${esc(err.message)}</strong><span>内容体检要读文章目录，检查一下后台是不是在项目根目录跑的。</span></div>`;
  }
}

/* ============================== 构建与发布 ============================== */

/** git status 的两位码 → 人话 */
const GIT_CODE = {
  M: '修改',
  A: '新增',
  D: '删除',
  R: '改名',
  C: '复制',
  UU: '冲突',
  '??': '未跟踪',
  ' M': '修改',
  AM: '新增',
};

/** 构建日志按内容分色：命令、错误、成功关键字、其余为说明行 */
const runLogKind = (line) => {
  if (/^(error|ERROR|ERR!|fatal|✗|×)/.test(line) || /\berror\b/i.test(line)) return 'err';
  if (/^(>|\$|npm run|astro )/.test(line)) return 'cmd';
  if (/(✓|complete|Complete|built in|Found \d+|Done in)/.test(line)) return 'ok';
  return 'meta';
};

const runLogHtml = (log) =>
  (log || [])
    .slice(-160)
    .map((line) => `<div class="runlog__line runlog__line--${runLogKind(line)}">${esc(line)}</div>`)
    .join('');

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
              <span class="tag ${build.status === 'ok' ? 'tag--success' : build.status === 'fail' ? 'tag--danger' : 'tag--muted'}">
                ${build.status === 'running' ? '<i class="dot-pulse"></i>' : ''}${statusText}
                ${build.value ?? ''}
                ${when ? ` · ${new Date(when).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}
              </span>
            </div>
            <p class="card__meta" style="margin-bottom:12px">
              ${build.pages ? `产出 ${build.pages} 个 HTML 页面` : '产物写入 dist/，Pagefind 索引一并生成'}
              ${build.error ? ` · <span style="color:var(--colorStatusDangerForeground1)">上次失败</span>` : ''}
            </p>
            <div class="progress${build.status === 'running' ? ' progress--indeterminate' : ''}" role="progressbar"
              aria-valuemin="0" aria-valuemax="100" ${build.status === 'running' ? 'aria-valuetext="构建中"' : `aria-valuenow="${build.status === 'ok' ? 100 : 0}"`}>
              <span class="progress__bar" style="width:${build.status === 'ok' ? '100%' : build.status === 'running' ? '36%' : '0'}"></span>
            </div>

            <div class="runlog" id="build-runlog">
              <div class="runlog__head">
                <span>构建日志</span>
                <span class="runlog__count" data-log-count>${(build.log || []).length} 行</span>
                <span class="spacer"></span>
                ${
                  build.status === 'running'
                    ? `<button class="runlog__act" data-build-cancel>${icons.stop}<span>取消构建</span></button>`
                    : `<button class="runlog__act" data-copy-log>${icons.copy}<span>复制日志</span></button>`
                }
                <button class="runlog__act" data-log-toggle aria-expanded="true">${icons.caretDown}<span>收起</span></button>
              </div>
              <div class="runlog__body" id="build-log">${runLogHtml(build.log)}</div>
            </div>
          </section>

          <section class="card">
            <div class="card__head">
              <h2 class="card__title">提交</h2>
              <span class="card__meta">${git.clean ? '工作区干净' : `${git.files.length} 个文件有改动`}</span>
            </div>
            ${
              git.clean
                ? '<p class="card__meta">没有待提交的改动。</p>'
                : `<div class="dlist">${git.files
                    .slice(0, 60)
                    .map(
                      (f) => `<div class="diff" data-file="${esc(f.path)}">
                      <span class="diff__path">
                        <span class="tag ${f.code === 'D' ? 'tag--danger' : f.code === '??' ? 'tag--success' : 'tag--warning'}">${
                          GIT_CODE[f.code] || f.code
                        }</span>
                        <span class="diff__name">${esc(f.path)}</span>
                      </span>
                      <button class="iconbtn iconbtn--sm" data-diff="${esc(f.path)}" title="看改动" aria-label="看 ${esc(f.path)} 的改动">${icons.eye}</button>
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
            ${
              git.ahead === 0
                ? `<div class="infobar infobar--info" style="margin-top:12px">
                    <span class="infobar__icon">${icons.info}</span>
                    <div class="infobar__text">
                      <strong>现在推不了：本地没有领先远程的提交</strong>
                      <span>先在下面把改动提交成 commit，领先数变成 1 以上，推送按钮才会亮。</span>
                    </div>
                  </div>`
                : ''
            }
            <div class="row" style="margin-top:14px">
              <button class="btn btn--secondary" data-push ${git.ahead === 0 ? 'disabled' : ''} style="flex:1">${icons.git}<span>推送到远程${git.ahead ? `（${git.ahead} 个提交）` : ''}</span></button>
            </div>
            <p class="field__hint" style="margin-top:8px">推送前会再确认一次。</p>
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

    /* 构建日志：取消 / 复制 / 收起 */
    $('[data-build-cancel]', root)?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const res = await api.post('/api/build/cancel', {});
        build = res.build;
        toast(res.cancelled ? '已取消构建' : '构建已经结束了');
        paint();
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });

    $('[data-copy-log]', root)?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText((build.log || []).join('\n'));
        toast('日志已复制');
      } catch {
        toast('复制失败', 'error');
      }
    });

    $('[data-log-toggle]', root)?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const box = $('#build-runlog', root);
      const collapsed = box.classList.toggle('is-collapsed');
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.querySelector('span').textContent = collapsed ? '展开' : '收起';
      btn.querySelector('svg').style.transform = collapsed ? 'rotate(-90deg)' : '';
    });

    /* 单文件改动预览 */
    $$('[data-diff]', root).forEach((btn) =>
      btn.addEventListener('click', async () => {
        const file = btn.dataset.diff;
        const d = openDrawer({
          title: file,
          body: '<div class="skeleton" style="height:160px"></div>',
          wide: true,
        });
        try {
          const res = await api.get(`/api/git/diff?path=${encodeURIComponent(file)}`);
          d.el.querySelector('.drawer__body').innerHTML = `<div class="diff__body">${(res.diff || '没有可显示的改动')
            .split(/\r?\n/)
            .map((line) => {
              const cls = /^\+/.test(line)
                ? 'diff__add'
                : /^-/.test(line)
                  ? 'diff__del'
                  : /^@@/.test(line)
                    ? 'diff__hunk'
                    : '';
              return `<div class="diff__line ${cls}"><span class="diff__no"></span><span class="diff__sign"></span><span class="diff__code">${esc(line)}</span></div>`;
            })
            .join('')}</div>${res.truncated ? '<p class="field__hint">只显示前 300 行。</p>' : ''}`;
        } catch (err) {
          d.el.querySelector('.drawer__body').innerHTML = `<div class="empty">${icons.warning}<strong>${esc(err.message)}</strong></div>`;
        }
      }),
    );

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
          logEl.innerHTML = runLogHtml(build.log);
          logEl.scrollTop = logEl.scrollHeight;
        }
        const count = $('[data-log-count]', root);
        if (count) count.textContent = `${(build.log || []).length} 行`;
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

/* ============================== 公告 ============================== */

const ANNOUNCE_STATE = {
  live: { text: '置顶中', chip: 'chip--ok', tag: 'tag--success' },
  scheduled: { text: '待开始', chip: 'chip--draft', tag: 'tag--warning' },
  ended: { text: '已结束', chip: 'chip--off', tag: 'tag--muted' },
  off: { text: '不置顶', chip: 'chip--off', tag: 'tag--muted' },
};

/** `2026-12-24T09:00` → `12/24 09:00`，列表里省点地方 */
const shortStamp = (value) => {
  if (!value) return '';
  const [, month, day, time] = value.split(/[-T:]/);
  return `${Number(month)}/${Number(day)} ${time || '--'}:${value.slice(14, 16) || '00'}`;
};

function announceWindow(item) {
  if (!item.startAt && !item.endAt) return '不限时间';
  if (item.startAt && item.endAt) return `${shortStamp(item.startAt)} → ${shortStamp(item.endAt)}`;
  if (item.startAt) return `${shortStamp(item.startAt)} 起`;
  return `${shortStamp(item.endAt)} 截止`;
}

function announceRowHtml(item) {
  const state = ANNOUNCE_STATE[item.state] || ANNOUNCE_STATE.off;
  const excerpt = (item.body || '').replace(/\s+/g, ' ').slice(0, 90);
  return `<li class="an-row" data-id="${esc(item.id)}" data-state="${item.state}">
    <span class="an-row__mark${item.state === 'live' ? ' is-live' : ''}" aria-hidden="true">${icons.bell}</span>
    <span class="an-row__body">
      <span class="an-row__head">
        <span class="an-row__title">${esc(item.title)}</span>
        <span class="tag ${state.tag}">${state.text}</span>
        ${item.image ? `<span class="tag tag--muted">${icons.media}配图</span>` : ''}
        ${item.url ? `<span class="tag tag--muted">${icons.external}链接</span>` : ''}
      </span>
      ${excerpt ? `<span class="an-row__text">${esc(excerpt)}</span>` : ''}
      <span class="an-row__meta">
        <span>${icons.clock}${esc(announceWindow(item))}</span>
        <span>建于 ${esc(fmtDate(item.createdAt?.slice(0, 10)))}</span>
      </span>
    </span>
    <span class="an-row__actions">
      <button class="btn btn--subtle btn--sm" data-edit="${esc(item.id)}">${icons.edit}<span>编辑</span></button>
      <button class="iconbtn" data-del="${esc(item.id)}" aria-label="删除公告" title="删除">${icons.trash}</button>
    </span>
  </li>`;
}

/**
 * 公告页：上面是列表（置顶中的排最前），点「新建」或「编辑」开抽屉。
 * 保存即重写 /brand/announcements.json，前台刷新就换，不用构建。
 */
async function viewAnnouncements(_route, root) {
  setCrumbs(['后台', '公告']);
  const data = await api.get('/api/announcements');
  let items = data.items || [];

  const counts = () => {
    const by = { live: 0, scheduled: 0, ended: 0, off: 0 };
    items.forEach((item) => {
      by[item.state] = (by[item.state] || 0) + 1;
    });
    return by;
  };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">公告</h1>
        <p class="page-lead">写到首页顶部的公告条。可以带图和外链，也可以定一个时间段 —— 到点自动下线，不用回来手动撤。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--secondary" id="an-site">${icons.external}<span>看前台</span></button>
        <button class="btn btn--primary" id="an-new">${icons.plus}<span>新建公告</span></button>
      </div>
    </div>

    <section class="card an-summary">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="tag tag--success">置顶中 <b data-stat="live">${counts().live}</b></span>
        <span class="tag tag--warning">待开始 <b data-stat="scheduled">${counts().scheduled}</b></span>
        <span class="tag tag--muted">已结束 <b data-stat="ended">${counts().ended}</b></span>
        <span class="tag tag--muted">不置顶 <b data-stat="off">${counts().off}</b></span>
      </div>
      <p class="an-summary__note">
        当前首页展示 <b data-live-sentence>${counts().live}</b> 条公告；结束的自动从首页撤下，留在
        <a href="${siteHref('archive/')}" target="_blank" rel="noreferrer">归档页</a>的「公告」一节里。
      </p>
    </section>

    <section class="card an-list-card">
      <div class="card__head">
        <h2 class="card__title">全部公告</h2>
        <span class="card__meta">共 <b data-count>${items.length}</b> 条 · 写在 <code>${esc(data.store)}</code></span>
      </div>
      <ul class="an-list" id="an-list"></ul>
      <div class="empty" id="an-empty" ${items.length ? 'hidden' : ''}>
        ${icons.bell}<strong>还没有公告</strong><span>写一条，保存后立刻出现在首页。</span>
      </div>
    </section>`;

  const list = $('#an-list', root);

  const paint = () => {
    list.innerHTML = items.map(announceRowHtml).join('');
    $('#an-empty', root).hidden = items.length > 0;
    $('[data-count]', root).textContent = items.length;
    const by = counts();
    $$('[data-stat]', root).forEach((el) => {
      el.textContent = by[el.dataset.stat] || 0;
    });
    $$('[data-live-sentence]', root).forEach((el) => {
      el.textContent = by.live || 0;
    });
  };
  paint();

  /** 抽屉：新建和编辑共用一套表单 */
  const openEditor = (item = null) => {
    const draft = {
      title: '',
      body: '',
      image: '',
      url: '',
      urlLabel: '',
      pinned: true,
      startAt: '',
      endAt: '',
      ...(item || {}),
    };

    const body = `
      <label class="field">
        <span class="field__label">标题</span>
        <input class="input" id="an-title" maxlength="80" value="${esc(draft.title)}" placeholder="比如：站内搜索上线了" />
      </label>

      <label class="field">
        <span class="field__label">正文</span>
        <textarea class="textarea" id="an-body" rows="5" maxlength="600" placeholder="两三句话说清就好，首页卡片不会展开太长。">${esc(draft.body)}</textarea>
        <span class="field__hint"><span data-body-len>${draft.body.length}</span> / 600 字，换行在前台会保留。</span>
      </label>

      <div class="field">
        <span class="field__label">配图（可选）</span>
        <div class="an-image">
          <span class="an-image__thumb${draft.image ? '' : ' is-empty'}" data-image-thumb>
            ${draft.image ? `<img src="${esc(draft.image)}" alt="" />` : icons.media}
          </span>
          <div class="an-image__ctrl">
            <input class="input" id="an-image" value="${esc(draft.image)}" placeholder="/media/images/…" />
            <div class="row" style="gap:8px">
              <button class="btn btn--secondary btn--sm" id="an-pick">${icons.folder}<span>从媒体库选</span></button>
              <button class="btn btn--subtle btn--sm" id="an-clear-image">${icons.x}<span>移除</span></button>
            </div>
          </div>
        </div>
      </div>

      <div class="row" style="gap:12px;align-items:flex-start">
        <label class="field" style="flex:1.6;margin:0">
          <span class="field__label">链接（可选）</span>
          <input class="input" id="an-url" maxlength="500" value="${esc(draft.url)}" placeholder="https://… 或 /posts/…" />
          <span class="field__hint">站内写 <code>/posts/…</code>，站外写完整地址。</span>
        </label>
        <label class="field" style="flex:1;margin:0">
          <span class="field__label">按钮文字</span>
          <input class="input" id="an-url-label" maxlength="24" value="${esc(draft.urlLabel)}" placeholder="看看详情" />
        </label>
      </div>

      <div class="an-window">
        <label class="field" style="margin:0">
          <span class="field__label">开始展示</span>
          <input class="input" id="an-start" type="datetime-local" value="${esc(draft.startAt)}" />
        </label>
        <label class="field" style="margin:0">
          <span class="field__label">结束展示</span>
          <input class="input" id="an-end" type="datetime-local" value="${esc(draft.endAt)}" />
        </label>
      </div>
      <p class="field__hint" style="margin:-4px 0 4px">两个时间都可以留空：只填结束时间就是「到点撤下」，只填开始时间就是「到点再上」。</p>

      <label class="switch an-pin">
        <input type="checkbox" id="an-pinned" ${draft.pinned ? 'checked' : ''} />
        <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
        <span class="switch__text"><b>置顶到首页</b><span>关掉就只是存着，首页不出现，归档页仍然能看到。</span></span>
      </label>`;

    const d = openDrawer({
      title: item ? '编辑公告' : '新建公告',
      body,
      foot: `<span class="field__hint" style="margin:0">保存即写入 <code>public/brand/announcements.json</code></span>
        <span class="spacer"></span>
        <button class="btn btn--secondary" data-cancel>取消</button>
        <button class="btn btn--primary" data-save>${icons.save}<span>保存</span></button>`,
    });
    const el = d.el;

    const bodyEl = $('#an-body', el);
    bodyEl.addEventListener('input', () => {
      $('[data-body-len]', el).textContent = bodyEl.value.length;
    });

    const imageEl = $('#an-image', el);
    const syncThumb = () => {
      const value = imageEl.value.trim();
      const thumb = $('[data-image-thumb]', el);
      thumb.classList.toggle('is-empty', !value);
      thumb.innerHTML = value ? `<img src="${esc(value)}" alt="" />` : icons.media;
    };
    imageEl.addEventListener('input', syncThumb);
    $('#an-clear-image', el).addEventListener('click', () => {
      imageEl.value = '';
      syncThumb();
    });

    // 配图走媒体库，和文章封面同一个选择器
    $('#an-pick', el).addEventListener('click', async () => {
      const media = await loadMedia(true);
      const images = media.items.filter((m) => m.kind === 'image');
      const picker = openDrawer({
        title: '选择配图',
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
      picker.el.querySelectorAll('[data-choose]').forEach((btn) =>
        btn.addEventListener('click', () => {
          imageEl.value = btn.dataset.choose;
          syncThumb();
          picker.close();
        }),
      );
    });

    $('[data-cancel]', el).addEventListener('click', d.close);

    $('[data-save]', el).addEventListener('click', async (event) => {
      const btn = event.currentTarget;
      const payload = {
        title: $('#an-title', el).value.trim(),
        body: bodyEl.value.trim(),
        image: imageEl.value.trim(),
        url: $('#an-url', el).value.trim(),
        urlLabel: $('#an-url-label', el).value.trim(),
        pinned: $('#an-pinned', el).checked,
        startAt: $('#an-start', el).value,
        endAt: $('#an-end', el).value,
      };
      if (!payload.title) {
        toast('先写个标题', 'error');
        $('#an-title', el).focus();
        return;
      }
      btn.disabled = true;
      try {
        const res = item
          ? await api.put(`/api/announcements/${encodeURIComponent(item.id)}`, payload)
          : await api.post('/api/announcements', payload);
        items = res.items || [];
        paint();
        d.close();
        toast(res.item?.state === 'live' ? '已保存，首页已置顶' : '已保存');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  };

  $('#an-new', root).addEventListener('click', () => openEditor(null));
  $('#an-site', root).addEventListener('click', () => openSite(siteHref('')));

  list.addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      const item = items.find((entry) => entry.id === edit.dataset.edit);
      if (item) openEditor(item);
      return;
    }
    const del = event.target.closest('[data-del]');
    if (!del) return;
    const item = items.find((entry) => entry.id === del.dataset.del);
    if (!item) return;
    const sure = await dangerDialog({
      title: '删除这条公告？',
      body: '<p>首页和归档里的这一条会一起消失。</p>',
      facts: [`${item.title} · ${announceWindow(item)}`],
      confirmText: '删除公告',
    });
    if (!sure) return;
    try {
      const res = await api.del(`/api/announcements/${encodeURIComponent(item.id)}`);
      items = res.items || [];
      paint();
      toast('已删除');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

/* ============================== 友链 ============================== */

const linkHost = (url) => {
  try {
    return new URL(url, location.origin).host.replace(/^www\./, '') || url;
  } catch {
    return url;
  }
};

/**
 * 友链页：一行一个站点，左侧抓手拖拽调顺序，点行开抽屉改完整字段。
 * 顺序就是前台 /links/ 的展示顺序，所以排序直接拖，不用删了重加。
 * 存到 src/data/links.json，重新构建后生效。
 */
async function viewLinks(_route, root) {
  setCrumbs(['后台', '友链']);
  const data = await api.get('/api/owner/links');
  let items = (data.items || []).map((item) => ({ avatar: '', rss: '', since: '', desc: '', ...item }));
  let dirty = false;

  const blank = () => ({ name: '', url: '', desc: '', avatar: '', rss: '', since: '' });

  const rowHtml = (item, i) => `
    <div class="drow" data-row="${i}" draggable="true" tabindex="0" role="listitem" aria-label="${esc(item.name || '未命名')}">
      <button class="drow__handle" type="button" data-grip aria-label="拖动排序，或聚焦后按上下方向键移动" title="拖动排序">${icons.grip}</button>
      <span class="drow__avatar">${
        item.avatar ? `<img src="${esc(item.avatar)}" alt="" loading="lazy" />` : esc((item.name || '?').trim().slice(0, 1))
      }</span>
      <span class="drow__body">
        <span class="drow__name">${esc(item.name || '未命名')}</span>
        <span class="drow__desc">${esc(item.desc || '没有写一句话')}</span>
      </span>
      <span class="drow__host">${esc(linkHost(item.url || ''))}</span>
      <span class="drow__actions">
        <button class="iconbtn" type="button" data-edit title="编辑" aria-label="编辑「${esc(item.name || '未命名')}」">${icons.edit}</button>
        <button class="iconbtn" type="button" data-drop title="移除" aria-label="移除「${esc(item.name || '未命名')}」">${icons.trash}</button>
      </span>
    </div>`;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">友链</h1>
        <p class="page-lead">前台 <code>/links/</code> 那一页。顺序就是这里的顺序，拖动行就能调；头像留空用站点名首字生成色块，填了 RSS 才显示「有订阅源」。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--secondary" id="lk-site">${icons.external}<span>看前台</span></button>
        <button class="btn btn--primary" id="lk-save">${icons.check}<span>保存全部</span></button>
      </div>
    </div>

    <section class="card">
      <div class="card__head">
        <h2 class="card__title">全部友链</h2>
        <span class="card__meta">共 <b data-count>${items.length}</b> 个 · 写在 <code>src/data/links.json</code></span>
      </div>
      <div class="dlist" id="lk-list" role="list"></div>
      <div class="empty" id="lk-empty" ${items.length ? 'hidden' : ''}>
        ${icons.link}<strong>还没有友链</strong><span>加一条，填名字和地址就能用。</span>
      </div>
      <div class="lk-foot">
        <button class="btn btn--secondary" id="lk-add">${icons.plus}<span>加一条</span></button>
        <p class="field__hint">保存后需要重新构建前台才看得到。</p>
      </div>
    </section>`;

  const list = $('#lk-list', root);

  const markDirty = () => {
    dirty = true;
  };

  const paint = () => {
    list.innerHTML = items.map(rowHtml).join('');
    $('#lk-empty', root).hidden = items.length > 0;
    $('[data-count]', root).textContent = items.length;
    const save = $('#lk-save', root);
    save.classList.toggle('btn--attention', dirty);
  };
  paint();

  const openEditor = (index) => {
    const isNew = index < 0;
    const draft = isNew ? blank() : { ...items[index] };
    const body = `
      <div class="scard-group">
        <label class="field">
          <span class="field__label">站点名</span>
          <input class="input" id="lk-name" maxlength="40" value="${esc(draft.name)}" placeholder="Fluent 2 Design System" />
        </label>
        <label class="field">
          <span class="field__label">地址</span>
          <input class="input" id="lk-url" maxlength="300" value="${esc(draft.url)}" placeholder="https://example.com/" />
        </label>
        <label class="field">
          <span class="field__label">一句话</span>
          <input class="input" id="lk-desc" maxlength="120" value="${esc(draft.desc)}" placeholder="它到底解决了什么问题" />
          <span class="field__hint">显示在卡片第二行，太长会被截断。</span>
        </label>
      </div>
      <div class="scard-group">
        <label class="field">
          <span class="field__label">头像（可空）</span>
          <input class="input" id="lk-avatar" maxlength="300" value="${esc(draft.avatar)}" placeholder="/media/… 或 https://…" />
        </label>
        <label class="field">
          <span class="field__label">RSS（可空）</span>
          <input class="input" id="lk-rss" maxlength="300" value="${esc(draft.rss)}" placeholder="https://…/rss.xml" />
        </label>
      </div>`;

    const d = openDrawer({
      title: isNew ? '添加友链' : '编辑友链',
      body,
      foot: `<button class="btn btn--secondary" data-cancel>取消</button>
        <button class="btn btn--primary" data-ok>${icons.check}<span>${isNew ? '加入列表' : '确定'}</span></button>`,
    });
    const el = d.el;

    $('[data-ok]', el).addEventListener('click', () => {
      const next = {
        ...draft,
        name: $('#lk-name', el).value.trim(),
        url: $('#lk-url', el).value.trim(),
        desc: $('#lk-desc', el).value.trim(),
        avatar: $('#lk-avatar', el).value.trim(),
        rss: $('#lk-rss', el).value.trim(),
      };
      if (!next.name || !next.url) {
        toast('站点名和地址都得填', 'error');
        return;
      }
      if (isNew) items = [...items, next];
      else items[index] = next;
      markDirty();
      paint();
      d.close();
    });
    $('[data-cancel]', el).addEventListener('click', () => d.close());
    setTimeout(() => $('#lk-name', el)?.focus(), 80);
  };

  $('#lk-add', root).addEventListener('click', () => openEditor(-1));

  // ---- 拖拽排序 ----
  let dragFrom = -1;
  list.addEventListener('dragstart', (e) => {
    const row = e.target.closest('[data-row]');
    if (!row) return;
    dragFrom = Number(row.dataset.row);
    row.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(dragFrom));
  });
  list.addEventListener('dragover', (e) => {
    const row = e.target.closest('[data-row]');
    if (!row || dragFrom < 0) return;
    e.preventDefault();
    $$('.drow', list).forEach((el) => el.classList.toggle('is-over', el === row && Number(el.dataset.row) !== dragFrom));
  });
  list.addEventListener('dragleave', (e) => {
    e.target.closest('[data-row]')?.classList.remove('is-over');
  });
  list.addEventListener('drop', (e) => {
    const row = e.target.closest('[data-row]');
    e.preventDefault();
    if (!row || dragFrom < 0) return;
    const to = Number(row.dataset.row);
    if (to !== dragFrom) {
      const [moved] = items.splice(dragFrom, 1);
      items.splice(to, 0, moved);
      markDirty();
    }
    dragFrom = -1;
    paint();
  });
  list.addEventListener('dragend', () => {
    dragFrom = -1;
    $$('.drow', list).forEach((el) => el.classList.remove('is-dragging', 'is-over'));
  });

  // 键盘也能排：行聚焦后按上下方向键交换位置
  list.addEventListener('keydown', (e) => {
    if (e.target.closest('button:not([data-grip])')) return;
    const row = e.target.closest('[data-row]');
    if (!row || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const i = Number(row.dataset.row);
    const j = e.key === 'ArrowUp' ? i - 1 : i + 1;
    if (j < 0 || j >= items.length) return;
    e.preventDefault();
    [items[i], items[j]] = [items[j], items[i]];
    markDirty();
    paint();
    $(`[data-row="${j}"]`, list)?.focus();
  });

  list.addEventListener('click', async (event) => {
    const row = event.target.closest('[data-row]');
    if (!row) return;
    const index = Number(row.dataset.row);
    const hasButton = event.target.closest('button');
    if (hasButton?.hasAttribute('data-grip')) return;
    if (!hasButton || hasButton.hasAttribute('data-edit')) {
      openEditor(index);
      return;
    }
    if (!hasButton.hasAttribute('data-drop')) return;
    const item = items[index];
    if (item.name) {
      const confirmed = await confirmDialog({
        title: `移除「${item.name}」？`,
        body: '<p>只从友链里移除，不影响对方站点。点「保存全部」之后才会写进 src/data/links.json。</p>',
        confirmText: '移除',
        danger: true,
      });
      if (!confirmed) return;
    }
    items = items.filter((_, k) => k !== index);
    markDirty();
    paint();
  });

  $('#lk-save', root).addEventListener('click', async (event) => {
    const btn = event.currentTarget;
    btn.disabled = true;
    try {
      const next = items.filter((item) => item.name && item.url);
      const res = await api.put('/api/owner/links', { items: next });
      items = (res.items || next).map((item) => ({ avatar: '', rss: '', since: '', desc: '', ...item }));
      dirty = false;
      paint();
      toast(`已保存 ${items.length} 个友链，重新构建后前台生效`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  $('#lk-site', root).addEventListener('click', () => {
    window.open(siteHref('links/'), '_blank', 'noopener');
  });
}

/* ============================== 节日 ============================== */

const FESTIVAL_EFFECT_TEXT = { snow: '下雪', rain: '下雨', none: '无特效' };

/**
 * 「今天」卡：左侧日期，右侧命中结果。
 * 日期判断在服务端做（同一天、同一台机器），前台用的是同一份目录。
 */
function festivalTodayHtml(data) {
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][
    new Date(`${data.today}T00:00:00`).getDay()
  ];
  const [, month, day] = data.today.split('-');
  const active = data.active;
  const entry = active ? data.catalog.find((item) => item.id === active.id) : null;
  const upcoming = data.catalog
    .filter((item) => item.enabled && item.next && item.next !== data.today)
    .sort((a, b) => a.next.localeCompare(b.next))[0];

  const head = active
    ? `<div class="fs-today__head">
        <span class="chip chip--ok">${icons.check}${data.mode === 'fixed' ? '固定生效' : '正在生效'}</span>
        <h2 class="fs-today__name">${esc(active.name)}</h2>
      </div>
      <p class="fs-today__note">${esc(entry?.note || '')}</p>
      <dl class="fs-facts">
        <div>
          <dt>主题色</dt>
          <dd><span class="fs-dot" style="--fs:${esc(active.color)}"></span>${esc(active.color)}</dd>
        </div>
        <div>
          <dt>首页图案</dt>
          <dd><span class="fs-mark">${entry?.markSvg || ''}</span>${esc(active.name)}</dd>
        </div>
        <div>
          <dt>天气特效</dt>
          <dd>${FESTIVAL_EFFECT_TEXT[active.effect] || '无特效'}</dd>
        </div>
      </dl>`
    : `<div class="fs-today__head">
        <span class="chip chip--off">${icons.clock}${data.enabled ? '未命中节日' : '总开关已关闭'}</span>
        <h2 class="fs-today__name">按站点主题色走</h2>
      </div>
      <p class="fs-today__note">${
        data.enabled
          ? '今天不在任何节日窗口里，前台没有节日图案和天气特效。'
          : '节日总开关关着，即使命中节日窗口也不会换主题。'
      }</p>
      ${upcoming ? `<p class="fs-today__next">下一个：<b>${esc(upcoming.name)}</b> · ${esc(upcoming.next)}</p>` : ''}`;

  return `
    <div class="fs-today__date">
      <span class="fs-today__label">今天</span>
      <strong class="fs-today__day">${esc(month)} / ${esc(day)}</strong>
      <span class="fs-today__year">${esc(data.today.slice(0, 4))} · ${weekday}</span>
    </div>
    <div class="fs-today__body">${head}</div>`;
}

async function viewFestivals(route, root) {
  setCrumbs(['后台', '节日']);
  const data = await api.get('/api/festivals');
  const draft = {
    enabled: data.enabled,
    mode: data.mode,
    fixed: data.fixed,
    overrides: Object.fromEntries(data.catalog.map((item) => [item.id, { enabled: item.enabled }])),
  };

  const modeOption = (value, title, desc) => `
    <label class="fs-mode">
      <input type="radio" name="fs-mode" value="${value}" ${draft.mode === value ? 'checked' : ''} />
      <span class="fs-mode__body">
        <b>${title}</b>
        <span>${desc}</span>
      </span>
    </label>`;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">节日</h1>
        <p class="page-lead">按当天日期自动换主题色、首页右上角图案和天气特效。保存后刷新前台即生效，不用重新构建。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn--secondary" id="fs-site">${icons.external}<span>看前台</span></button>
        <button class="btn btn--primary" id="fs-save">${icons.save}<span>保存</span></button>
      </div>
    </div>

    <section class="card fs-today" id="fs-status">${festivalTodayHtml(data)}</section>

    <section class="card fs-panel">
      <div class="card__head">
        <h2 class="card__title">生效方式</h2>
        <span class="card__meta">${data.catalog.length} 个节日</span>
      </div>
      <div class="fs-modes" role="radiogroup" aria-label="节日生效方式">
        ${modeOption('auto', '跟随日期', '命中节日窗口就自动换上，平时用站点主题色。')}
        ${modeOption('fixed', '固定某个节日', '所有页面都按这个节日走，方便提前看效果或截图。')}
        ${modeOption('off', '全部关闭', '只保留配置，前台完全不接管主题。')}
      </div>

      <div class="fs-controls">
        <label class="field">
          <span class="field__label">钉在哪个节日</span>
          <select class="input" id="fs-fixed">
            ${data.catalog
              .map(
                (item) =>
                  `<option value="${item.id}" ${item.id === draft.fixed ? 'selected' : ''}>${esc(item.name)} · ${esc(item.dates)}</option>`,
              )
              .join('')}
          </select>
        </label>

        <label class="switch">
          <input type="checkbox" id="fs-enabled" ${draft.enabled ? 'checked' : ''} />
          <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
          <span class="switch__text"><b>节日主题总开关</b><span>关掉后前台完全按站点主题色走，节日配置都留着。</span></span>
        </label>
      </div>

      <div class="infobar infobar--info" data-fs-fixed-hint style="margin-top:12px" hidden>
        <span class="infobar__icon">${icons.info}</span>
        <div class="infobar__text">
          <strong>「钉在哪个节日」只在「固定某个节日」模式下可用</strong>
          <span>现在不是这个模式，所以下拉是灰的。想提前看某个节日的配色和图案，就先选上面的「固定某个节日」。</span>
        </div>
      </div>

      <p class="field__hint" style="margin-top:12px">
        节日色优先于设置页的站点主题色；退出节日窗口后自动回到主题色。判断发生在页面加载时，跨天之后刷新一下即可。
      </p>
    </section>

    <section class="card">
      <div class="card__head">
        <h2 class="card__title">节日清单</h2>
        <span class="card__meta">单独关掉的节日，到了日子也不会接管主题</span>
      </div>
      <div class="fs-list">
        <div class="fs-row fs-row--head">
          <span>图案</span>
          <span>节日</span>
          <span>日期</span>
          <span>主题色</span>
          <span class="fs-col--sm">特效</span>
          <span class="fs-col--md">下一次</span>
          <span class="fs-col--sw">启用</span>
        </div>
        ${data.catalog
          .map(
            (item) => `
          <div class="fs-row">
            <span class="fs-row__mark" aria-hidden="true">${item.markSvg}</span>
            <span class="fs-row__name"><b>${esc(item.name)}</b><span>${esc(item.note)}</span></span>
            <span class="fs-row__dates">${esc(item.dates)}</span>
            <span class="fs-row__color"><span class="fs-dot" style="--fs:${esc(item.color)}"></span>${esc(item.color)}</span>
            <span class="fs-col--sm">${FESTIVAL_EFFECT_TEXT[item.effect] || '无特效'}</span>
            <span class="fs-col--md">${item.next ? esc(item.next) : '—'}</span>
            <span class="fs-col--sw">
              <label class="switch switch--row" title="单独开关">
                <input type="checkbox" data-fs-item="${item.id}" ${item.enabled ? 'checked' : ''} />
                <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
              </label>
            </span>
          </div>`,
          )
          .join('')}
      </div>

      <div class="fs-note">
        <p><b>再加一个节日</b>：在 <code>src/lib/festivals.mjs</code> 的目录里加一项，写清名字、配色、图案、特效和日期口径；固定日期用 <code>annual</code>（可跨年），农历或星期类用 <code>windows</code>。图案从 <code>src/lib/festival-marks.mjs</code> 里挑或照同样画法补一个，保存一次就出现在上面这份清单里。</p>
        <p>春节用 2025–2045 的公历日期表，表外年份不自动生效；黑色星期五按「11 月第 4 个星期五」每年现算。</p>
      </div>
    </section>`;

  const syncMode = () => {
    const checked = $('input[name="fs-mode"]:checked', root);
    draft.mode = checked ? checked.value : 'auto';
    const fixedDisabled = draft.mode !== 'fixed';
    $('#fs-fixed').disabled = fixedDisabled;
    $('[data-fs-fixed-hint]', root).hidden = !fixedDisabled;
  };
  $$('input[name="fs-mode"]', root).forEach((el) => el.addEventListener('change', syncMode));
  syncMode();

  $('#fs-fixed').addEventListener('change', (e) => {
    draft.fixed = e.target.value;
  });
  $('#fs-enabled').addEventListener('change', (e) => {
    draft.enabled = e.target.checked;
  });
  $$('[data-fs-item]', root).forEach((el) =>
    el.addEventListener('change', (e) => {
      draft.overrides[e.target.dataset.fsItem] = { enabled: e.target.checked };
    }),
  );
  $('#fs-site').addEventListener('click', () => openSite());

  $('#fs-save').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api.put('/api/festivals', { config: draft });
      $('#fs-status').innerHTML = festivalTodayHtml(res);
      toast('已保存，刷新前台就能看到');
    } catch (ex) {
      toast(ex.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

/* ============================== 设置 ============================== */

async function viewSettings(route, root) {
  setCrumbs(['后台', '设置']);
  const [infoRes, profileRes, designRes, posts] = await Promise.all([
    api.get('/api/info'),
    api.get('/api/profile'),
    api.get('/api/design'),
    loadPosts(),
  ]);

  // 归档分布：和 /archive/ 同一个口径，按发布年份分组
  const byYear = new Map();
  for (const p of posts) {
    const year = String(p.pubDate || '').slice(0, 4) || '—';
    byYear.set(year, (byYear.get(year) || 0) + 1);
  }
  const years = [...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const maxYear = Math.max(1, ...years.map(([, n]) => n));
  /* 通知是可选能力：接口挂了也不该让整页设置打不开 */
  const notify = await api.get('/api/owner/notify').catch(() => null);
  /* 定时构建同理：读不到就显示成关闭，不要让整页挂掉 */
  const sched = await api.get('/api/scheduler').catch(() => null);
  const schedConfig = sched?.config || { enabled: false, time: '08:00', log: [] };
  const schedDue = sched?.due || [];
  const info = infoRes.info || {};
  const runtime = infoRes.runtime || {};
  const s = state.settings || {};
  const profile = profileRes.profile || infoRes.profile || {};
  const site = info.siteUrl && !info.siteUrl.includes('example.com') ? info.siteUrl : 'http://127.0.0.1:4321/';
  const notifyReady = Boolean(notify?.ready);
  const kv = (k, v) => `<div class="kv__row"><span class="kv__k">${esc(k)}</span><span class="kv__v">${v}</span></div>`;

  const PRESETS = [
    { hex: '#0f6cbd', name: 'Fluent 蓝' },
    { hex: '#038387', name: '蓝绿' },
    { hex: '#8764b8', name: '紫' },
    { hex: '#c239b3', name: '品红' },
    { hex: '#c50f1f', name: '红' },
    { hex: '#ca5010', name: '橙' },
    { hex: '#498205', name: '绿' },
    { hex: '#4b5563', name: '石墨' },
  ];

  /* 色阶预览：和 src/lib/brand.ts 同一套台阶，只算四档够看就行 */
  const preview = (hex) => {
    const value = hex.replace('#', '');
    const r = parseInt(value.slice(0, 2), 16) / 255;
    const g = parseInt(value.slice(2, 4), 16) / 255;
    const b = parseInt(value.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return { base: hex, hover: hex, pressed: hex, tint: '#f5f5f5' };
    const sat = Math.max(d / (1 - Math.abs(2 * l - 1)), 0.24);
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = ((h * 60) + 360) % 360;
    const color = (light) => `hsl(${h.toFixed(1)} ${(sat * 100).toFixed(1)}% ${(Math.min(100, Math.max(0, light))).toFixed(1)}%)`;
    return {
      base: hex,
      hover: color(l * 100 - 6),
      pressed: color(l * 100 - 14),
      tint: `hsl(${h.toFixed(1)} ${Math.min(sat * 100, 72).toFixed(1)}% 95.5%)`,
    };
  };

  const current = profile.themeColor || '#0f6cbd';
  const pv = preview(current);

  /* 界面风格：目录来自 /api/design（后台与前台共用 src/lib/design.mjs 那一份）。
     目前只有 Fluent 2 有实现，另外三套是留好的接口 —— 选了也仍然是 Fluent 2 的样子。 */
  const skins = designRes.systems || designRes.options || [];
  const skinActive = designRes.active || 'fluent2';
  const skinOf = (id) => skins.find((s) => s.id === id) || skins[0] || { id, name: id, status: 'scaffold' };
  const skinHint = (id) => {
    const s = skinOf(id);
    return s.status === 'ready'
      ? '已保存：前台刷新就是这套。'
      : `已保存：${s.name} 的接口在这里，样式还没写 —— 前台暂时仍按 Fluent 2 渲染，等这套皮肤落地再换。`;
  };

  const PANES = [
    ['site', '站点与页面'],
    ['look', '外观'],
    ['talk', '评论与通知'],
    ['auto', '自动化'],
    ['local', '本机与数据'],
  ];

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">设置</h1>
        <p class="page-lead">左栏五块：站点与页面、外观、评论与通知、自动化、本机与数据。站点身份与主题色写进 <code>src/data/site.json</code>，其余多数是只读信息。</p>
      </div>
      <div class="page-actions">
        <a class="btn btn--secondary" data-open-site href="${esc(site)}" target="_blank" rel="noreferrer">${icons.external}<span>打开前台</span></a>
      </div>
    </div>

    <div class="settings-shell">
      <nav class="settings-nav" aria-label="设置分区">
        ${PANES.map(
          ([id, label]) =>
            `<button type="button" class="settings-nav__item${id === 'site' ? ' is-active' : ''}" data-pane-jump="${id}" aria-current="${id === 'site' ? 'true' : 'false'}">${label}</button>`,
        ).join('')}
      </nav>

      <div class="settings-panes">
        <section class="settings-pane" data-pane="site">
          <section class="card">
            <div class="card__head"><h2 class="card__title">站点身份</h2><span class="card__meta">site.json · site</span></div>
            <label class="field">
              <span class="field__label">站点名</span>
              <input class="input" id="set-title" maxlength="60" value="${esc(profile.site?.title || '')}" />
            </label>
            <label class="field">
              <span class="field__label">副标题</span>
              <input class="input" id="set-tagline" maxlength="80" value="${esc(profile.site?.tagline || '')}" />
              <span class="field__hint">首页大标题下面那一行，也进 <code>&lt;title&gt;</code>。</span>
            </label>
            <label class="field">
              <span class="field__label">站点描述</span>
              <textarea class="textarea" id="set-desc" rows="3" maxlength="200">${esc(profile.site?.description || '')}</textarea>
              <span class="field__hint">给搜索引擎和社交卡片用的 200 字以内摘要。</span>
            </label>
            <div class="row">
              <button class="btn btn--primary" id="set-identity-save">${icons.save}<span>保存站点信息</span></button>
              <span class="spacer"></span>
              <span class="field__hint">这三项在构建时注入页面，保存后重新构建前台才会变。</span>
            </div>
          </section>

          <section class="card">
            <div class="card__head"><h2 class="card__title">站点页面</h2><span class="card__meta">导航里的入口</span></div>
            <div class="scard-group">
              <div class="scard">
                <span class="scard__title">归档</span>
                <span class="scard__desc">/archive/ · 按年份列出全部文章</span>
                <span class="scard__control">
                  <label class="switch switch--row">
                    <input type="checkbox" id="pf-page-archive" ${profile.pages?.archive ? 'checked' : ''} />
                    <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
                  </label>
                </span>
              </div>
              <div class="scard">
                <span class="scard__title">收藏</span>
                <span class="scard__desc">/bookmarks/ · 访客自己存在浏览器里的清单</span>
                <span class="scard__control">
                  <label class="switch switch--row">
                    <input type="checkbox" id="pf-page-bookmarks" ${profile.pages?.bookmarks ? 'checked' : ''} />
                    <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
                  </label>
                </span>
              </div>
            </div>
            <p class="field__hint" style="margin-top:10px">关掉只是把入口从顶栏和抽屉里撤下，页面本身还在，旧链接不会 404。开关即时保存，重新构建后前台生效。</p>
          </section>

          <section class="card">
            <div class="card__head">
              <h2 class="card__title">归档分布</h2>
              <a class="btn btn--subtle btn--sm" href="/archive/" target="_blank" rel="noreferrer">${icons.external}<span>看归档页</span></a>
            </div>
            <div class="bars">
              ${
                years.length
                  ? years
                      .map(
                        ([year, n]) => `<div class="bar">
                  <span class="bar__name">${esc(year)}</span>
                  <span class="bar__track"><span class="bar__fill" data-w="${(n / maxYear).toFixed(3)}"></span></span>
                  <span class="bar__value">${n}</span>
                </div>`,
                      )
                      .join('')
                  : '<div class="empty">还没有文章</div>'
              }
            </div>
            <p class="field__hint" style="margin-top:10px">归档页由构建时生成，新增文章后重新构建即可；共 ${fmtNum(posts.length)} 篇。</p>
          </section>
        </section>

        <section class="settings-pane" data-pane="look" hidden>
          <section class="card">
            <div class="card__head"><h2 class="card__title">主题色</h2><span class="tag tag--brand" id="set-color-hex">${esc(current)}</span></div>
            <p class="card__meta" style="margin-bottom:14px">前台整条品牌色阶都从这个颜色推出来：按钮、链接、选中态、浅底、描边一起变，深浅两套各自算。改完立即写进 <code>public/brand/theme.json</code>，前台刷新一下就是新颜色，不用重新构建。</p>
            <div class="swatches" id="set-swatches">
              ${PRESETS.map(
                (p) => `<button type="button" class="swatch${p.hex === current ? ' is-active' : ''}" data-hex="${p.hex}" style="--sw:${p.hex}" title="${p.name}">
                  <span class="swatch__dot"></span><span class="swatch__name">${p.name}</span>
                </button>`,
              ).join('')}
            </div>
            <div class="appearance__custom">
              <label class="field" style="margin:0">
                <span class="field__label">自定义颜色</span>
                <input class="input" id="set-color-text" maxlength="7" value="${esc(current)}" style="width:112px;font-variant-numeric:tabular-nums" />
              </label>
              <input type="color" class="colorinput" id="set-color-pick" value="${esc(current)}" aria-label="取色" />
              <span class="spacer"></span>
              <span class="appearance__state" id="set-color-state">已保存</span>
            </div>
            <div class="ramp" id="set-ramp">
              <span class="ramp__item" style="background:${pv.base}"><b>主色</b></span>
              <span class="ramp__item" style="background:${pv.hover}"><b>悬停</b></span>
              <span class="ramp__item" style="background:${pv.pressed}"><b>按下</b></span>
              <span class="ramp__item ramp__item--tint" style="background:${pv.tint}"><b>浅底</b></span>
            </div>
            <p class="field__hint" style="margin-top:10px">默认的 <code>#0f6cbd</code> 直接用 Fluent 官方色阶；换成别的颜色会按 HSL 台阶重新推导。上面的色阶是即时预览，保存后前台同步。</p>

            <div class="appearance__mode">
              <div>
                <h3 class="appearance__mode-title">深浅色</h3>
                <p class="field__hint" style="margin:0">只影响你眼前这套后台界面，记在这台浏览器里；前台跟着访客自己的系统走。</p>
              </div>
              <div class="row" style="gap:8px">
                <button class="btn btn--sm ${state.theme === 'light' ? 'btn--primary' : 'btn--secondary'}" data-theme-set="light">${icons.sun}<span>浅色</span></button>
                <button class="btn btn--sm ${state.theme === 'dark' ? 'btn--primary' : 'btn--secondary'}" data-theme-set="dark">${icons.moon}<span>深色</span></button>
              </div>
            </div>

            <div class="appearance__rule" role="separator"></div>

            <div class="skins__head">
              <div>
                <h3 class="appearance__mode-title">界面风格</h3>
                <p class="field__hint" style="margin:0">决定前台用哪套设计语言。四套共用一组 <code>--design-*</code> 变量，组件不认哪套皮肤；没实现的风格会落回 Fluent 2，不会把站点弄乱。</p>
              </div>
              <span class="tag tag--muted" id="set-skin-state">${esc(skinOf(skinActive).name)}</span>
            </div>
            <div class="skins" id="set-skins">
              ${skins
                .map(
                  (s) => `<button type="button" class="skin${s.id === skinActive ? ' is-active' : ''}" data-skin="${esc(s.id)}" data-status="${esc(s.status)}" aria-pressed="${s.id === skinActive ? 'true' : 'false'}">
                    <span class="skin__top">
                      <span class="skin__name">${esc(s.name)}</span>
                      <span class="tag ${s.status === 'ready' ? 'tag--success' : 'tag--muted'}">${s.status === 'ready' ? '已实现' : '脚手架'}</span>
                    </span>
                    <span class="skin__org">${esc(s.org || '')}</span>
                    <span class="skin__desc">${esc(s.blurb || '')}</span>
                  </button>`,
                )
                .join('')}
            </div>
            <p class="field__hint skin__hint" id="set-skin-hint">${esc(skinHint(skinActive))}</p>
          </section>
        </section>

        <section class="settings-pane" data-pane="talk" hidden>
          <section class="card">
            <div class="card__head">
              <h2 class="card__title">评论</h2>
              <span class="tag ${s.comments?.moderation === 'auto' ? 'tag--success' : 'tag--warning'}">${s.comments?.moderation === 'auto' ? '自动通过' : '人工审核'}</span>
            </div>
            <div class="kv">
              ${kv('方案', '自建 · 本进程提供 API')}
              ${kv('待审核', `${fmtNum(s.comments?.pending || 0)} 条`)}
              ${kv('存储', '<code>data/comments.json</code>')}
              ${kv('审核方式', s.comments?.moderation === 'auto' ? '干净的立刻显示，命中规则仍拦' : '新评论先等你点通过')}
            </div>
            <div class="row" style="margin-top:12px">
              <a class="btn btn--secondary btn--sm" href="#/comments?status=pending">去审核</a>
              <a class="btn btn--subtle btn--sm" href="#/comments">全部评论</a>
            </div>
          </section>

          <section class="card">
            <div class="card__head">
              <h2 class="card__title">评论通知</h2>
              <span class="tag ${notifyReady ? 'tag--success' : 'tag--muted'}">${notifyReady ? '已接通' : '未配置'}</span>
            </div>
            <div class="kv">
              ${kv('通道', notifyReady ? notify.channels.map((c) => `${esc(c.label)} <span class="muted">${esc(c.detail)}</span>`).join('<br />') : '<span class="muted">没有配置，评论只会留在后台</span>')}
              ${kv('触发', '新评论 · 新回复 · 新举报 · 进了待审核')}
              ${kv('失败记录', notify?.log ? `${fmtBytes(notify.log)}（<code>data/notify.log</code>）` : '还没有失败记录')}
            </div>
            <p class="field__hint" style="margin-top:12px">${esc(notify?.hint || '在 .env 里配置通知通道，重启后台生效。')}</p>
            <div class="row" style="margin-top:12px">
              <button class="btn btn--secondary btn--sm" id="set-notify-test" ${notifyReady ? '' : 'disabled'}>${icons.bell}<span>发一条测试</span></button>
              <span class="spacer"></span>
              <span class="field__hint">通知走后台进程，前台提交评论不会因为推送慢而变慢。</span>
            </div>
          </section>
        </section>

        <section class="settings-pane" data-pane="auto" hidden>
          <section class="card">
            <div class="card__head">
              <h2 class="card__title">定时构建</h2>
              <span class="tag ${schedConfig.enabled ? 'tag--success' : 'tag--muted'}">${schedConfig.enabled ? '已开启' : '已关闭'}</span>
            </div>
            <p class="card__meta" style="margin-bottom:14px">只认勾了「到点自动发布」的草稿：每天到点检查一次，日期到了的自动转正式，然后跑一次构建。普通草稿不会被顺手发出去。构建要靠这个后台窗口，关掉它就不会发生。</p>
            <div class="row" style="gap:12px;flex-wrap:wrap">
              <label class="switch">
                <input type="checkbox" id="sched-enabled" ${schedConfig.enabled ? 'checked' : ''} />
                <span class="switch__track"><span class="switch__thumb"></span></span>
                <span>每天自动检查</span>
              </label>
              <span class="spacer"></span>
              <label class="field" style="margin:0;width:124px">
                <span class="field__label">检查时间</span>
                <input class="input" type="time" id="sched-time" value="${esc(schedConfig.time || '08:00')}" />
              </label>
            </div>
            <div class="kv" style="margin-top:12px">
              ${kv('下一次', sched ? esc(fmtDateTime(sched.nextRunAt)) : '—')}
              ${kv('上次检查', schedConfig.lastCheckAt ? esc(fmtDateTime(schedConfig.lastCheckAt)) : '还没跑过')}
              ${kv('现在到点', schedDue.length ? `<b>${schedDue.length} 篇</b>待发布` : '没有到点的草稿')}
            </div>
            ${
              schedDue.length
                ? `<ul class="sched-due">${schedDue
                    .slice(0, 6)
                    .map((p) => `<li><a href="#/editor/${encodeURIComponent(p.slug)}">${esc(p.title)}</a><span>${esc(p.pubDate)}</span></li>`)
                    .join('')}</ul>`
                : ''
            }
            <div class="row" style="margin-top:12px">
              <button class="btn btn--primary btn--sm" id="sched-save">${icons.save}<span>保存设置</span></button>
              <button class="btn btn--secondary btn--sm" id="sched-run">${icons.refresh}<span>现在检查一次</span></button>
              <span class="spacer"></span>
              <span class="field__hint" style="margin:0">手动检查会忽略开关与时间，直接把到点的草稿发出去。</span>
            </div>
            ${
              schedConfig.log?.length
                ? `<div class="sched-log">${schedConfig.log
                    .slice(0, 3)
                    .map(
                      (l) =>
                        `<p><span>${esc(fmtDateTime(l.at))}</span><span>${esc(l.note || '')}</span>${
                          l.published?.length ? `<em>${l.published.map((p) => esc(p.title)).join('、')}</em>` : ''
                        }</p>`,
                    )
                    .join('')}</div>`
                : ''
            }
          </section>
        </section>

        <section class="settings-pane" data-pane="local" hidden>
          <section class="card">
            <div class="card__head"><h2 class="card__title">运行时</h2><span class="card__meta">只读</span></div>
            <div class="kv">
              ${kv('Node', esc(runtime.node || '—'))}
              ${kv('Astro', `v${esc(runtime.astro || '—')}`)}
              ${kv('平台', `<code>${esc(runtime.platform || '—')}</code>`)}
              ${kv('端口', `后台 <code>${esc(runtime.ports?.admin ?? s.port ?? 4322)}</code> · dev <code>${esc(runtime.ports?.dev ?? 4321)}</code> · preview <code>${esc(runtime.ports?.preview ?? 4331)}</code>`)}
              ${kv('文章', `${fmtNum(runtime.posts || 0)} 篇（含草稿）`)}
              ${kv('媒体', `${fmtNum(runtime.media?.count || 0)} 个 · ${fmtBytes(runtime.media?.total || 0)}`)}
            </div>
          </section>

          <section class="card">
            <div class="card__head"><h2 class="card__title">数据文件</h2><span class="card__meta">data/</span></div>
            <div class="kv">
              ${(runtime.data || [])
                .map((f) =>
                  kv(
                    f.path.replace(/^data\//, ''),
                    f.exists
                      ? `${fmtBytes(f.size)} · ${timeAgo(f.modified)}`
                      : '<span class="tag tag--muted">还没有</span>',
                  ),
                )
                .join('')}
            </div>
            <div class="row" style="margin-top:12px">
              <button class="btn btn--secondary" id="set-export">${icons.download}<span>导出评论与阅读量</span></button>
              <span class="spacer"></span>
              <span class="field__hint">正文和媒体都在 git 里，导出只打包运行时数据。</span>
            </div>
          </section>

          <section class="card">
            <div class="card__head"><h2 class="card__title">账号</h2><span class="card__meta">只监听本机</span></div>
            <div class="kv">
              ${kv('账号', esc(state.user || '—'))}
              ${kv('监听', `<code>127.0.0.1:${esc(s.port || 4322)}</code>`)}
              ${kv('会话', '12 小时滑动过期')}
              ${kv('项目', `${esc(info.name || '—')} · v${esc(info.version || '—')}`)}
              ${kv('站点地址', `<a href="${esc(site)}" target="_blank" rel="noreferrer">${esc(info.siteUrl || '未设置')}</a>`)}
              ${kv('子路径', esc(info.base || '根目录'))}
            </div>
            <p class="field__hint" style="margin-top:12px">改密码：编辑 <code>.env</code> 的 <code>ADMIN_PASSWORD</code>（或换成 <code>ADMIN_PASSWORD_HASH</code>）后重启后台。</p>
          </section>

          <section class="card">
            <div class="card__head"><h2 class="card__title">快捷键</h2></div>
            <div class="kv">
              ${kv('保存文章', '<kbd>Ctrl</kbd> + <kbd>S</kbd>')}
              ${kv('命令面板 / 搜索', '<kbd>Ctrl</kbd> + <kbd>K</kbd>')}
              ${kv('收起 / 展开侧栏', '<kbd>Ctrl</kbd> + <kbd>B</kbd>')}
              ${kv('关闭弹层', '<kbd>Esc</kbd>')}
            </div>
          </section>

          <section class="card card--flat">
            <div class="card__head"><h2 class="card__title">数据在哪</h2></div>
            <p class="card__meta">
              文章就是 <code>src/content/blog/*.md</code>，媒体是 <code>public/media</code>，站点身份在 <code>src/data/site.json</code>，都在 git 里。后台不建数据库，也不复制一份内容，所以「后台改了站点没变」这种事故不会发生。
            </p>
          </section>
        </section>
      </div>
    </div>`;

  /* ---------------- 分区切换 ---------------- */
  const jumpPane = (id) => {
    $$('.settings-nav__item', root).forEach((el) => {
      const on = el.dataset.paneJump === id;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-current', on ? 'true' : 'false');
    });
    $$('.settings-pane', root).forEach((pane) => {
      pane.hidden = pane.dataset.pane !== id;
    });
    if (id === 'site') {
      requestAnimationFrame(() => {
        $$('.bar__fill', root).forEach((el) => (el.style.transform = `scaleX(${el.dataset.w})`));
      });
    }
  };
  $$('[data-pane-jump]', root).forEach((btn) => btn.addEventListener('click', () => jumpPane(btn.dataset.paneJump)));
  jumpPane('site');

  /* ---------------- 站点页面开关（即时保存） ---------------- */
  [
    ['#pf-page-archive', 'archive', '归档'],
    ['#pf-page-bookmarks', 'bookmarks', '收藏'],
  ].forEach(([sel, key, label]) => {
    $(sel).addEventListener('change', async (e) => {
      const box = e.currentTarget;
      box.disabled = true;
      try {
        await api.put('/api/profile', { pages: { [key]: box.checked } });
        toast(`${label}页入口${box.checked ? '已放进导航' : '已从导航撤下'}，重新构建后生效`);
      } catch (err) {
        box.checked = !box.checked;
        toast(err.message, 'error');
      } finally {
        box.disabled = false;
      }
    });
  });

  /* ---------------- 站点身份 ---------------- */

  $('#set-identity-save').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api.put('/api/profile', {
        site: {
          title: $('#set-title').value,
          tagline: $('#set-tagline').value,
          description: $('#set-desc').value,
        },
      });
      state.info = { ...state.info, ...res.profile.site, name: state.info?.name };
      toast('站点信息已保存，重新构建后前台生效');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------------- 外观：主题色（即时预览，防抖落盘） ---------------- */
  const stateLabel = $('#set-color-state');
  const setState = (text, kind = '') => {
    stateLabel.textContent = text;
    stateLabel.dataset.state = kind;
  };

  const paintRamp = (hex, syncText = true) => {
    const p = preview(hex);
    $('#set-ramp').innerHTML = `
      <span class="ramp__item" style="background:${p.base}"><b>主色</b></span>
      <span class="ramp__item" style="background:${p.hover}"><b>悬停</b></span>
      <span class="ramp__item" style="background:${p.pressed}"><b>按下</b></span>
      <span class="ramp__item ramp__item--tint" style="background:${p.tint}"><b>浅底</b></span>`;
    $('#set-color-hex').textContent = hex;
    $('#set-color-pick').value = hex;
    if (syncText) $('#set-color-text').value = hex;
    $$('#set-swatches .swatch').forEach((el) => el.classList.toggle('is-active', el.dataset.hex === hex));
  };

  /**
   * 预览走后台现算的 /assets/brand-theme.css?hex=：换掉自己的样式表就见效，
   * 和前台将来读 theme.json 拿到的是同一套色阶，不会「预览好看、线上不一样」。
   */
  const applyPreview = (hex, syncText = true) => {
    paintRamp(hex, syncText);
    const link = document.getElementById('brand-theme');
    if (link) link.setAttribute('href', `/assets/brand-theme.css?hex=${encodeURIComponent(hex)}`);
    document.documentElement.dataset.brand = hex;
  };

  const normalize = (value) => {
    const raw = String(value || '').trim().toLowerCase();
    const short = /^#?([0-9a-f]{3})$/.exec(raw);
    if (short) return `#${[...short[1]].map((c) => c + c).join('')}`;
    const full = /^#?([0-9a-f]{6})$/.exec(raw);
    return full ? `#${full[1]}` : '';
  };

  let chosen = current;
  let savedTimer = 0;
  let saveSeq = 0;

  const saveColor = async (hex) => {
    const seq = ++saveSeq;
    setState('正在应用…', 'busy');
    try {
      const res = await api.put('/api/profile', { themeColor: hex });
      if (seq !== saveSeq) return; // 后来又改了，这次的结果不算数
      chosen = res.profile.themeColor;
      applyPreview(chosen);
      setState('已保存 · 前台刷新即生效', 'ok');
      toast(`主题色 ${chosen} 已生效`);
    } catch (err) {
      if (seq !== saveSeq) return;
      setState('保存失败', 'error');
      toast(err.message, 'error');
    }
  };

  const queue = (hex, syncText = true) => {
    chosen = hex;
    applyPreview(hex, syncText);
    setState('正在应用…', 'busy');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => void saveColor(hex), 450);
  };

  $('#set-swatches').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hex]');
    if (!btn) return;
    queue(btn.dataset.hex);
  });

  $('#set-color-pick').addEventListener('input', (e) => queue(e.target.value));

  $('#set-color-text').addEventListener('input', (e) => {
    const hex = normalize(e.target.value);
    if (hex && hex !== chosen) queue(hex, false);
  });

  /* ---------------- 通知测试 ---------------- */
  $('#set-notify-test')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api.post('/api/owner/notify', {});
      toast(`已发到 ${res.channels?.join(' / ') || '通知通道'}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------------- 定时构建 ---------------- */
  $('#sched-save')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api.put('/api/scheduler', {
        enabled: $('#sched-enabled').checked,
        time: $('#sched-time').value || '08:00',
      });
      toast($('#sched-enabled').checked ? '已开启，每天到点自动检查' : '已关闭定时构建');
      state.cache.stats = null;
      await viewSettings(route, root);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });

  $('#sched-run')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api.post('/api/scheduler/run', {});
      if (res.skipped) toast(res.skipped);
      else if (res.published?.length) toast(`发布了 ${res.published.length} 篇，正在构建`);
      else toast('没有到点的草稿');
      await viewSettings(route, root);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });

  /* ---------------- 导出 ---------------- */
  $('#set-export').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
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

  /* ---------------- 外观：界面风格（选了就存，前台刷新即生效） ---------------- */
  const skinsBox = $('#set-skins');
  if (skinsBox) {
    skinsBox.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-skin]');
      if (!btn || btn.classList.contains('is-active') || btn.dataset.busy) return;
      btn.dataset.busy = '1';
      try {
        const res = await api.put('/api/design', { active: btn.dataset.skin });
        const active = res.active || btn.dataset.skin;
        $$('#set-skins .skin').forEach((el) => {
          const on = el.dataset.skin === active;
          el.classList.toggle('is-active', on);
          el.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const label = $('#set-skin-state');
        if (label) label.textContent = skinOf(active).name;
        const hint = $('#set-skin-hint');
        if (hint) hint.textContent = skinHint(active);
        toast(
          res.ready
            ? `已切换到 ${skinOf(active).name}，前台刷新即生效`
            : `${skinOf(active).name} 的接口已记住，样式待实现`,
        );
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        delete btn.dataset.busy;
      }
    });
  }

  /* ---------------- 外观：深浅色（只换眼前这套后台） ---------------- */
  root.querySelectorAll('[data-theme-set]').forEach((btn) =>
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeSet);
      root.querySelectorAll('[data-theme-set]').forEach((el) => {
        const active = el.dataset.themeSet === state.theme;
        el.classList.toggle('btn--primary', active);
        el.classList.toggle('btn--secondary', !active);
      });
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

/**
 * 草稿预览页的整份 HTML。
 *
 * 为什么要在这里拼：预览链接是发给别人的，对方打开时后台可能没登录、也不一定有
 * 后台那套 CSS。所以样式全部内联，只跟 Fluent 2 的排版规矩对齐 —— 正文 42rem、
 * 行高 1.75、标题 600 字重、代码块浅灰底，深浅色跟系统走。
 */
function buildPreviewHtml({ title, description = '', bodyHtml = '', slug = '', category = '', pubDate = '', words = 0 }) {
  const minutes = Math.max(1, Math.round(words / 350));
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>草稿预览 · ${esc(title)}</title>
<style>
  :root{
    color-scheme: light dark;
    --bg:#faf9f8; --surface:#ffffff; --fg:#242424; --fg2:#616161; --line:#e0e0e0;
    --brand:#0f6cbd; --code:#f5f5f5; --radius:8px;
    --font: "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;
  }
  @media (prefers-color-scheme: dark){
    :root{ --bg:#1b1a19; --surface:#242424; --fg:#f5f5f5; --fg2:#adadad; --line:#3d3d3d; --brand:#479ef5; --code:#2d2d2d; }
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font-family:var(--font);font-size:16px;line-height:1.75;-webkit-font-smoothing:antialiased}
  .bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:10px max(16px,calc((100vw - 46rem)/2));background:color-mix(in srgb, var(--surface) 88%, transparent);border-bottom:1px solid var(--line);backdrop-filter:blur(20px)}
  .badge{font-size:11px;font-weight:600;letter-spacing:.02em;padding:3px 8px;border-radius:999px;background:color-mix(in srgb, var(--brand) 14%, transparent);color:var(--brand);white-space:nowrap}
  .bar__title{font-size:13px;color:var(--fg2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bar__meta{margin-left:auto;font-size:11px;color:var(--fg2);white-space:nowrap}
  main{max-width:46rem;margin:0 auto;padding:40px 20px 72px}
  article h1{font-size:clamp(1.75rem,4vw,2.25rem);line-height:1.25;letter-spacing:-.02em;margin:0 0 12px;font-weight:600}
  .meta{display:flex;flex-wrap:wrap;gap:8px 14px;margin:0 0 28px;color:var(--fg2);font-size:13px}
  .meta span{display:inline-flex;align-items:center;gap:6px}
  article h2{font-size:1.375rem;margin:2em 0 .6em;font-weight:600;letter-spacing:-.01em}
  article h3{font-size:1.125rem;margin:1.6em 0 .5em;font-weight:600}
  article p{margin:0 0 1.1em}
  article a{color:var(--brand);text-decoration:underline;text-underline-offset:2px}
  article img{max-width:100%;height:auto;border-radius:var(--radius);border:1px solid var(--line)}
  article ul,article ol{margin:0 0 1.1em;padding-left:1.4em}
  article li{margin:.35em 0}
  article blockquote{margin:1.4em 0;padding:.2em 1em;border-left:3px solid color-mix(in srgb, var(--brand) 55%, transparent);color:var(--fg2)}
  article code{font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:.9em;background:var(--code);padding:.12em .35em;border-radius:4px}
  article pre{background:var(--code);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;overflow:auto;line-height:1.6}
  article pre code{background:none;padding:0;font-size:.85rem}
  article table{width:100%;border-collapse:collapse;margin:1.2em 0;font-size:.9375rem}
  article th,article td{border:1px solid var(--line);padding:.5em .7em;text-align:left}
  article th{background:var(--code);font-weight:600}
  article hr{border:0;border-top:1px solid var(--line);margin:2em 0}
  footer{max-width:46rem;margin:0 auto;padding:0 20px 56px;color:var(--fg2);font-size:12px}
</style>
</head>
<body>
<header class="bar">
  <span class="badge">草稿预览</span>
  <span class="bar__title">${esc(title)}</span>
  <span class="bar__meta">未发布 · 链接到期自动失效</span>
</header>
<main>
  <article>
    <h1>${esc(title)}</h1>
    <p class="meta">
      ${category ? `<span>${esc(category)}</span>` : ''}
      ${pubDate ? `<span>${esc(pubDate)}</span>` : ''}
      <span>约 ${minutes} 分钟</span>
      ${slug ? `<span>/posts/${esc(slug)}/</span>` : '<span>还没有 slug</span>'}
    </p>
    ${description ? `<p style="color:var(--fg2);margin-bottom:2em">${esc(description)}</p>` : ''}
    ${bodyHtml}
  </article>
</main>
<footer>这是 Pirrorism Blog 的临时预览页，不是正式发布的内容；排版以构建结果为准。</footer>
</body></html>`;
}

/* ============================== 顶栏与快捷键 ============================== */

$('#theme-toggle').addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
});

/* 登录页也能切深浅：还没进后台时不想被白屏晃眼 */
$('#login-theme')?.addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  const btn = $('#login-theme span:last-child');
  if (btn) btn.textContent = state.theme === 'dark' ? '切回浅色' : '切换深色';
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

// 顶栏搜索框现在只是命令面板的"门面"：点一下就打开面板，面板里才是真的全站搜索
$('#global-search').addEventListener('click', () => {
  openPalette();
  $('#global-search').blur();
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (palette) closePalette();
    else openPalette();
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

// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// 站点根地址：影响 RSS、canonical、og:url。
// 本地开发时无所谓；以后上线（GitHub Pages / 自定义域名）把这里改成真实地址即可。
// 注意：若仓库名不是 <用户名>.github.io，GitHub Pages 会把站点放在 /<仓库名>/ 子路径下，
// 这时除了改 site，还要取消下面 base 的注释。
const SITE_URL = 'https://example.com';

export default defineConfig({
  site: SITE_URL,

  // 关闭开发工具条：它固定在视口底部正中，正好压住播客的悬浮播放条。
  // 本地跑 dev 时就是拿来看页面的，不需要那排按钮。
  devToolbar: { enabled: false },

  // 所有页面 URL 以 / 结尾，生成目录式 index.html。
  // 好处：纯静态托管（GitHub Pages / Nginx）不用配 rewrite，链接不会多一次 301。
  // 对应地，站内链接统一由 src/lib/url.ts 生成，别手写。
  trailingSlash: 'always',

  // Astro 7 默认 compressHTML: 'jsx'，会吞掉行内元素之间的空格
  // （<span>a</span><em>b</em> → "ab"）。中文正文里中英混排很常见，
  // 这里用 HTML 感知的压缩，保留单个空格。
  compressHTML: true,

  // Markdown 代码高亮：Shiki 双主题，浅/深色由 CSS 变量切换（见 prose.css）
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      // false = 不直接输出颜色，而是输出 --shiki-light / --shiki-dark 变量，
      // 这样深浅色切换时不需要重新渲染页面。
      defaultColor: false,
      wrap: false,
    },
  },

  vite: {
    plugins: [tailwindcss()],

    // giscus 用 <link rel="stylesheet" crossorigin="anonymous"> 加载我们的主题 CSS。
    // 只要响应里没有 CORS 头，样式表就会「加载成功但一条规则都不生效」——
    // 本地调试时最难查的一类问题，所以 dev / preview 都显式放行。
    // 线上部署同理：托管方必须给 public/giscus/*.css 带上 Access-Control-Allow-Origin。
    server: {
      cors: true,
      headers: { 'Access-Control-Allow-Origin': '*' },
      watch: {
        // 评论服务每次发评论都会改写 data/comments.json，后台日志/状态也在这些目录里。
        // Vite 对未被模块引用的文件变更一律触发 full-reload，于是「发完评论页面自己刷新、
        // 提示和回位按钮全被冲掉」。这里把两个运行时目录排除掉，dev 下提交才是真实表现。
        ignored: ['**/data/**', '**/admin/.state.json', '**/admin/.cache/**'],
      },
    },
    preview: {
      cors: true,
      headers: { 'Access-Control-Allow-Origin': '*' },
    },

    build: {
      // Astro 7 用 Vite 8，CSS 压缩会按目标浏览器裁掉「多余」的厂商前缀。
      // Acrylic 依赖 -webkit-backdrop-filter（Safari），所以把目标压低一点，
      // 让前缀保留下来。
      cssTarget: ['chrome90', 'edge90', 'firefox90', 'safari15', 'ios15'],
    },
  },

  // —— 以后上线时取消注释 ——
  // 若仓库名不是 <用户名>.github.io，GitHub Pages 会把站点放在 /<仓库名>/ 子路径下，
  // 这时必须同时设置 base 和 site。
  // base: '/Pirrorism_Blog',
});

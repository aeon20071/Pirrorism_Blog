# Pirrorism Blog

A personal blog that runs on your own machine. **Astro 7 + Tailwind CSS 4** emit static HTML, the visual layer is written by hand against the **Fluent 2** tokens, and comments plus the writing backend are one Node process bound to `127.0.0.1`.

一个跑在自己电脑上的个人博客：**Astro 7 + Tailwind CSS 4** 输出纯静态 HTML，视觉按 **Fluent 2** 的官方 token 手写，评论和写作后台是同一台机器上的一个 Node 进程，只监听 `127.0.0.1`。

**Live demo / 在线演示：<https://aeon20071.github.io/Pirrorism_Blog/>** — static front end only; the admin and comments stay local. / 只含静态前台，后台与评论不在线上。

[![demo](https://img.shields.io/badge/demo-%E5%9C%A8%E7%BA%BF%E6%BC%94%E7%A4%BA-0f6cbd)](https://aeon20071.github.io/Pirrorism_Blog/)
[![release](https://img.shields.io/github/v/release/aeon20071/Pirrorism_Blog?label=release&color=0f6cbd)](https://github.com/aeon20071/Pirrorism_Blog/releases)
[![CI](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml/badge.svg)](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/aeon20071/Pirrorism_Blog?color=0f6cbd)](LICENSE)
[![astro](https://img.shields.io/badge/Astro-7-ff5d01?logo=astro&logoColor=white)](https://astro.build)
[![tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Fluent 2](https://img.shields.io/badge/design-Fluent_2-0f6cbd)](https://fluent2.microsoft.design/)

![Home: Mica background, brand-colored buttons, category bar, article cards](docs/screens/home-dark.webp)

## Why it is built this way / 为什么这么写

Three constraints shaped the code:

- **No front-end framework.** No React, Vue or Svelte anywhere. The lightbox, table of contents, podcast player, comments and search are a few dozen lines of vanilla script or a Web Component; page transitions use the browser's View Transition API instead of a client router.
- **No database, no third-party service.** Comments, likes, bookmarks, read counts, announcements and scheduled jobs all live in `data/*.json`. Backup means copying a folder. giscus would be less work, but then the data is not yours.
- **No component library.** Every component is written by hand, mapping colors, radii, shadows and type sizes straight onto Fluent 2 variables (`--colorBrandBackground`, `--borderRadiusXLarge`, `--shadow16`…). Light and dark share one token table.

三个约束决定了代码的形状：

- **不引前端框架。** 页面里没有 React / Vue / Svelte。灯箱、目录高亮、播客播放器、评论、搜索都是几十行原生脚本或 Web Component；换页动效用浏览器原生 View Transition，不引客户端路由。
- **不引数据库，也不引第三方服务。** 评论、点赞、收藏、阅读量、公告、定时任务全是 `data/*.json`，备份就是拷目录。评论换成 giscus 更省事，但数据就不在自己手里了。
- **不引组件库。** 组件全部手写，颜色 / 圆角 / 阴影 / 字号直接映射 Fluent 2 变量，明暗两套主题共用一张 token 表。

The price is the first month: every button needs its hover, pressed and disabled states defined by hand against the Fluent spec. What you get back is a site with no library fingerprints — change the brand color by editing one variable.

代价是前期慢：一个按钮的悬停、按下、禁用三种状态都得自己按 Fluent 的规范定。收益是整站没有组件库的影子，换品牌色改一个变量。

## What's in it / 有什么

**Visual / 视觉**

- Three material layers: Mica (base color, three faint glows, 3% noise), Acrylic (top bar, search, drawer — `backdrop-filter: blur(40px)`), and flat cards.
- Light and dark themes plus follow-system. Four design languages share one `--design-*` variable contract: Fluent 2 is implemented, Material 3 / One UI / Liquid Glass are hooked up but not built out.
- Festival themes switch colors and motifs on the day itself; the home page snows or rains. Snow piles up on the top edge of cards and only blows away if you scroll fast.
- All transitions — page change, search open/close, TOC marker, sort switch — sit in one layer, `src/styles/motion.css`, and switch off entirely under `prefers-reduced-motion`.

- 三层材质：Mica（底色 + 三层淡色光晕 + 3% 噪点）、Acrylic（顶栏、搜索、抽屉，`backdrop-filter: blur(40px)`）、实色卡片。
- 明暗主题 + 跟随系统；4 套设计语言共用一个 `--design-*` 变量契约（Fluent 2 已实现，Material 3 / One UI / Liquid Glass 留了接口）。
- 节日主题：到日子自动换配色与图案，首页下雪 / 下雨。雪会堆在卡片上沿，滚得快才会被风刮掉。
- 换页、搜索、目录、排序之间的过渡统一在 `src/styles/motion.css` 一层，`prefers-reduced-motion` 时全关。

**Content / 内容**

- Markdown via Content Collections, with series, categories, tags, archive and bookmarks.
- Two ranking routes: `/hot/` (most read) and `/talk/` (most discussed), each a separate static page.
- Pagefind search with a build-time index and no backend; RSS, subscribe page, sitemap and robots are hand-written endpoints.
- Prose details: captions, external-link icons, footnotes, copy button on code blocks, heading anchors, lightbox, reading progress, side TOC.
- PWA: installable, readable offline, `/offline/` as fallback.

- Markdown + Content Collections；系列、分类、标签、归档、收藏。
- 两条排序路由：`/hot/`（读得最多）和 `/talk/`（讨论最多），各自是独立静态页。
- Pagefind 站内搜索，构建期生成索引，没有后端；RSS、订阅页、sitemap、robots 都是自己写的端点。
- 正文细节：图注、外链图标、脚注、代码块复制、标题锚点、图片灯箱、阅读进度条、右侧目录。
- PWA：可安装、断网可读，`/offline/` 兜底。

**Interaction / 互动**

- Self-hosted comments: image captcha (5-minute TTL), review before publish, per-IP rate limiting, spam scoring, batch moderation from the admin.
- Likes, bookmarks and sharing (WeChat, Weibo, X, Telegram, Douban, copy link). The bookmarks page is read-only for visitors; writes are only accepted from the owner.
- Read counts deduplicate per IP per 6 hours — that is what ranks `/hot/`.

- 自建评论：图形验证码（5 分钟有效）、先审后发、按 IP 限流、垃圾判定，博主可在后台批量处理。
- 点赞、收藏、分享（微信 / 微博 / X / Telegram / 豆瓣 / 复制链接）。收藏页对访客只读，写操作只认本人。
- 阅读量按 IP + 6 小时去重，`/hot/` 的排序就靠它。

## The admin / 后台

Most personal blogs stop at a text editor. This one has a full admin: one Node process in `admin/`, built on `node:http`, no framework, no build step. It writes the same `data/*.json` files the static site reads at build time, and it can run `git` for you.

Sidebar is grouped by what you are doing, not by the order things were built:

| Group / 分组 | Pages / 页面 |
| --- | --- |
| Overview / 概览 | Dashboard, Analytics / 仪表盘、数据 |
| Content / 内容 | Posts, Comments, Taxonomy, Media / 文章、评论、分类与标签、媒体库 |
| Site / 站点 | Announcements, Links, Festivals, Profile / 公告、友链、节日、个人 |
| Maintenance / 维护 | Health, Publish, Settings / 内容体检、构建与发布、设置 |

- **Dashboard** — post and word counts, media weight, a 28-week writing heatmap, category split, recent edits, and the health score, all in one screen.
- **Editor** — writes Markdown directly, uploads media inline, shows per-post read counts and revision history (`git log -p` per file) with one-click restore.
- **Media library** — upload, replace, search, compress and convert to WebP in three widths (`sharp`), audio and video in the same grid.
- **Content health** — dead links, images missing alt text, excerpts over 120 characters, duplicate titles, orphan posts. One scan for the whole site, one score, a filterable list.
- **Comments** — captcha, IP rate limit, pending queue, batch approve or reject.
- **Publish** — runs the build and the `git` commands from the browser; scheduled posts are picked up by the scheduled build.
- **Drafts** — tokenized preview links so someone else can read the layout before it goes out.

多数个人博客到了文本编辑器就停了。这里的后台是完整的一套：`admin/` 下一个 Node 进程，只依赖 `node:http`，没有框架也没有构建步骤。它读写的就是静态站构建时读的那批 `data/*.json`，还能替你跑 `git`。

- **仪表盘**：文章数、字数、媒体占用、近 28 周写作热力图、分类分布、最近编辑、内容体检分，一屏看完。
- **编辑器**：直接写 Markdown，行内上传媒体，显示每篇阅读量与修订历史（`git log -p` 逐篇），可一键还原到某版。
- **媒体库**：上传、替换、搜索，压缩并转 WebP、裁三档宽度（`sharp`），音频和视频在同一套网格里。
- **内容体检**：死链、图片缺 alt、摘要超 120 字、标题重复、孤岛文章。一次扫全站，一个分数，一份可筛选的清单。
- **评论**：图形验证码、IP 限流、待审队列，可批量通过或驳回。
- **构建与发布**：在浏览器里跑构建和 `git` 命令；到点的计划文章会被定时构建捡起来。
- **草稿**：生成带 token 的预览链接，发给别人先看排版。

![Admin dashboard: writing heatmap, category split, health card](docs/screens/admin-dashboard.webp)

![Media library: type filter, per-file actions, audio and video in the same grid](docs/screens/admin-media.webp)

![Post page: series progress, tags, bookmark and share, cover](docs/screens/post-dark.webp)

## Stack / 技术栈

| Part / 部分 | Choice / 选型 |
| --- | --- |
| Static framework / 静态框架 | Astro 7 (Content Collections, Shiki, hand-written endpoints) |
| Styling / 样式 | Tailwind CSS 4 + one Fluent 2 token table |
| Search / 搜索 | Pagefind 1.6 (build-time index) |
| Audio & video / 音视频 | Video.js 10 (`@videojs/html` Web Components), self-drawn podcast card |
| Comments & admin / 评论与后台 | Plain Node `http` (`admin/`), state in `data/*.json` |
| Launcher / 启动器 | WinUI 3 (.NET 8 + Windows App SDK) |
| Build time / 构建期 | `sharp` (WebP, multiple widths, social card rasterization), `scripts/*.mjs` for theme and festival config |

Three runtime dependencies in total: `astro`, `@videojs/html`, `qrcode-generator`.

运行期依赖只有 3 个：`astro`、`@videojs/html`、`qrcode-generator`。

## Worth stealing / 可以直接抄的部分

These parts have nothing to do with this blog's content and are useful on their own:

- `src/styles/fluent-tokens.css` — Fluent 2 tokens, light and dark, official variable names.
- `src/styles/motion.css` — cross-page transitions, sliding nav indicator, search open/close in one CSS layer.
- `admin/lib/` — captcha, IP rate limiting, comment queue, `sharp` image pipeline, all framework-free Node.
- `data/*.json` read/write with concurrency handling — how not to corrupt one state file when several processes write it.

这几块和本站业务无关，单独拿走也有用：token 表、动效层、后台的原生 Node 工具库，以及没有数据库时多进程写同一份状态文件怎么不打架。

## Run it / 跑起来

Needs Node ≥ 22.23.4 and npm ≥ 9.6.5. / 需要 Node ≥ 22.23.4、npm ≥ 9.6.5。

```bash
npm install
npx astro sync
npm run dev          # http://127.0.0.1:4321
```

Comments and the admin are a second process. / 想要评论和后台，另开一个终端：

```bash
cp .env.example .env # PUBLIC_COMMENTS_API points at the admin process
npm run admin        # http://127.0.0.1:4322
```

Open both the site and the admin on `127.0.0.1` — `localhost` and `127.0.0.1` are different origins to the browser, so cookies do not carry over.

前台和后台都用 `127.0.0.1` 打开，两边的 cookie 才算同一个站点。页脚会自动出现「后台管理」入口；线上构建时把 `PUBLIC_ADMIN_URL` 置空，这个入口就不渲染。

Full setup, how to debug each module on its own, writing conventions and what to change before going public: **[docs/HANDBOOK.md](docs/HANDBOOK.md)**.

完整的初始化、每个模块怎么单独调试、写文章的约定、上线前要改什么，见 **[docs/HANDBOOK.md](docs/HANDBOOK.md)**。

To deploy under a sub-path (e.g. `https://<user>.github.io/<repo>/`), build with `SITE_URL=https://<user>.github.io` and `BASE_PATH=/<repo>/`, then publish `dist/`. The repo ships `.github/workflows/pages.yml`: push to main and it builds and deploys to Pages.

要部署到子路径，构建时给两个环境变量 `SITE_URL` 与 `BASE_PATH`，然后发布 `dist/`；仓库自带 Pages 工作流，push 到 main 就自动发布。

## Layout / 目录

```
src/
  components/   components / 组件
  layouts/      Base, Post / 布局
  pages/        routes, incl. rss, sitemap, robots / 路由
  content/      Markdown posts / 文章
  styles/       tokens, module styles, motion.css / 样式
admin/          admin: server.mjs + lib/ + ui/ / 后台
data/           JSON state (comments, read counts, bookmarks) / JSON 状态
scripts/        build-time scripts (theme, festival, design, media) / 构建期脚本
launcher/       WinUI 3 launcher source / 启动器源码
docs/           handbook and screenshots / 手册与截图
```

## Status / 状态

The front end is deployed to GitHub Pages under a sub-path. `SITE_URL` and `BASE_PATH` are injected at build time, and `src/lib/url.ts` adds the prefix to every internal link, image and `srcset`. The admin and comments stay local — the demo has no backend, so comments, bookmarks and read counts degrade gracefully.

前台已部署在 GitHub Pages 的子路径下，构建时注入 `SITE_URL` 与 `BASE_PATH`，站内链接、图片和 `srcset` 统一由 `src/lib/url.ts` 补前缀。后台与评论仍只在本机跑，别往外暴露；线上只有静态页面，评论、收藏、阅读量按「无后台」降级。

<p align="center"><img src="docs/screens/mobile-dark.webp" width="300" alt="Mobile home: drawer nav, category bar, article cards"></p>

## Docs / 文档

- [docs/HANDBOOK.md](docs/HANDBOOK.md) — full handbook / 完整手册
- [CHANGELOG.md](CHANGELOG.md) — what changed in each release / 每个版本改了什么
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

## License / 许可

Code is MIT. Posts and images belong to the author.

代码 MIT；文章与图片版权归作者。

If the way this puts Fluent 2 into plain CSS is useful to you, a star is the best feedback.

如果这套把 Fluent 2 落到 CSS 的做法对你有用，Star 是最好的反馈。

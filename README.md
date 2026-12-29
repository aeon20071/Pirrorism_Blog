# Pirrorism Blog

一个跑在自己电脑上的个人博客：**Astro 7 + Tailwind CSS 4** 输出纯静态 HTML，视觉按 **Fluent 2** 的官方 token 手写，评论和写作后台是同一台机器上的一个 Node 进程，只监听 `127.0.0.1`。

**在线演示：<https://aeon20071.github.io/Pirrorism_Blog/>** —— 只含静态前台，后台与评论不在线上。

[![demo](https://img.shields.io/badge/demo-%E5%9C%A8%E7%BA%BF%E6%BC%94%E7%A4%BA-0f6cbd)](https://aeon20071.github.io/Pirrorism_Blog/)
[![release](https://img.shields.io/github/v/release/aeon20071/Pirrorism_Blog?label=release&color=0f6cbd)](https://github.com/aeon20071/Pirrorism_Blog/releases)
[![CI](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml/badge.svg)](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/aeon20071/Pirrorism_Blog?color=0f6cbd)](LICENSE)
[![astro](https://img.shields.io/badge/Astro-7-ff5d01?logo=astro&logoColor=white)](https://astro.build)
[![tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Fluent 2](https://img.shields.io/badge/design-Fluent_2-0f6cbd)](https://fluent2.microsoft.design/)

![首页：Mica 背景、品牌色按钮、分类筛选条与文章卡](docs/screens/home-dark.webp)

## 为什么这么写

三个约束决定了代码的形状：

- **不引前端框架。** 页面里没有 React / Vue / Svelte。灯箱、目录高亮、播客播放器、评论、搜索都是几十行原生脚本或 Web Component；换页动效用浏览器原生 View Transition，不引客户端路由。
- **不引数据库，也不引第三方服务。** 评论、点赞、收藏、阅读量、公告、定时任务全是 `data/*.json`，备份就是拷目录。评论换成 giscus 更省事，但数据就不在自己手里了。
- **不引组件库。** 组件全部手写，颜色 / 圆角 / 阴影 / 字号直接映射 Fluent 2 变量（`--colorBrandBackground`、`--borderRadiusXLarge`、`--shadow16`…），明暗两套主题共用一张 token 表。

代价是前期慢：一个按钮的悬停、按下、禁用三种状态都得自己按 Fluent 的规范定。收益是整站没有组件库的影子，换品牌色改一个变量。

## 有什么

**视觉**

- 三层材质：Mica（底色 + 三层淡色光晕 + 3% 噪点）、Acrylic（顶栏、搜索、抽屉，`backdrop-filter: blur(40px)`）、实色卡片。
- 明暗主题 + 跟随系统；4 套设计语言共用一个 `--design-*` 变量契约（Fluent 2 已实现，Material 3 / One UI / Liquid Glass 留了接口）。
- 节日主题：到日子自动换配色与图案，首页下雪 / 下雨。雪会堆在卡片上沿，滚得快才会被风刮掉。
- 换页、搜索、目录、排序之间的过渡统一在 `src/styles/motion.css` 一层，`prefers-reduced-motion` 时全关。

**内容**

- Markdown + Content Collections；系列、分类、标签、归档、收藏。
- 两条排序路由：`/hot/`（读得最多）和 `/talk/`（讨论最多），各自是独立静态页。
- Pagefind 站内搜索，构建期生成索引，没有后端；RSS、订阅页、sitemap、robots 都是自己写的端点。
- 正文细节：图注、外链图标、脚注、代码块复制、标题锚点、图片灯箱、阅读进度条、右侧目录。
- PWA：可安装、断网可读，`/offline/` 兜底。

**互动**

- 自建评论：图形验证码（5 分钟有效）、先审后发、按 IP 限流、垃圾判定，博主可在后台批量处理。
- 点赞、收藏、分享（微信 / 微博 / X / Telegram / 豆瓣 / 复制链接）。收藏页对访客只读，写操作只认本人。
- 阅读量按 IP + 6 小时去重，`/hot/` 的排序就靠它。

**后台**（`admin/`，13 个模块）

仪表盘（写作热力图、最近编辑、内容体检分）、数据、文章、评论、分类与标签、媒体库、公告、友链、节日、个人、内容体检、构建与发布、设置。

- 编辑器直接写 Markdown，能传媒体、看阅读量。
- 媒体管线：压缩、转 WebP、裁多尺寸。
- 构建与发布能跑 `git`、看每篇的 `git log -p`、一键回滚到某个版本。
- 内容体检一次扫全站：死链、图片缺 alt、摘要超长、标题重复、孤岛文章。
- 草稿可以生成带 token 的预览链接，发给别人看排版；到点的计划文章会被定时构建捡起来。

![文章页：系列进度、标签、收藏与分享、封面](docs/screens/post-dark.webp)

## 技术栈

| 部分 | 选型 |
| --- | --- |
| 静态框架 | Astro 7（Content Collections、Shiki 高亮、端点自己写） |
| 样式 | Tailwind CSS 4 + 一份 Fluent 2 token 表 |
| 搜索 | Pagefind 1.6（构建期索引） |
| 音视频 | Video.js 10（`@videojs/html` Web Components），播客用自绘播放卡 |
| 评论 / 后台 | 原生 Node `http`（`admin/`），状态存 `data/*.json` |
| 启动器 | WinUI 3（.NET 8 + Windows App SDK） |
| 构建期 | `sharp`（WebP、多尺寸、分享卡光栅化）、`scripts/*.mjs` 生成主题与节日配置 |

运行期依赖只有 3 个：`astro`、`@videojs/html`、`qrcode-generator`。

## 可以直接抄的部分

这几块和本站业务无关，单独拿走也有用：

- `src/styles/fluent-tokens.css`：Fluent 2 的 token 表，明暗两套，变量名与官方一致。
- `src/styles/motion.css`：跨页过渡、导航指示条滑动、搜索开合，一层 CSS 加少量 JS。
- `admin/lib/`：原生 Node 的图形验证码、IP 限流、评论审核队列、`sharp` 图片管线，没有框架依赖。
- `data/*.json` 的读写与并发处理：没有数据库时，多进程写同一份状态文件怎么不打架。

## 跑起来

需要 Node ≥ 22.23.4、npm ≥ 9.6.5。

```bash
npm install
npx astro sync
npm run dev          # http://localhost:4321
```

想要评论和后台，另开一个终端：

```bash
cp .env.example .env # PUBLIC_COMMENTS_API 指向后台，可选
npm run admin        # http://127.0.0.1:4322
```

前台和后台都用 `127.0.0.1` 打开，两边的 cookie 才算同一个站点。

完整的初始化、每个模块怎么单独调试、写文章的约定、上线前要改什么，见 **[docs/HANDBOOK.md](docs/HANDBOOK.md)**。

要部署到子路径（例如 `https://<user>.github.io/<repo>/`），构建时给两个环境变量：`SITE_URL=https://<user>.github.io`、`BASE_PATH=/<repo>/`，然后发布 `dist/`。仓库自带 `.github/workflows/pages.yml`，push 到 main 就自动构建并发布到 Pages。

## 目录

```
src/
  components/   组件
  layouts/      Base / Post
  pages/        路由（含 rss、sitemap、robots 端点）
  content/      Markdown 文章
  styles/       token、模块样式、motion.css
admin/          后台：server.mjs + lib/ + ui/
data/           JSON 状态（评论、阅读量、收藏…）
scripts/        构建期脚本（主题 / 节日 / 设计 / 媒体）
launcher/       WinUI 3 启动器源码
docs/           手册与截图
```

## 状态

前台已部署在 GitHub Pages 的子路径下（[在线演示](https://aeon20071.github.io/Pirrorism_Blog/)），构建时注入 `SITE_URL` 与 `BASE_PATH`，站内链接、图片和 `srcset` 统一由 `src/lib/url.ts` 补前缀。后台与评论仍只在本机跑，别往外暴露；线上只有静态页面，评论、收藏、阅读量按“无后台”降级。

<p align="center"><img src="docs/screens/mobile-dark.webp" width="300" alt="移动端首页：抽屉导航、分类条、文章卡"></p>

## 文档

- [docs/HANDBOOK.md](docs/HANDBOOK.md)：完整手册
- [CHANGELOG.md](CHANGELOG.md)：每个版本改了什么
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

## 许可

代码 MIT；文章与图片版权归作者。

如果这套把 Fluent 2 落到 CSS 的做法对你有用，Star 是最好的反馈。

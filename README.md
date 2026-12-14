# Pirrorism Blog

基于 **Astro + Tailwind CSS** 的个人博客，视觉遵循 [Fluent 2 Design System](https://fluent2.microsoft.design/)。

| 模块 | 选型 | 说明 |
| --- | --- | --- |
| 静态框架 | Astro 7 | Content Collections 管理 Markdown 文章 |
| 样式 | Tailwind CSS 4 | 通过 `@tailwindcss/vite` 接入，token 映射 Fluent 2 官方变量 |
| 站内搜索 | Pagefind 1.6 | 构建后生成纯静态索引，无后端 |
| 音视频 | Video.js 10（`@videojs/html`） | Web Components 实现，不依赖 UI 框架 |
| 评论 | Giscus | 基于 GitHub Discussions，不自建用户系统 |

没有引入其他插件：RSS 用 Astro 自带 API 路由实现，代码高亮用 Astro 内置的 Shiki，目录来自 `render()` 返回的 headings。

---

## 一、环境要求

- **Node.js ≥ 22.23.4**（Astro 7 的硬性要求）
- **npm ≥ 9.6.5**
- Git

```bash
node -v   # 确认版本
```

## 二、初始化步骤

> 当前目录已经是初始化完成的状态。下面是从零复现的完整过程，换机器或重建时照做即可。

### 1. 建目录并初始化

```bash
mkdir Pirrorism_Blog && cd Pirrorism_Blog
git init
```

### 2. 写 `package.json`

依赖只有 6 个，版本如下：

```json
{
  "name": "pirrorism-blog",
  "type": "module",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "astro dev",
    "start": "astro dev",
    "build": "astro build && npm run index",
    "index": "pagefind --site dist",
    "preview": "astro preview",
    "check": "astro check",
    "astro": "astro"
  },
  "dependencies": {
    "@videojs/html": "^10.9.0",
    "astro": "^7.5.1"
  },
  "devDependencies": {
    "@astrojs/check": "^0.9.12",
    "@tailwindcss/vite": "^4.3.5",
    "pagefind": "^1.6.0",
    "tailwindcss": "^4.3.5",
    "typescript": "~5.9.3"
  }
}
```

> `typescript` 锁在 5.x：`@astrojs/check` 的 peerDependency 只支持 `^5 || ^6`。

### 3. 安装依赖

```bash
npm install
```

### 4. 同步类型

```bash
npx astro sync
```

生成 `.astro/types.d.ts` 和内容集合的类型，编辑器才有补全。

### 5. 配置 Giscus（可选）

```bash
cp .env.example .env
```

打开 <https://giscus.app>，填入仓库（需公开 + 开启 Discussions + 装好 giscus App），
把生成代码里的四个 `data-*` 值填进 `.env`：

```ini
PUBLIC_GISCUS_REPO=你的用户名/仓库名
PUBLIC_GISCUS_REPO_ID=R_kgDOxxxxxxxx
PUBLIC_GISCUS_CATEGORY=Announcements
PUBLIC_GISCUS_CATEGORY_ID=DIC_kwDOxxxxxxxx
```

没配也不影响其他功能，文章页会显示一张「评论还没接入」的提示卡。

### 6. 启动

```bash
npm run dev
```

浏览器打开 <http://localhost:4321>。

### 一键启动脚本

项目根目录有 `start-blog.bat`，**双击即可**，不用记命令。菜单里有四个选项：

| 选项 | 作用 |
| --- | --- |
| `1` | 启动开发服务器（自动开浏览器） |
| `2` | 构建 + 预览（自动开浏览器，搜索可用） |
| `3` | 在 VS Code 中打开项目 |
| `4` | 在 IntelliJ IDEA 中打开项目 |

脚本会自己定位所在目录、首次运行自动 `npm install`、检查 Node 是否安装。

> **改这个脚本时注意**：文件必须是 **纯 ASCII + CRLF 换行 + 无 BOM**。
> Windows 的 `cmd.exe` 按控制台代码页（本机是 936 / GBK）读取 `.bat`，
> 里面写中文或用 LF 换行都会导致乱码和语法错误。

---

## 三、命令速查

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发，改文件自动热更新。**搜索不可用**（索引只在构建后存在） |
| `npm run build` | 生产构建 + 生成 Pagefind 索引，产物在 `dist/` |
| `npm run index` | 单独重建 Pagefind 索引（`dist/` 已存在时用） |
| `npm run preview` | 本地预览 `dist/`，**搜索可用**，最接近线上效果 |
| `npm run check` | 类型检查（`.astro` + `.ts`），改完代码提交前跑一下 |
| `npx astro sync` | 改了 `content.config.ts` 之后重新生成类型 |
| `npm run version:check` | 校验当前版本号是否符合规则 |
| `npm run version:patch` | 修订号 +1（`0.1.0` → `0.1.1`） |
| `npm run version:minor` | 次版本号 +1（`0.1.1` → `0.2.0`） |

**要测搜索，必须走 `npm run build && npm run preview`。** 这是 Pagefind 的工作方式决定的：索引是构建期产物。

---

## 版本号规则

版本号写在 `package.json` 的 `version` 字段，从 `0.1.0` 开始。

**正式上线前，版本号不得超过 `0.99.999`。**

| 段 | 含义 | 什么时候加 | 上限 |
| --- | --- | --- | --- |
| 主版本 | 正式上线后的大版本 | 预上线阶段**恒为 0**，不允许改 | `0` |
| 次版本 | 新功能、结构调整 | 加了新页面/组件、改了数据结构 | `99` |
| 修订号 | 修复、文档、样式微调 | 修 bug、改文案、调样式 | `999` |

也就是说可用区间是 `0.0.0` ~ `0.99.999`，最多 99×1000 ≈ 10 万个版本。

### 怎么用

```bash
npm run version:check                    # 只校验，不改文件
npm run version:patch -- --dry-run       # 先看结果，不写文件
npm run version:patch -- --commit --tag  # 改版本号 + 提交 + 打 tag
git push origin main --follow-tags       # 确认无误后自己推
```

完整参数见 `scripts/version.mjs` 文件头注释。脚本是零依赖的，只用 Node 内置模块。

### 脚本会拦掉什么

- 格式不对（`0.1`、`abc`）→ 报错
- 版本号没有递增（回退或重复）→ 报错
- 主版本号非 0（`1.0.0`）→ 报错，提示加 `--allow-release`
- 次版本号 > 99 或修订号 > 999 → 报错
- 整体超过 `0.99.999` → 报错

### 正式上线

上线当天，用 `--allow-release` 突破上限：

```bash
node scripts/version.mjs 1.0.0 --allow-release --commit --tag
```

---

## 四、各部分怎么单独调试

### 文章 / 内容集合

- 改 schema：编辑 `src/content.config.ts`，然后 `npx astro sync`。schema 不匹配时 `npm run dev` 会直接报错并指出文件和字段。
- 草稿：`frontmatter` 里 `draft: true`。`npm run dev` 可见，`npm run build` 自动隐藏。
- 调试某个页面：`npm run dev` 后直接访问 `/posts/<文件名>/`、`/categories/<分类>/`、`/tags/<标签>/`。
- 新增文章：在 `src/content/blog/` 下新建 `.md`，无需重启。

### 样式 / 设计系统

样式分四层，逐层定位：

| 文件 | 内容 |
| --- | --- |
| `src/styles/fluent-tokens.css` | Fluent 2 官方原始 token（459 个，浅/深两套），**不要手改** |
| `src/styles/theme.css` | 语义映射（`@theme inline`）+ 中文字体回退 + 换品牌色的注释模板 |
| `src/styles/base.css` | 页面基础样式、Acrylic / Mica 材质 |
| `src/styles/prose.css` | Markdown 正文排版、Shiki 双主题配色、入场动画 |

**正文排版基准**：`fluent2.microsoft.design/color` 文章区的实际计算样式（Chrome 实测，非目测）。关键尺度：

| 元素 | 官网 | 对应 token |
| --- | --- | --- |
| 正文 | 20px / 28px | `--fontSizeBase500` |
| 段落间距 | 下 40px | `--spacing-article` |
| h2 | 32px / 40px，上下 40px，无下划线 | `--fontSizeHero800` |
| h3 | 24px / 32px，下 24px | `--fontSizeBase600` |
| h1 | 68px / 92px，字距 -0.04em | `--fontSizeHero1000` |
| 列表 | 16px / 21px，次要前景色 | `--fontSizeBase400` |
| `hr` 章节分隔 | 上下 40px | `--spacing-article` |

标签、引用、表格、代码块是 Fluent 卡片风格（圆角 + 悬浮阴影），标题锚点悬停淡入；入场动画走 Fluent 的 `--curveDecelerateMid`，`prefers-reduced-motion` 下自动关闭。

> **踩过的坑**：Fluent 官方 spacing token 叫 `--spacingHorizontalXL`，语义映射叫 `--spacing-xl`。早期版本写成 `--spacingXL`（不存在），导致声明整条失效、间距全丢。现在所有 token 引用都经过校验，新增样式时注意命名。

- 想看某个工具类对应哪个官方 token：查 `theme.css` 里的映射表。
- 想调 Acrylic 模糊强度 / Mica 光晕颜色：改 `base.css` 里的 `.acrylic` / `.mica-backdrop`。
- 调试主题：浏览器控制台执行 `document.documentElement.classList.toggle('dark')`，立刻看到深色效果；
  `localStorage.setItem('theme','light')` 可以固定主题（刷新后生效）。
- 查 token 数值：打开 DevTools → 元素 → `:root` 的计算样式，所有 `--colorNeutral*` 都在那里。

### 搜索（Pagefind）

- 索引范围：只有带 `data-pagefind-body` 的元素（文章详情页的 `<article>`）。导航、页脚、评论不会被索引。
- 改索引范围：给要排除的元素加 `data-pagefind-ignore`（页头/页脚/搜索弹窗/目录已经加了）。
- 单独重建索引：`npm run build` 之后改了点内容，只跑 `npm run index` 更快。
- 看索引内容：`dist/pagefind/` 下是索引文件；`dist/pagefind/pagefind-entry.json` 记录了页面数。
- 调试 UI：`src/components/SearchDialog.astro`。快捷键 `Ctrl/Cmd + K`。
- 中文分词：Pagefind 1.6 的 extended 版用 ICU4X 分词，索引端和浏览器端（`Intl.Segmenter`）策略对齐，中文搜索可直接用。

### 音视频（Video.js 10）

- 播放器封装：`src/components/media/VideoPlayer.astro`、`AudioPlayer.astro`。
- 依赖：`@videojs/html`。**注意 Video.js 10 的播放器不在 `video.js` 这个包里** —— 那个包只放 v8 兼容垫片，装了也没有播放器。HTML / Web Components 场景要装 `@videojs/html`。
- 皮肤用的是 **Neutral**：官方文档明确说「要套自己的品牌设计系统时从 Neutral 开始」，它把配色 / 字体 / 圆角开放成 CSS 自定义属性，正好对接 Fluent 2 token。
- 主题映射：`src/styles/player.css` 的 `.videojs-player`，只映射官方公开的设置项，不依赖皮肤内部类名，升级 `@videojs/html` 不会破版。
- 封面要挂在 `<video-player poster>` 上；挂在 `<video poster>` 上皮肤读不到（只影响浏览器原生封面）。
- 调试：播放器是自定义元素 + Shadow DOM，DevTools 里勾上「Show user agent shadow DOM」才能看到皮肤内部。
- 换播放器：只改这两个文件，文章 frontmatter 的 `attachments` 结构不用动。

### 评论（Giscus）

- 配置在 `src/config.ts`，值来自 `.env`。
- 主题同步：`Giscus.astro` 监听 `themechange` 事件，用 `postMessage` 通知 giscus 的 iframe。
- 调试：控制台看 `document.querySelector('iframe.giscus-frame')` 是否存在；不存在说明脚本没加载（检查 `.env` 和网络）。

### 主题切换

- 初始主题：`<head>` 里的内联脚本（`BaseLayout.astro`）读 `localStorage` → 兜底 `prefers-color-scheme`，在首屏绘制前执行，不会闪白。
- 切换逻辑：`src/components/ThemeToggle.astro`，切换后派发 `window` 的 `themechange` 事件。

---

## 五、写文章

在 `src/content/blog/` 新建 `.md`：

```markdown
---
title: 标题
description: 摘要，用于列表卡片、SEO、RSS
cover: /media/images/cover.svg      # 可选，封面图
coverAlt: 封面图描述                 # 可选
category: 技术                       # 单个分类
tags: [Astro, Tailwind CSS]          # 可多个
pubDate: 2026-12-14
updatedDate: 2026-12-15              # 可选
draft: false                         # 可选，true = 草稿
toc: true                            # 可选，是否显示目录
attachments:                         # 可选，文末资源附件
  - type: video                      # image | audio | video | file
    src: /media/video/demo.mp4
    title: 演示视频
    poster: /media/images/poster.svg
    size: 2.3 MB
    note: 1280×720
---

正文…
```

**注意**：`description` 里如果出现 `冒号 + 空格`，整个值要用引号包起来（YAML 语法），否则构建会报解析错误。

### 在正文里内嵌媒体

图片用标准 Markdown 语法：

```markdown
![描述](/media/images/demo.svg)
```

音视频直接写原生标签，样式由 `prose.css` 统一处理：

```html
<video src="/media/video/demo.mp4" poster="/media/images/poster.svg" controls></video>
<audio src="/media/audio/demo.mp3" controls></audio>
```

站内链接建议写相对路径（如 `../other-post/`），这样以后部署到子路径也不会失效。

---

## 六、媒体资源

所有资源放在 `public/media/`，按类型分目录，**暂不接入对象存储**：

```text
public/media/
├── images/   封面、插图、poster
├── video/    mp4 / webm
├── audio/    mp3 / m4a
└── files/    任意格式的下载文件
```

frontmatter 里写根路径（`/media/...`），组件会用 `asset()` 自动补 `base`。

当前仓库里的 `demo.mp4` / `demo.mp3` / `sample.pdf` / `*.svg` 都是演示用的占位资源，可以直接删掉。

### 以后扩展成独立的资源分享板块

现有结构已经留好口子：

1. `attachments` 的 schema 集中在 `src/content.config.ts`，加字段只改一处
2. 类型分发集中在 `src/components/media/AttachmentList.astro`，加新类型加一个分支 + 一个组件
3. 想做独立页面：新建内容集合 `src/content/resources/`（在 `content.config.ts` 里加一个 `defineCollection`），
   新建 `src/pages/resources/[...id].astro`，复用 `media/` 下现有组件

---

## 七、设计系统

### token 来源

`src/styles/fluent-tokens.css` 是从官方包 `@fluentui/tokens@1.0.0-alpha.25` 的 `webLightTheme` / `webDarkTheme`
全量导出的（459 个 token），命名保持官方 camelCase。重新导出方式：

```bash
npm pack @fluentui/tokens && tar -xzf fluentui-tokens-*.tgz
# 用 node 读取 package/lib/index.js 的 webLightTheme / webDarkTheme，写成 :root / .dark 两个块
```

### 常用映射

| 工具类 | 官方 token |
| --- | --- |
| `bg-canvas` / `bg-layer` / `bg-card` | `--colorNeutralBackground1/2` / `--colorNeutralCardBackground` |
| `text-fg1` / `text-fg2` / `text-fg3` | `--colorNeutralForeground1/2/3` |
| `border-stroke1` / `border-stroke-subtle` | `--colorNeutralStroke1` / `--colorNeutralStrokeSubtle` |
| `bg-brand` / `text-fg-brand` | `--colorBrandBackground` / `--colorBrandForeground1` |
| `rounded-sm/md/lg/xl/2xl/3xl` | `--borderRadiusSmall…3XLarge`（2/4/6/8/12/16px） |
| `shadow-2/4/8/16/28/64` | `--shadow2…64` |
| `text-caption1` / `text-body1` / `text-title1` | Fluent 2 Typography Ramp |
| `p-xs` / `p-s` / `p-m` / `p-l` / `p-xl` / `p-xxl` | `--spacingHorizontalXS…XXL`（4/8/12/16/20/24px） |

### 换品牌色

Fluent 2 默认品牌色是 `#0f6cbd` 蓝。品牌色是主题级变量，换色要整组覆盖，
在 `src/styles/theme.css` 末尾有注释模板。

---

## 八、以后上线

1. `astro.config.mjs` 里改 `site` 为真实域名
2. 如果仓库名不是 `<用户名>.github.io`，GitHub Pages 会把站点放在 `/<仓库名>/` 子路径下：
   取消 `base` 的注释并填上仓库名。站内链接都由 `src/lib/url.ts` 生成，不用全站搜替换。
3. 部署：GitHub Actions 里跑 `npm ci && npm run build`，把 `dist/` 发布到 Pages。
   需要时我可以补一份 workflow。

---

## 九、目录结构

```text
Pirrorism_Blog/
├── astro.config.mjs          站点配置（site / trailingSlash / Shiki / Vite）
├── package.json
├── tsconfig.json             继承 astro/tsconfigs/strict，@/* → src/*
├── .env.example              Giscus 配置模板
├── public/
│   ├── favicon.svg
│   └── media/                图片 / 音频 / 视频 / 附件
└── src/
    ├── config.ts             站点信息、导航、Giscus 配置
    ├── content.config.ts     内容集合 schema
    ├── env.d.ts              自定义元素 + 环境变量类型
    ├── content/blog/         Markdown 文章
    ├── layouts/
    │   ├── BaseLayout.astro  <head> + 主题初始化 + Mica + 页头页脚 + 搜索弹窗
    │   └── PostLayout.astro  文章详情页排版
    ├── components/
    │   ├── Header.astro / Footer.astro / ThemeToggle.astro
    │   ├── PostCard.astro / PostList.astro / PostNav.astro
    │   ├── Pagination.astro / TableOfContents.astro
    │   ├── SearchDialog.astro   Pagefind 搜索弹窗
    │   ├── Giscus.astro         评论
    │   └── media/               VideoPlayer / AudioPlayer / ImageFigure / AttachmentList / MediaIcon
    ├── lib/
    │   ├── posts.ts          取文章、聚合分类标签、分页、前后篇
    │   ├── url.ts            站内链接与资源路径（处理 base 和尾部斜杠）
    │   └── format.ts         日期格式化、阅读时长估算
    ├── pages/
    │   ├── index.astro       首页（第 1 页）
    │   ├── page/[page].astro 分页
    │   ├── posts/[...id].astro
    │   ├── categories/       分类总览 + 单分类
    │   ├── tags/             标签总览 + 单标签
    │   ├── about.astro
    │   ├── 404.astro
    │   └── rss.xml.ts        RSS（无插件）
    └── styles/
        ├── global.css        入口（按顺序 import 下面五个）
        ├── fluent-tokens.css 官方 token 全量
        ├── theme.css         Tailwind 语义映射
        ├── base.css          基础样式 + Acrylic / Mica
        └── prose.css         Markdown 排版
```

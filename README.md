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

没配也不影响其他功能，文章页会显示一张「评论还没接入」的提示卡；四项齐全后评论区自动出现（本仓库已配好，分类用 `Announcements`）。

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

端口不是写死的：默认开发用 4321、预览用 4322，**被占用就自动往后找一个空闲端口**，并等服务器真正能连上之后再用那个端口开浏览器。所以控制台里打印的地址永远是可用的那个；如果旧服务器还占着 4321，新实例会落在 4322，不会出现「浏览器打开一个打不开的端口」。预览前脚本会先 `astro preview stop` 清掉 Astro 的全局单实例注册表，否则第二个预览会直接报 "Another astro preview server is already running"。

> **改这个脚本时注意**：文件必须是 **纯 ASCII + CRLF 换行 + 无 BOM**。
> Windows 的 `cmd.exe` 按控制台代码页（本机是 936 / GBK）读取 `.bat`，
> 里面写中文或用 LF 换行都会导致乱码和语法错误。
> 脚本自带两个调试入口：`start-blog.bat --free-port 4321` 只打印选中的端口，`--wait-open 4321` 只做「等端口 → 开浏览器」。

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
- 调试某个页面：`npm run dev` 后直接访问 `/posts/<文件名>/`、`/categories/<slug>/`（`essays` / `tech` / `podcast` / `design` / `video`）、`/tags/<标签>/`。
- 新增文章：在 `src/content/blog/` 下新建 `.md`，无需重启。

### 样式 / 设计系统

样式分九层，逐层定位：

| 文件 | 内容 |
| --- | --- |
| `src/styles/fluent-tokens.css` | Fluent 2 官方原始 token（459 个，浅/深两套），**不要手改** |
| `src/styles/theme.css` | 语义映射（`@theme inline`）+ 中文字体回退 + 换品牌色的注释模板 |
| `src/styles/base.css` | 页面基础样式、Acrylic / Mica 材质、全站内容容器 `.content-width` |
| `src/styles/prose.css` | Markdown 正文排版、Shiki 双主题配色、标题锚点、代码复制 |
| `src/styles/post.css` | 文章详情页外壳：页头 / 封面 / 双栏目录 / 阅读进度条 / 滚动入场 |
| `src/styles/pages.css` | 列表型页面：首页 hero / 入口卡 / 标签云 / 返回顶部 |
| `src/styles/category.css` | 分类体系：导航下拉窗 / 分类总览卡 / 五种分类页版式 / 空状态 |
| `src/styles/player.css` | Video.js 10 播放器的 Fluent 2 主题映射 |

**正文排版基准**：先量 `fluent2.microsoft.design/color` 文章区的实际计算样式（1440px 下 Chrome 实测，非目测），再按中文阅读习惯放大一档。

| 元素 | 官网实测 | 本站中文版 |
| --- | --- | --- |
| 正文段落 | 16 / 24，下 24 | 17 / 30，下 28 |
| 导语 | 20 / 28，下 40 | 20 / 32，下 28 |
| h1 | 68 / 92，-0.04em | `clamp(2rem, 1.25rem + 3vw, 3.5rem)` / 1.2，-0.02em，上限 56px |
| h2 | 32 / 40，上下 40 + `hr` | 32 / 1.3，自带 1px 上边框（间距 40 + 内衬 40，下 20） |
| h3 | 24 / 32，下 24 | 24 / 1.4，上 44 / 下 12 |
| 列表 | 16 / 21 | 17 / 1.7，条目间 6px |
| 表格 | 14 / 21 | 15 / 24，≤640px 改为横向滚动 |
| 代码块 | 字号 14、圆角 8 | 14 / 24，8px 圆角 + 悬浮复制按钮 |
| 正文列宽 | 768px | 48rem（768px），约 45 字/行 |
| 图片圆角 | 22px | 8px |

两处有意偏差：官网正文 16/24 是给英文排的，中文方块字在这个行距下发闷，17/30（1.76 倍）在 768px 列宽下每行约 45 字，仍落在舒适区；标题上限取 56px 而非 68px，是因为中文标题字面宽，68px 下两行就会顶满列宽。

章节标题不额外写 `hr`：`.prose > h2` 自带 `border-top`，复刻官网「分隔线 + 标题」的节奏，作者误写 `---` 时 `hr:has(+ h2)` 会把重复的那条隐藏。

动效分四类，都在 `post.css` + `PostLayout.astro` 的内联脚本里，没有引入动画库：正文逐块淡入上移（同批 45ms 错峰）、顶部 2px 阅读进度条、右侧目录跟随高亮 + 2px 品牌色指示条、封面 ±6px 视差；标题锚点点击后目标闪烁一下，代码块复制成功按钮变「已复制」。`prefers-reduced-motion: reduce` 下全部跳过，正文直接可见。

> **踩过的坑**：Fluent 官方 spacing token 叫 `--spacingHorizontalXL`，语义映射叫 `--spacing-xl`。早期版本写成 `--spacingXL`（不存在），导致声明整条失效、间距全丢。现在所有 token 引用都经过校验，新增样式时注意命名。

- 想看某个工具类对应哪个官方 token：查 `theme.css` 里的映射表。
- 想调 Acrylic 模糊强度 / Mica 光晕颜色：改 `base.css` 里的 `.acrylic` / `.mica-backdrop`。
- 调试主题：浏览器控制台执行 `document.documentElement.classList.toggle('dark')`，立刻看到深色效果；
  `localStorage.setItem('theme','light')` 可以固定主题（刷新后生效）。
- 查 token 数值：打开 DevTools → 元素 → `:root` 的计算样式，所有 `--colorNeutral*` 都在那里。

### 列表页（首页 / 分类 / 标签 / 分页）

版面参照 `fluent2.microsoft.design` **首页**（不是 `/color` 文档页）的构成：eyebrow 小字 → 超大标题 → 一句副标题 → 操作区 → 大入口卡 → 分区标题 + 卡片网格。

| 部件 | 做法 |
| --- | --- |
| 容器 | `.content-width` 80rem（1280px），1440 屏两侧各留 80px，1920 屏各留 320px |
| hero | `PageHero.astro`，标题 `clamp(2.5rem, 1.25rem + 4.4vw, 4.25rem)`、行高 1.06、字距 -0.025em；详情页传 `compact` 降到 32~48px |
| 装饰 | 首页右侧三片亚克力色板（纯 CSS 渐变 + `plate-drift` 漂移），深色主题自动降透明度 |
| 入口卡 | 首页两张 2 列大卡（分类 / 标签），图标 3.25rem 品牌色底 |
| 卡片网格 | `.post-grid` 用 `auto-fit + minmax(20rem, 1fr)`：1280 下正好 3 列，只有 2 篇时卡片自动变宽填满，不留空轨道 |
| 标签云 | 大标签用品牌色底，字号按文章数分三档，整体装在一张亚克力面板里 |
| 返回顶部 | `BackToTop.astro`，滚动超过 0.75 屏后淡入，`scrollY` 用 rAF 节流，点击按 `prefers-reduced-motion` 选 smooth / auto |

动效没有引入动画库（Framer Motion / GSAP 这类会多出几十 KB 运行时代码，而这里要的只有「进视口上浮 + 悬浮微抬升」）：`Reveal.astro` 用一个 IntersectionObserver 给 `[data-reveal]` 加 `.is-in`，同批 45ms 错峰、最多 270ms；样式在 `post.css` 的 `.js [data-reveal]` 规则里，`prefers-reduced-motion: reduce` 时直接可见。文章正文的逐块入场由 `PostLayout.astro` 自己的观察器负责（它必须等代码块包好再收集目标），规则只作用于 `.post-main > *` —— 不能写成全局 `.prose > *`，否则关于页（也用 `.prose`，但没有那个观察器）会整页 `opacity: 0`。

### 分类体系（固定五类）

分类不是「从文章里聚合出什么就显示什么」，而是在 `src/config.ts` 的 `CATEGORIES` 里写死五类 —— 顺序、配色、图标、版式都在这里定，空分类也照样建页，用空状态说明这类要放什么。

| 分类 | 内容形态 | 强调色 | 版式 |
| --- | --- | --- | --- |
| 随笔 | 文章 | Marigold | `essay`：杂志式行，左栏序号 / 日期 / 阅读时长，右栏标题 + 摘要 + 标签 |
| 技术 | 文章（内含视频） | Blue | `tech`：等宽字标注行 + 常规卡片网格 |
| 播客 | 音频 | Lavender | `podcast`：每期一行，圆形播放钮 + EP 号 + 伪随机波形 + 单集时长 |
| 设计 | 图片（内含视频） | Pink | `design`：4:5 画廊，手机上两列、1100px 起三列 |
| 视频 | 视频 | Teal | `video`：16:9 大卡，封面取视频 poster，中央播放钮 + 右下时长角标 |

- **一篇文章进哪个分类由 frontmatter 的 `category` 决定**，和它挂了哪些附件无关；附件只影响卡片角标（视频 / 音频 / 图片）与分类页用哪种版式呈现。
- **下拉窗**（`CategoryMenu.astro`）：导航里「分类」是按钮而不是链接，桌面和移动端各一份，共用同一段脚本。点开是亚克力面板（桌面 21rem 宽挂在触发器下方，移动端贴住第二行导航铺满一行），五项各带图标、计数与一句话说明，底部「全部分类 →」跳到总览。支持点击开合、桌面悬停展开（移出延迟 160ms）、`Esc` 关闭、`↓` 展开并聚焦首项、`↑↓` 循环、点外部或焦点移出关闭；关闭时面板挂 `inert`，键盘和读屏都不会误入。同一时刻只会展开一个（桌面与移动端互相排斥）。
- **导航配色**：面板是中性表面 —— 图标砖 `NeutralBackground3`、计数 pill 中性灰、文字 `NeutralForeground1/3`；只有「当前所在分类」用品牌色，五个分类的强调色不在导航里出现，免得一打开就是五块撞色。
- **URL**：分类页一律英文 slug —— `/categories/essays/`、`/tech/`、`/podcast/`、`/design/`、`/video/`。旧的中文地址（`/categories/技术/`）仍会构建出一个 `meta refresh` 跳转页（`noindex` + `canonical`），老书签不会 404。
- **面板为什么要挂到 `<body>`**：header 自己是 Acrylic（`backdrop-filter`）元素，Chromium 里嵌套的 `backdrop-filter` 采样不到页面内容 —— 面板留在 header 里就永远只是「一块半透明、没有模糊」的方块。脚本初始化时把面板 `appendChild` 到 body，每次打开前按触发器（桌面）或第二行导航（移动端）的 `getBoundingClientRect()` 写 `top / left / width`，于是它既不参与 header 的裁剪，也能真正糊住背后的页面。副作用是坐标不再跟 DOM 走，所以 `resize` 时直接收起。
- **强调色**：每类从 token 里取一组 `--cat-tint / --cat-ink / --cat-solid`（对应 `--colorPalette*Background2 / Foreground2 / BorderActive`），浅深主题自动翻转，所以不用为深色单独写一份。
- **空状态**：`CategoryEmpty.astro`，虚线框居中对齐，图标 + 「「播客」还空着」+ 该类该放什么 + 类型 pill + 回首页按钮。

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

- 配置在 `src/config.ts`，值来自 `.env`（`PUBLIC_` 前缀才会到浏览器）。
- **四件套**：`PUBLIC_GISCUS_REPO` / `REPO_ID` / `CATEGORY` / `CATEGORY_ID`，四项齐全 `GISCUS_READY` 才为 true（当前已配好，走的是仓库的 `Announcements` 分类）。
- 仓库侧的两个前置动作只能用网页点（App 安装没有公开 API）：
  1. Repo → Settings → Features → 勾选 **Discussions** → Save
  2. <https://github.com/apps/giscus/installations/new> → 选中该仓库 → Install
- 拿到 `categoryId` 的两种方式：
  - `GITHUB_TOKEN=<有 Discussions 读权限的 token> node scripts/giscus.mjs --write`：读了分类列表、找到同名分类后直接写回 `.env`（不加 `--write` 是只读预览）。
  - 或打开 <https://giscus.app>，填仓库、选分类，从生成的代码里复制 `data-category-id`。
- **没有用官方 `client.js`**，`Giscus.astro` 自己拼 widget URL 并挂 iframe。原因：官方注入方式在本站（文章页 + Fluent/Acrylic 那套合成层）会出现「首次合成按旧尺寸光栅化 → 评论框半宽、高度被截断 → 一两秒后才自愈」。自管 iframe 才能控制加载时机：
  1. `IntersectionObserver` 在距视口 400px 时才创建 iframe（省一次第三方请求，也避开离屏首绘）；
  2. 挂 `src` 前先 `opacity: 0`；
  3. 收到 giscus `postMessage` 报来的正常高度（`resizeHeight > 200`）后再淡入，骨架状态不露脸；
  4. 高度一直跟着 `resizeHeight` 走，不写死；`load` 后 2.5s / 总共 5s 两重兜底，网络异常也不会永远空白。
- 主题同步：监听 `themechange` → `postMessage` 的 `setConfig`，不重载 iframe，输入中的草稿不会丢（已实测）。
- 调试：
  - 控制台看 `document.querySelector('iframe.giscus-frame')` 是否存在；不存在说明还没滚到评论区，或 `.env` 缺项；
  - 显示 "giscus is not installed on this repository" 说明第 2 步没做；
  - 新页面首次打开时 giscus 会回 `{"error":"Discussion not found"}`，正常 —— Discussion 要等第一条评论时才创建。

#### 评论区外壳（`CommentSection.astro` + `comments.css`）

giscus 渲染出来的是一整块 GitHub 风格 UI，直接贴在正文后面会「糊成一层」。外壳按 Fluent 的
Layer 逻辑把层级拉开，越往里越亮：

| 层 | 底色 | 边框 |
| --- | --- | --- |
| 正文 | 页面底 | 无 |
| `.comments`（分区） | 同上，上方一条 hairline + 大留白 + 品牌竖线标题 | 只有上边线 |
| `.comments__panel`（卡片） | `neutralBackground2` | 1px `neutralStroke2` + `--shadow2` |
| giscus 里的评论条目 | `neutralBackground1` | 1px 描边，hover 抬阴影 |

- 标题行右侧是「分享」和「Discussions」两个 subtle button；手机上只留图标（`max-width: 479px`）。
- 评论数来自 `emitMetadata=1`：`Giscus.astro` 把 `totalCommentCount/totalReplyCount` 转成 `giscus:meta` 事件，
  `CommentSection.astro` 再写进标题旁的徽章和浮动按钮角标。为 0 时徽章隐藏。
- **跳到评论区 / 回到阅读位置**：标题区 meta 行有一颗「评论」药丸（`.post-jump`），右侧一列浮动按钮
  （`.post-fab`，在「返回顶部」上方 `bottom: 5.5rem`，两者不打架）。跳转前把 `scrollY` 记在内存里，
  之后按钮变成「回到阅读位置」，滚回原位会自动复位。判定「已经离开过」用的是 `leftOrigin`：
  滚动动画本身会途经原位，不能一看距离近就复位，否则按钮会在动画途中闪回「跳到评论」。
- `comments.css` 在 `global.css` 里排在 `category.css` 之后。

#### giscus 内部主题（`public/giscus/fluent-light.css` / `fluent-dark.css`）

giscus 的 `theme` 参数可以直接给一个 CSS 地址，这两份就是把 Primer 变量重映射到 Fluent 2 色阶的自定义主题。
三个必须记住的坑：

1. **必须带 CORS 头**。giscus 用 `<link rel="stylesheet" crossorigin="anonymous">` 加载主题，
   响应里没有 `Access-Control-Allow-Origin` 时，样式表「加载成功但一条规则都不生效」——
   表现是评论区仍是 GitHub 原生样式，控制台也不报错。`astro.config.mjs` 里已给 dev / preview 显式开了；
   **线上托管方也要给 `public/giscus/*.css` 加这个头**（GitHub Pages 加不了，Netlify / Vercel / Cloudflare 可以）。
2. **选择器统一带 `:not(#gsc)`**。giscus 自带的 Next 样式表在文档顺序上晚于 theme 加载，
   同权重规则会被它压掉，所以每条选择器末尾挂一个不匹配任何元素的 ID 级 `:not()` 抬权重。新增规则照做。
3. **URL 带 `?v=`**。`public/` 下的文件没有指纹，浏览器会一直吃旧缓存，改完主题看不到变化就是它。
   项目没装 `@types/node`，所以不读文件算哈希：改完 `fluent-*.css` 把 `Giscus.astro` 里的
   `THEME_VERSION` 加一即可。

#### 想看「有评论」的样子

GitHub 上的讨论要等第一条真实评论才创建，本地想看效果可以临时把 `.env` 指向一条现成讨论：

```
PUBLIC_GISCUS_MAPPING=number      # specific / number 都行，number 填讨论编号最省事
PUBLIC_GISCUS_TERM=34504
```

两个已知限制：`giscus/giscus` 自家仓库会被 giscus 主动拒绝（跳到一条「请勿用本仓库测试」的公告），
其它仓库多半没装 giscus App，会显示 "giscus is not installed on this repository"。用完记得改回
`pathname` 并删掉 `PUBLIC_GISCUS_TERM`。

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
    │   ├── CategoryMenu.astro   导航里的分类下拉窗
    │   ├── CategoryIcon.astro   五类图标（描边）
    │   ├── PageHero.astro / Reveal.astro / BackToTop.astro
    │   ├── SearchDialog.astro   Pagefind 搜索弹窗
    │   ├── Giscus.astro         giscus iframe（自管加载 + 高度 + 主题 + metadata）
    │   ├── CommentSection.astro 评论区外壳：分层卡片 / 计数 / 分享 / 跳到评论与返回
    │   ├── category/            EssayList / TechGrid / PodcastList / DesignGallery / VideoGrid / CategoryEmpty
    │   └── media/               VideoPlayer / AudioPlayer / ImageFigure / AttachmentList / MediaIcon
    ├── lib/
    │   ├── posts.ts          取文章、分类聚合（getCategoryFeed）、媒体类型判定、分页、前后篇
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
        ├── global.css        入口（按顺序 import 下面九层）
        ├── fluent-tokens.css 官方 token 全量
        ├── theme.css         Tailwind 语义映射
        ├── base.css          基础样式 + Acrylic / Mica
        ├── prose.css         Markdown 排版
        ├── post.css          文章页外壳 / 目录 / 进度条 / 入场
        ├── pages.css         首页 / 标签 / 返回顶部的版面与动效
        ├── category.css      分类下拉窗 + 五种分类页版式
        ├── comments.css      评论区外壳 / 计数徽章 / 跳到评论与返回按钮
        └── player.css        Video.js 播放器主题
```

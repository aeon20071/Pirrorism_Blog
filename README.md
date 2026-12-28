# Pirrorism Blog

[![CI](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml/badge.svg)](https://github.com/aeon20071/Pirrorism_Blog/actions/workflows/ci.yml)
[![version](https://img.shields.io/github/package-json/v/aeon20071/Pirrorism_Blog?label=version&color=0f6cbd)](CHANGELOG.md)
[![license](https://img.shields.io/github/license/aeon20071/Pirrorism_Blog?color=0f6cbd)](LICENSE)
[![astro](https://img.shields.io/badge/Astro-7-ff5d01?logo=astro&logoColor=white)](https://astro.build)
[![tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Fluent 2](https://img.shields.io/badge/design-Fluent_2-0f6cbd)](https://fluent2.microsoft.design/)

基于 **Astro + Tailwind CSS** 的个人博客，视觉严格对齐 [Fluent 2 Design System](https://fluent2.microsoft.design/)。
纯静态输出，没有服务端渲染、没有数据库；评论与写作后台都是**只监听本机**的 Node 进程，跑在自己的电脑上。

| 模块 | 选型 | 说明 |
| --- | --- | --- |
| 静态框架 | Astro 7 | Content Collections 管理 Markdown 文章 |
| 样式 | Tailwind CSS 4 | 通过 `@tailwindcss/vite` 接入，token 映射 Fluent 2 官方变量 |
| 站内搜索 | Pagefind 1.6 | 构建后生成纯静态索引，无后端 |
| 音视频 | Video.js 10（`@videojs/html`） | Web Components 实现，不依赖 UI 框架；播客用自绘播放卡片 |
| 评论 | 自建（Node） | 与后台同一进程，验证码 + 先审后发，可自动或手动审核，不依赖第三方服务 |
| 本地后台 | 原生 Node `http` | `admin/`：登录后改 Markdown、传媒体、看阅读量、跑构建、提交推送 |
| 一键启动器 | WinUI 3（.NET 8 + Windows App SDK 1.7） | `tools/PirrorismLauncher/`：一个窗口起前后台，带运行日志与设置 |

没有引入其他插件：RSS 用 Astro 自带 API 路由实现，代码高亮用 Astro 内置的 Shiki，目录来自 `render()` 返回的 headings，sitemap / robots 是两个手写端点而不是集成。运行期只多了两个小依赖：`qrcode-generator`（微信扫码分享）和 `sharp`（构建期把分享卡 SVG 光栅化、把原图转 WebP）。

- 想跑起来：[「二、初始化步骤」](#二初始化步骤) 与 [「一键启动器」](#一键启动器winui-3)
- 想改代码：[CONTRIBUTING.md](CONTRIBUTING.md)；改了什么见 [CHANGELOG.md](CHANGELOG.md)
- 想报安全问题：[SECURITY.md](SECURITY.md)（请勿公开提 Issue）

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

依赖只有 7 个（2 个运行时 + 5 个开发期），下面这份是 v0.7 时的样子，实际以仓库里的 `package.json` 为准：

```json
{
  "name": "pirrorism-blog",
  "type": "module",
  "version": "0.7.1",
  "private": true,
  "scripts": {
    "dev": "astro dev",
    "start": "astro dev",
    "build": "astro build && npm run index",
    "index": "pagefind --site dist",
    "preview": "astro preview",
    "check": "astro check",
    "astro": "astro",
    "version:check": "node scripts/version.mjs check",
    "version:patch": "node scripts/version.mjs patch",
    "version:minor": "node scripts/version.mjs minor",
    "admin": "node admin/server.mjs"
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

### 5. 配置评论（可选）

```bash
cp .env.example .env
```

评论是自建的，和后台同一个 Node 进程（默认 `http://127.0.0.1:4322`），不需要注册任何第三方服务：

```ini
PUBLIC_COMMENTS_API=http://127.0.0.1:4322
# PUBLIC_COMMENTS_ENABLED=false   # 临时关掉评论表单
```

启动后台（打开启动器 `PirrorismLauncher.exe` 选「仅后台」，或 `npm run admin`）评论就能用；只跑 `npm run dev` 时评论区会显示「评论服务没启动」并提供重试，不影响阅读。

### 6. 启动

```bash
npm run dev
```

浏览器打开 <http://localhost:4321>。

### 一键启动器（WinUI 3）

原来那个 `start-blog.bat` 已经换成同一套能力的桌面程序 **`PirrorismLauncher.exe`**（WinUI 3 + Fluent 2，Mica 材质、卡片式布局），双击即用，不再有黑框窗口。

| 位置 | 说明 |
| --- | --- |
| `tools\PirrorismLauncher\PirrorismLauncher.exe` | 已发布的可执行程序，双击运行（跟着项目走，备份/上传仓库时一起带走） |
| `launcher/` | 源码（C# + XAML），`dotnet publish` 后再更新上面那份 |

| 卡片 | 作用 |
| --- | --- |
| 开发站点 | 前台（dev）+ 后台，评论可用；改代码即时热更新 |
| 构建并预览 | 先 `npm run build`（含 Pagefind 索引）再起 preview；搜索可用，最接近线上 |
| 仅后台 | 只起评论/文章后台 |

三者都在「设置」里可改端口、项目路径、Node 路径、VS Code / IDEA 路径，以及是否自动开浏览器；设置存在 `%LOCALAPPDATA%\PirrorismLauncher\settings.json`。页头右侧的快捷入口可以一键打开 VS Code / IntelliJ IDEA / 项目文件夹。

窗口按当前 DPI 换算成 1040×800 逻辑尺寸，并居中到工作区；左侧是手写的 Fluent 2 侧栏（216 展开 / 48 收起，选中项是 3×16 的强调色指示条 + 轻填充），点左上角按钮可以折叠，只留图标。

端口默认站点点 `4321`、preview `4331`、后台 `4322`；被占用就自动往后找空闲端口，并把选中的后台端口作为 `PUBLIC_COMMENTS_API` 传给站点进程，评论区不会指错地方。

「运行日志」占满窗口剩余高度（长日志在自己的框里滚动），实时显示后台和站点两个进程的输出（等价于原来那两个黑框里的内容）。点「停止全部」或关闭窗口时会问一句再结束子进程；如果检测到后台是别的进程（比如上次遗留的）在跑，会复用但不会替你杀掉它。

启动器依赖 **.NET 8 桌面运行时** 和机器上已安装的 **Windows App Runtime 1.7**（本机两者都有）。源码工程刻意关掉了 `EnableCoreMrtTooling`、也不做自包含打包——本机没有 Visual Studio，缺 MSBuild 的 AppxPackage/PRI 任务，而启动器没有本地化资源，运行时不需要 `resources.pri`。

改完源码重新发布（直接发布到项目里的 `tools\PirrorismLauncher`）：

```powershell
cd X:\Coder\Java\Pirrorism_Blog\launcher
X:\Programs\dotnet\dotnet.exe publish -c Release -p:Platform=x64 --self-contained false -o ..\tools\PirrorismLauncher
```

`tools\PirrorismLauncher` 里是框架依赖的完整产物（41 个文件、约 36 MB，最大的 `Microsoft.Windows.SDK.NET.dll` 23.6 MB），跟着仓库一起走，换机器或重新部署不用再去别处找 exe。publish 会顺手带上 `runtimes\win-arm64` / `win-arm64ec` / `win-x86` 三套本机用不到的原生库，已经删掉，只留 `runtimes\win-x64`；重新发布后记得再删一次。`launcher\bin`、`launcher\obj` 仍然忽略，项目里只保留源码 + 这一份可运行产物。

> 注意：不要加 `-r win-x64`。RID 专属发布会生成一份当前 WinAppSDK 版本下启动即崩（0xC000027B）的产物，普通 publish 才正常。

Node 版本要求 **22.23.4+**（Astro 7 的要求）。启动器按 PATH → `Program Files\nodejs` → `%LOCALAPPDATA%\Programs\nodejs` → WorkBuddy 自带 Node → nvm 的顺序探测，版本不够就跳到 WorkBuddy 那个 `22.23.4-6`；「设置」里能看到完整探测记录，也能手动指定 `node.exe`。

> Astro 7 会记住正在运行的 dev/preview 服务，残留一个就直接拒绝启动。启动器在起服务前会读 `.astro\dev.json`（或 `preview.json`）里的 pid，把仍是 node 的残留进程收掉再删注册文件——和 `astro dev stop` 等价，但不用等 Astro 加载完整配置（实测省十几秒），所以重复点不会有「Another astro dev server is already running」。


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
| `npm run admin` | 启动本地后台（<http://127.0.0.1:4322/>） |
| `npm run version:patch` | 修订号 +1（`0.1.0` → `0.1.1`） |
| `npm run version:minor` | 次版本号 +1（`0.1.1` → `0.2.0`） |

**要测搜索，必须走 `npm run build && npm run preview`。** 这是 Pagefind 的工作方式决定的：索引是构建期产物。

`dev` / `build` 前面各挂了一个 `predev` / `prebuild`，会先把主题色、节日配置、界面风格和图片变体算一遍（`scripts/*-runtime.mjs` + `scripts/media-optimize.mjs`），所以直接敲 `npx astro build` 会漏掉这些前置步骤 —— 要构建就敲 `npm run build`。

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

样式分十层，逐层定位：

| 文件 | 内容 |
| --- | --- |
| `src/styles/fluent-tokens.css` | Fluent 2 官方原始 token（459 个，浅/深两套），**不要手改** |
| `src/styles/design/index.css` | 界面风格层：`@import` 四份风格文件，`fluent2.css` 必须排第一（它是基线） |
| `src/styles/theme.css` | 语义映射（`@theme inline`）+ 中文字体回退 + 换品牌色的注释模板 |
| `src/styles/base.css` | 页面基础样式、Acrylic / Mica 材质、全站内容容器 `.content-width` |
| `src/styles/prose.css` | Markdown 正文排版、Shiki 双主题配色、标题锚点、代码复制 |
| `src/styles/post.css` | 文章详情页外壳：页头 / 封面 / 双栏目录 / 阅读进度条 / 滚动入场 |
| `src/styles/pages.css` | 列表型页面：首页 hero / 分类瓦片 / 排序 TabList / 标签云 / 返回顶部 |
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
| 正文列宽 | 768px | 48rem（768px），约 45 字/行；只有正文让出右侧 12rem 目录列，页头、封面、附件、前后篇、评论都占满整条文章流（1008px） |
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
| 容器 | 正文 `.content-width` 80rem（1280px）；顶栏 `.nav-width` 几乎通栏（封顶 120rem），1920 屏上不再左右各空 320px，和 Fluent 官网的「顶栏满幅、正文居中」一致 |
| hero | `PageHero.astro`，标题 `clamp(2.5rem, 1.25rem + 4.4vw, 4.25rem)`、行高 1.06、字距 -0.025em；详情页传 `compact` 降到 32~48px |
| 装饰 | 首页右侧三片亚克力色板（纯 CSS 渐变 + `plate-drift` 漂移），深色主题自动降透明度 |
| 分类入口 | 首页一条 `.home-cats__bar` 分段导航：外层一个圆角容器，五个分类 + 「全部」六段共用同一张底，只靠 1px 竖细线分隔；每段是分类色图标 + 名称 + 篇数小徽章，篇数够了就不摆箭头和「4 篇 · 11/29」这种两段式小字（最近更新日期退进 `title`）。≥768px 六段等分一行，窄屏横着滚、不折行。**没有再套一层「按分类浏览」标题和「全部分类」链接**——链接的活由「全部」那段干 |
| 卡片网格 | `.post-grid` 用 `auto-fit + minmax(20rem, 1fr)`：1280 下正好 3 列，只有 2 篇时卡片自动变宽填满，不留空轨道 |
| 分页 | 每页 9 篇（`POSTS_PER_PAGE`），第 1 页在首页，第 2 页起在 `/page/2/` |
| 排序 | 标题右侧是 Fluent TabList：最新 `/`、热度 `/hot/`、热议 `/talk/`，各自带 `/page/N/`；卡片上显示「N 阅读 · N 评论」 |
| 标签云 | 大标签用品牌色底，字号按文章数分三档，整体装在一张亚克力面板里 |
| 返回顶部 | `BackToTop.astro`，滚动超过 0.75 屏后淡入，`scrollY` 用 rAF 节流，点击按 `prefers-reduced-motion` 选 smooth / auto |

动效没有引入动画库（Framer Motion / GSAP 这类会多出几十 KB 运行时代码，而这里要的只有「进视口上浮 + 悬浮微抬升」）：`Reveal.astro` 用一个 IntersectionObserver 给 `[data-reveal]` 加 `.is-in`，同批 45ms 错峰、最多 270ms；样式在 `post.css` 的 `.js [data-reveal]` 规则里，`prefers-reduced-motion: reduce` 时直接可见。文章正文的逐块入场由 `PostLayout.astro` 自己的观察器负责（它必须等代码块包好再收集目标），规则只作用于 `.post-main > *` —— 不能写成全局 `.prose > *`，否则关于页（也用 `.prose`，但没有那个观察器）会整页 `opacity: 0`。

### 阅读量与「热度」排序

不接第三方统计（GA / 百度统计要 Cookie 横幅、国内还慢），阅读数由评论服务顺手记：文章页打开时 `PostLayout` 往 `/api/views` POST 一次，服务端按「同一 IP + 同一篇 6 小时内只算一次」累加，落盘在 `data/views.json`。

文件是 v2 结构：每篇一个 `{ total, days: { 'YYYY-MM-DD': n } }`，每日明细保留 400 天，后台「数据」页的趋势线就是从 `days` 来的；v1 的纯数字写法读取时自动兼容。

```
浏览器 ──POST /api/views {slug}──▶ admin/server.mjs ──▶ data/views.json（total + 每日明细）
        ◀── GET /api/heat ───────   { views: {slug: n}, comments: {slug: n} }
```

- **构建时快照**：`src/lib/heat.ts` 在构建时读 `data/views.json` 和 `data/comments.json`（只数 `approved`），把顺序烘进静态页。数字变了要重新 build 一次，换来的是「排序页也是纯静态、能直链、关掉 JS 也能用」。
- **缺文件不报错**：`data/` 不入库，全新克隆时两个文件都不存在，一律按 0 处理，排序自动退回按时间。
- **评论数**：只算通过审核的，刚发的评论要等后台通过才会计入 `/talk/`。
- **去重表只在内存**：重启后同一 IP 可能再计一次，属于可接受的误差；落盘的是累计数与每日计数，文件不会随访客数量膨胀。
- 表格：`/hot/` 按阅读数、`/talk/` 按评论数，各自带 `/page/N/`；卡片上的「N 阅读 · N 评论」和排序页同源。

### 归档页与相关阅读

- **`/archive/`**：按年份分组的时间轴，年份是大号数字 + 一条细横线，每条是「日期 / 标题 + 分类·阅读·评论 / 悬浮才出现的箭头」。不分页也不筛选 —— 它回答的是「我什么时候写过什么」。导航里排在「标签」后面。
- **相关阅读**：文章页页尾、前后篇之下、评论区之上，三张等宽卡。算法在 `src/lib/posts.ts` 的 `getRelated`：标签重合数 ×2 + 同分类 ×1 计分，取前 3；分数不足（新站只有几篇）就用时间补满，所以不会出现空位。
- 两块都只吃构建时数据，没有额外请求。

### 系列 / 专栏

分类管「这是哪一类」，系列管「这几篇要按顺序读」。两者互不替代：一篇文章有自己的分类，也可以（可选地）属于一个系列。

- **写在哪**：文章 frontmatter 加两行 `series: <slug>` 与 `seriesOrder: <正整数>`；系列的标题和一句话说明写在 `src/data/series.json`。slug 没登记也不报错，标题暂时用 slug 顶上 —— 允许先写文章、后补说明。
- **排序**：`seriesOrder` 升序，没写序号的按发布时间接在末尾（`src/lib/posts.ts` 的 `bySeriesOrder`），所以一个系列里可以先只给想排前面的几篇编号。
- **`/series/`**：两个系列并排，每张卡给系列名、说明、前 3 篇、总篇数、合计阅读时长、最后更新时间，底部一条「从第一篇开始」。
- **`/series/<slug>/`**：竖向阅读路径。左侧一条细轨 + 圆点编号，第一篇的圆点用系列强调色，标题行有「从这里开始」/「最新一篇」两个小标；页尾挂其它系列的快捷入口。
- **文章页**：页头分类药丸旁边加一枚空心徽标「系列 · 第 3/8 篇」（实心是分类、空心是系列，一眼区分归属），文末给整张系列卡 —— 系列名 + 进度条 + 全部篇目，当前那一篇高亮且不是链接。
- **强调色**：系列在 `series.json` 里挑 `blue / lavender / pink / marigold / teal`，沿用分类页那套 `data-accent` 变量，浅深主题自动翻转。当前篇的底色用 `color-mix` 兑掉一半，深色模式下不会亮成「选中态」。
- **后台**：文章编辑器多了「系列（专栏）」一张卡，下拉选归属（选项来自 `src/data/series.json` + 现有文章的聚合）、数字框填序号；留空就不写这两行，老文章保存后 diff 仍然只有一行。

### 友链

`/links/` 是「这一站从哪些地方学东西」的那一页，数据在 `src/data/links.json`，读取在 `src/lib/links.ts`（构建期读文件，只认 `http(s)` 开头的地址，脏数据直接跳过，不会让构建挂掉）。

- **卡片**：头像（给 `avatar` 就用图，留空用站点名首字生成品牌色块）、站点名 + 外链箭头、一句话说明它解决什么问题、`hostname` 小字；填了 `rss` 才多一枚「有订阅源」徽章。不做 favicon 抓取 —— 外站挂了会让本页一直等一下去。
- **页脚**：底部一张「关于这里放什么」，写清楚只放真会点的站、互换友链的规矩，邮箱取 `SITE.links.mail`。
- **后台**：「友链」页（`#/links`）按顺序列出全部条目，每行五个输入框（站点名 / 地址 / 一句话 / 头像 / RSS）+ 删除（走 `confirmDialog`），底部「加一条」与「保存全部」，写 `PUT /api/owner/links`，落盘 `src/data/links.json`。前台是构建期读的，所以改完要重新构建才看得到，页面上直接写了这句。
- sitemap 里有 `/links/`；顶栏与页脚都有入口。

### 订阅页与订阅源

`/subscribe/` 是「我有哪些源、分别收什么」的说明页，纯静态：

- 七个源：全文 RSS（带封面与播客音频 `enclosure`）、五个分类源、评论源。每张卡给名称、说明、篇数、绝对地址、`复制地址`（`navigator.clipboard`，非 HTTPS 时退回 `execCommand`）。
- 地址一律用 `Astro.site` 拼绝对路径，`SITE_URL` 一改全站跟着变。
- 页脚加「系列 / 订阅」两个入口；sitemap 里 `/series/`、`/subscribe/` 与每个系列页都在。
- 订阅源的生成逻辑在 `src/lib/feed.ts`，这一页只是列出来，不重复实现。

### 离线与可安装（PWA）

- **`public/sw.js`**：三条策略分开管 —— 页面导航 network-first（联网永远拿最新 HTML，断网退回上次读过的那一页，连那页都没有才给 `/offline/`）；`_astro / pagefind / media` 与图片字体音视频走 stale-while-revalidate（文件名带 hash，不存在新旧错配）；`/brand/*.json` 与 `/admin/` 完全不拦，前者是主题色、节日、界面风格的运行时配置，必须现取。
- **不自动刷新**：`install` 里故意不 `skipWaiting`，新版本会等着；页面底部弹一条 Fluent InfoBar「有新版本可用」，点「刷新」才发 `SKIP_WAITING` 并 reload。首次安装时 `clients.claim()` 也触发 `controllerchange`，所以代码里用 `userAsked` 挡了一下，不会刷掉正在读的页面。
- **安装入口**：`beforeinstallprompt` 存下来复用，点「稍后」记 30 天（`localStorage.pwa-install-later`），不反复问。
- **`/offline/`**：一句话说明 + 哪些内容通常还能看 + 「重新加载」+ 回首页，监听了 `online` / `offline` 改提示文案。`noindex`，不进 sitemap；安装时预缓存的就是这一页。
- 只在生产构建里注册（`import.meta.env.PROD`），dev 下不注册，免得 SW 把 HMR 搅乱。
- 换版时改 `sw.js` 顶部的 `VERSION`，`activate` 会把旧缓存一起删掉。

### 正文的阅读细节（图注 / 外链 / 脚注）

`src/lib/rehype-prose-extras.mjs` 一个插件管两件事，挂在 `rehype-responsive-images` 之后（srcset 先补好，再包结构）：

- **图注**：一张图独占一段时才包 `<figure><figcaption>`。图注优先取 `title`（`![alt](/x.png "图注")`）；没写 title 但 alt 长到 12 字以上，就用 alt 当可见图注，并给 `figcaption` 加 `aria-hidden` —— 读屏器只读 img 的 alt，不会把同一句话说两遍。短 alt（「风景」）不配图注。
- **外链**：`http(s)://` 开头的链接自动补 `target="_blank"`、`rel="noopener noreferrer"`、`class="ext-link"`，箭头由 CSS 画（`a.ext-link::after`），不额外加节点；站内相对链接不动。
- **脚注**：GFM 的 `<section data-footnotes>` 补皮肤 —— 一条细分隔线、正文小一号、`li::marker` 用弱化色、回跳箭头低调。内容侧直接写 `[^1]` 即可。
- ⚠ 改了 rehype 插件后要删 `node_modules/.astro` 再构建，否则 Astro 会拿内容集合里缓存的渲染结果，看起来像「插件没生效」。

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
- **键盘**：`↑` / `↓` 循环选择（到头绕回），`Enter` 打开选中项（没选就打开第一条），`Esc` 关闭。输入法组合中的回车不算（`isComposing`），中文输入时不会误跳。
- **分类过滤**：结果回来后在客户端按 `meta.category` 筛，出现过的分类才给 chip，带各自的条数；再点一次同一个 chip 取消。筛的是已取回的 24 条，不会为了筛分类再多打一次索引。
- **标签过滤**：构建期把每篇的 `tags` 与 `url` 一起塞进 `<dialog>` 的 `data-pool`，标签 chip 取前 8 个高频（虚线描边 `#tag`，与实线的分类 chip 区分）。分类 × 标签两把筛子可以叠加，结果行的 meta 也会补前两个 `#tag`。
- **最近搜索**：搜到结果、或点开某条结果时把关键词记进 `localStorage.pb-recent-search`（最多 5 条、去重、最新的在前）；空态里列成一行 chip，可单点重搜，也可以「清除」。
- **空态**：没输入时列最近五篇（构建期算好，塞进 `<dialog data-suggestions>`），搜不到时同一份数据换个标题再列一遍 —— 不让人对着一句「没有找到」发呆。真的一条都没命中时，改调 `GET /api/heat` 用「阅读 + 评论×8」挑三篇热门顶上，接口不通就退回最近发布。
- **窄屏**：≤640px 时分类与标签 chips 收成一行横滑（`flex-wrap: nowrap` + 隐藏滚动条），分隔字「标签」直接不显示 —— 三行 chips 会把结果区挤到只剩两条。
- 键位提示那条只在有指针/悬停的设备上显示（`@media (hover: none)` 里收掉），手机上不占地方。

### 音视频（Video.js 10）

- 播放器封装：`src/components/media/VideoPlayer.astro`、`AudioPlayer.astro`。
- 依赖：`@videojs/html`。**注意 Video.js 10 的播放器不在 `video.js` 这个包里** —— 那个包只放 v8 兼容垫片，装了也没有播放器。HTML / Web Components 场景要装 `@videojs/html`。
- 皮肤用的是 **Neutral**：官方文档明确说「要套自己的品牌设计系统时从 Neutral 开始」，它把配色 / 字体 / 圆角开放成 CSS 自定义属性，正好对接 Fluent 2 token。
- 主题映射：`src/styles/player.css` 的 `.videojs-player`，只映射官方公开的设置项，不依赖皮肤内部类名，升级 `@videojs/html` 不会破版。
- 封面要挂在 `<video-player poster>` 上；挂在 `<video poster>` 上皮肤读不到（只影响浏览器原生封面）。
- 调试：播放器是自定义元素 + Shadow DOM，DevTools 里勾上「Show user agent shadow DOM」才能看到皮肤内部。
- 换播放器：只改这两个文件，文章 frontmatter 的 `attachments` 结构不用动。
- 播客文章（`category: 播客`）例外：音频不内联播放器，标题下给一颗「播放本期」药丸，播放器是右下角一张卡片，见下面「播客的播放卡片」。

### 评论（自建，不再用 giscus）

早期用的是 giscus（GitHub Discussions 的 iframe），后来换掉了，原因很实在：国内访问 GitHub 慢、iframe 的样式改不进去（只剩几根线）、加载时要等一轮认证。现在是自己的 Node 服务，和后台同一个进程、同一份数据。

```
浏览器 ──POST /api/comments──▶ admin/server.mjs ──▶ data/comments.json
        ◀── JSON 列表 ────────  (限流 / 验证码 / 反垃圾 / 审核)
```

- **发一条评论只要三样**：昵称、邮箱、验证码（网址选填）。邮箱不公开，只用于生成头像和以后做回复通知；验证码是服务端出的加减法题，5 分钟有效。
- **会记录什么**：IP 的 sha256 前 12 位、地区、设备（浏览器 / 系统 / 桌面或移动）。前台只显示地区和设备；IP 只在后台可见，而且打了掩码。
- **审核**：默认人工（`data/comments.config.json` 里 `moderation: 'manual'`），后台通过后才出现在页面上；切成自动就即时生效，不用重启。
- **记住昵称和邮箱**：表单里默认勾着「记住昵称和邮箱」，输入时就按 400ms 防抖写进本机 `localStorage`（键 `pir-comment-identity`），下次进来自动回填并提示「已填入上次的信息」。取消勾选或点「清除」即删掉本机记录；网址也一起记，但可以随手改。
- **反垃圾**：蜜罐字段、敏感词表（引流 / 广告灰产 / 赌博金融）、链接超过 2 条或出现裸域名、一次性邮箱（mailinator / 10minutemail 之类）、疑似手机号或 QQ 微信、单字符连刷 15 个以上、24 小时内重复内容、页面加载到提交不到 1.5 秒，都会直接标成垃圾转后台。
- **限流**：同一 IP 1 分钟 1 条、10 分钟 3 条，全站 1 小时 40 条兜底；超了返回 429 并带 `retry-after`。计数落在 `data/comments.throttle.json`，服务重启不清零；同一个 IP 累计 3 次违规（硬发或判垃圾）自动拉黑 30 分钟。
- **楼中楼**：只做两层。回复挂在父评论下面，博主回复带「博主」标签、直接通过；通过父评论会连带通过它下面的待审回复，删除父评论会连带删除回复。
- **点赞**：每条已通过的评论一个「赞」，同 IP 只算一次，再点即取消（`likeIps` 存 IP 哈希，上限 5000 条）。未通过的评论点赞返回 404。
- **举报**：点「举报」确认后打 `/api/comments/:id/report`，同一 IP 对同一条只能报一次，单 IP 有一分钟级的限流。累计 3 次举报且原本已通过的评论会自动退回待审 —— 不直接删，交给人判断。后台列表里会显示「被举报 N」。
- **地区**：有 `cf-ipcountry`（Cloudflare）或 `x-vercel-ip-country` 时用请求头，本机访问记「本机」，都没配就是「未知地区」。想按 IP 精确查省/市，配 `COMMENT_GEO_API`。

#### 跳到评论区 / 回到阅读位置

文章标题下有一颗粒「评论」，点它平滑滚到评论区；右下角的浮动按钮这时变成「回到阅读位置」，点一下回到原来看的那一段。滚动判定用的是「有没有真正离开过原位」，所以回程动画经过原位时按钮不会闪。

单条评论可以复制链接（`/posts/xxx/#comment-<id>`），打开会自动滚到那条并做一次高亮。

#### 博主自己管评论

访客看到的是「赞 / 回复 / 复制链接 / 举报」；**浏览器里带着后台会话时**，操作行末尾多出博主的按钮：顶层评论可「置顶 / 取消置顶」，每一层都能「删除」（连带它下面的回复）。

- **认身份**：评论区先带凭据问一次 `GET /api/session`，拿到 token 才渲染这排按钮，访客看到一个字节都不多。cookie 不按端口隔离，所以后台（4322）登录过、前台（4321）就认，前提是两边都用 `127.0.0.1`。
- **置顶**：`PATCH /api/owner/comments/:id { pinned }`。排序规则是「置顶优先 → 置顶内部按置顶时间倒序 → 其余按时间正序」，分页切在这套排序之后，所以置顶条永远在首页第一条，不会翻页翻丢。楼中楼不能单独置顶（服务端会拒，提示「置顶它所在的楼层即可」），被置顶的评论在昵称后加一枚品牌色「置顶」徽章，卡片描边加重、左侧一道 2px 品牌色脊线。
- **删除**：`DELETE /api/owner/comments/:id`。按钮点第一下不删，变成红底「确认删除 · 含 N 条回复 · 3s」并开始每秒递减，3 秒内点第二下才真删，超时自动复位 —— 和后台 `dangerDialog` 同一个规矩。
- **安全**：`/api/owner/*` 既要会话 cookie，也要带 `x-admin-token`，且只放行本机来源（`127.0.0.1` / `localhost`）；没登录直接 403。CORS 的允许方法补了 `PATCH` / `DELETE`，允许头补了 `x-admin-token`。

#### 排队、分页与空态

评论区默认一页 20 条，底部「加载更多」按需追加（不整页刷新）。空的时候是一张说明卡，不画假评论；接口挂了会显示错误 + 重试，不会一直转圈。

#### 数据在哪、怎么迁

- `data/comments.json`：评论正文与状态（`pending` / `approved` / `spam`）。
- `data/comments.config.json`：审核模式、是否允许评论。
- 两个文件都是「临时文件写完再 rename」的原子写；文件损坏会自动改名成 `.broken-<时间戳>` 再重建空库，站点不会因为评论挂了打不开。
- `data/` 在 `.gitignore` 里，**不入库**。搬家 / 上线时把整个 `data/` 目录复制过去就行。

#### 上线时要注意

现在评论接口只监听 `127.0.0.1`。正式上线有两条路：

1. **同域反代（推荐）**：让 `/api/*` 打到 Node 服务，`PUBLIC_COMMENTS_API` 留空（走同源）。没有 CORS、没有跨站 Cookie 问题。
2. **独立子域**：把 `PUBLIC_COMMENTS_API` 改成公网地址。服务端已经允许跨源，但要在反代上限流，别让验证码接口被刷。

#### 评论通知（Telegram / Webhook）

`admin/lib/notify.mjs`。不开后台就永远不知道有人回复、有人举报，这一环补上的就是它。

- **通道**：Telegram Bot（`NOTIFY_TELEGRAM_BOT_TOKEN` + `NOTIFY_TELEGRAM_CHAT_ID`），或任意 Webhook（`NOTIFY_WEBHOOK_URL`，用 `NOTIFY_WEBHOOK_FORMAT` 选 `plain` / `feishu` / `dingtalk` / `wecom` / `bark` / `serverchan`，各家的 body 形状不一样，这里替你拼好）。两个都配就都发。
- **触发点**：新评论、新回复（`kind: reply`）、新举报、评论进了待审核。发送是 `void notify(...)`，不 `await` —— 前台提交不能因为机器人慢而变慢。
- **失败不埋坑**：单次 6 秒超时，失败只追加一行到 `data/notify.log`（256KB 轮转），页面上该成功的评论照样成功。通知永远不会回滚业务写入。
- **后台**：「设置 → 评论通知」显示已接通 / 未配置、走哪些通道、失败记录大小、`.env` 该写什么，还有一个「发一条测试」（`POST /api/owner/notify`，没配就回 502）。`GET /api/owner/notify` 只报「配了没、哪几条通道」，不回 token。
- 变量样例写在 `.env.example`，改完要重启后台进程。

### 主题切换

- **三态**：跟随系统 / 浅色 / 深色。Windows、macOS 和 Fluent 自己的设置页都是这么三选一；只有两态时，「白天手动、晚上跟系统」的人没有位置可站。
- 真相只有两个：`<html class="dark">`（样式看它）和 `localStorage['theme']`（存 pref）。`data-theme-pref` 记「选的是哪个」、`data-theme` 记「现在实际是什么」，按钮图标看前者、配色看后者。
- 初始主题：`<head>` 里的内联脚本（`BaseLayout.astro`）读 `localStorage` → 兜底 `prefers-color-scheme`，在首屏绘制前执行，不会闪白。
- 跟随系统是真跟随：挂 `matchMedia('(prefers-color-scheme: dark)')` 的 `change`，系统切了页面立刻跟着换，不刷新（只在 pref 为 `auto` 时生效，手动锁死的状态不会被系统抢走）。
- 切换逻辑：`src/components/ThemeToggle.astro`，按 `auto → light → dark → auto` 循环，切换后派发 `window` 的 `themechange` 事件。
- 站点主题色：真身在 `src/data/site.json` 的 `themeColor`，后台「设置 → 外观」改完 450ms 防抖自动保存，重写 `/brand/theme.json`，前台刷新即换色（色阶算法在 `src/lib/brand-core.mjs`，不用重新构建）。

### 界面风格（设计语言切换）

站点现在只记**一个 id**（`data/design.json` 的 `active`），四套设计语言共用一套组件：Fluent 2（已实现，也是基线）、Material 3、One UI、Liquid Glass（后三套目前是脚手架，样式文件留空）。目的不是一次写四套皮肤，而是先把接口定死，将来补皮肤时**不用动组件**。

- **契约**：每套风格只允许覆写一组中性变量 `--design-*` —— `radius-control`、`radius-card`、`elevation-card`、`elevation-flyout`、`motion-standard`、`motion-enter`、`state-hover`、`state-pressed`、`font-ui`。组件里写 `var(--design-radius-card)`，不写 `--borderRadiusLarge`，也不写死 8px。
- **兜底**：某个风格的 CSS 是空的 → `--design-*` 全部落回 `fluent2.css` 给的基线 → 页面不会烂，只是看起来仍然是 Fluent 2。后台把这个状态标成「脚手架」，选它时 toast 一句「接口已记住，样式待实现」。
- **目录只有一份**：`src/lib/design.mjs` 里写死 `DESIGN_SYSTEMS`（id / 名字 / 组织 / status / 说明）与 `DESIGN_TOKENS`，构建脚本、后台、前台都读这一份，别处不再复制。
- **两层生效**：构建时读 `data/design.json` 写进 `<html data-design>`（首屏就是对的值，不会闪一下 Fluent）；运行时 boot() 再取一次 `/brand/design.json`，和 `dataset.design` 不一致就改属性 —— 所以**后台改完前台刷新就换，不用重新构建**，和 `theme.json` / `festival.json` 同一套做法。
- **接口**：`GET /api/design`（当前 id、`ready`、契约变量名、四套清单）、`PUT /api/design {active}`（原子写 + 重写 `public/brand/design.json`，`dist/` 存在时同步一份）。
- **后台**：设置页「外观」卡里，深浅色下面一条分隔线接「界面风格」四张卡 —— 名称、组织、已实现/脚手架 chip、一句观感说明；点一下即保存，就地更新选中态。
- **加一套风格**：`DESIGN_SYSTEMS` 加一条 → `src/styles/design/<id>.css` 里 `[data-design='<id>']` 覆写 `--design-*` → `index.css` 加一行 `@import`。三处，完。

### 节日主题

到日子自动换，不需要重新构建：跨年、换天都靠浏览器自己按当天日期判断。

| 节日 | 日期口径 | 主题色 | 首页图案 | 特效 |
| --- | --- | --- | --- | --- |
| 元旦 | 12-31 – 01-01 | `#4f52b2` | 礼花筒 | 雪 |
| 春节 | 除夕 – 正月初六（2025–2045 公历表，按七天假期算） | `#c50f1f` | 红灯笼 | 雪 |
| 平安夜 · 圣诞 | 12-24 – 12-25 | `#107c10` | 圣诞树 | 雪 |
| 万圣节 | 10-31 | `#ca5010` | 南瓜灯 | 雨 |
| 购物季 | 06-16 – 06-18 · 11-09 – 11-11 · 11 月第 4 个星期五 | `#e3008c` | 购物袋 | 无 |
| 国庆节 | 10-01 – 10-07（七天假期） | `#a4262c` | 彩球拉炮 | 无 |

- **目录**：`src/lib/festivals.mjs`，一项节日 = 名字 + 配色 + 图案 + 特效 + 日期。固定日期写 `annual`（`['12-24','12-25']`，首尾倒过来就是跨年区间），农历或星期类写 `windows`（按年算好的 ISO 区间）。同一天命中多个时，目录里靠前的优先。
- **图案**：`public/brand/festival/<id>.png` —— 直接取微软官方 Fluent Emoji 的 3D 素材（`microsoft/fluentui-emoji`，MIT）：厚塑料质感的高光、单侧投影、无描边，和 Fluent 2 的材质语言同源。以前这里是自绘的 48 栅格线稿 + 一块方形底板，怎么调都像网页 icon，已整体换掉：没有底板、没有名字标签，只有一张悬空的物件 + 背后一层品牌色光晕 + 12 秒一循环的浮沉。
- **只下载命中的那张**：组件里只留一个空 `<img>`，运行时拿到今天命中的节日才把 `data-mark-base` 拼成路径塞进去，没节日的页面一个字节都不下。
- **运行时**：`scripts/festival-runtime.mjs`（`predev` / `prebuild` 调）把配置编译成 `public/brand/festival.json`，每个节日的色阶在这里一次算好；后台保存设置时重写同一份文件，前台刷新即生效。
- **接管方式**：`BaseLayout.astro` 的内联脚本同时取 `/brand/theme.json` 和 `/brand/festival.json`，命中节日时**节日色优先于站点主题色**，同时点亮首页右上角图案、派一个 `festival:weather` 事件；`FestivalWeather.astro` 收到后挂上自己那块 canvas。退出节日窗口自动回到站点主题色。
- **天气层**：全站只有一块 `<canvas class="festival-canvas">`（`FestivalWeather.astro`，`position: fixed` + `pointer-events: none`），雪片 / 雨丝 / 碎雪 / 雪雾 / 水珠 / 水花环共用一套粒子，上限 320 颗，每帧 `maintain()` 补足目标数。风每 3.5–7 秒换一次方向与强度，雨丝倾角（最大约 ±14°）、雨量与雪片横飘都跟着它走；密度按视口宽度分档（雪 116/84/50、雨 96/70/40 再乘风力系数）。画布按 `devicePixelRatio`（上限 2）放大，`prefers-reduced-motion` 时不挂载。
- **积雪是堆出来的**：每张卡（`[data-snow-surface]`）按 6px 分桶记一条积雪高度曲线（`Float32Array`）。雪片撞到卡片上边线（`hitSurface` 判上下帧跨越 `rect.top`）时，以落点为中心按余弦权重把这一段加厚（`deposit`，半径 5 桶），**单桶上限 9px**——只求边上薄薄一层，不堆成雪檐；没有新雪时按 0.05px/s 缓慢塌陷。绘制时按 x 在桶之间线性取样，再叠两段低频波做雪包，脊线用二次曲线连成缓坡。
- **圆角上不落雪**：卡片是圆角矩形，雪只堆在两条圆角之间的直边上。`readRadius()` 读 `border-top-left-radius` 得到半径（按百分比写的会换算成 px），`deposit` 直接丢掉落在圆角段的雪片，绘制时雪脊从 `left + r` 起、到 `right - r` 止，两端各用 10px 收成零高，薄霜也只铺这一段——圆角保持干净，不会被雪包住。
- **雪体的厚度感**：雪体压进卡面 4px，是自上而下的冷调渐变（下缘偏灰蓝），脊线补一道极淡的冷色描边（白卡面上靠它读出轮廓）、内侧压一道白色高光，剪进雪体再撒一层雪粒，最后从边线往下垫 12px 化开的薄霜。
- **滚轮风扇雪**：滚动时按**滚动速度**（`|deltaY| / 间隔`）而不是滚了多少算风蚀——每秒 550px 以下一点雪都不掉，快甩才起风：风蚀强度 `erode` 累积到上限 7，每帧按 `erode × 3.2px/s` 把整卡积雪一起削薄、并在 0.3 秒内衰减，同时从边线上抖落碎雪，读起来是「雪被风卷走」而不是「被抹掉」。慢慢滚不会把雪扫光。
- **横拖剥雪**：只在手贴着上沿 90px 内、横向位移大于 8px 且压过竖向 1.2 倍时才接管手势（竖划仍交给页面滚动，`touch-action: pan-y`）。卡片按三倍阻尼做橡皮筋位移（最多 ±22px），剥离量按 `|vx| / 900` 归一：慢拖只削掉一点、掉几粒雪屑（`crumb`），快拖才把接触区转成雪雾（`mist`，预生成的径向软贴图，浅色主题用冷灰蓝）；碎雪与雪雾都受重力与空气阻力。松手 340ms 回弹；拖动过就吞掉随后的 click，免得误开文章。刮雪期间这张卡暂停堆积，不然刚刮开的缺口会被新雪立刻补平。浏览器原生的「拖图片」会在手势中途 `pointercancel`，所以下雪时关掉卡内图片 / 链接的 `-webkit-user-drag` 并拦 `dragstart`。
- **雨水花**：雨点落在卡片上边线时一处画四件——3–5 粒水珠（受重力 780 与阻力抛起再落回）、一圈压扁后往外摊开的水花环（`ripple`，只给 55% 的落点配，否则边线上会排出一串规律的同心圈）、一层随雨量变厚的积水膜（`wet` 每次 +0.55，越湿越厚、上缘一线高光、按 0.22/s 蒸发）、以及水膜上跟着落点走的一段白光反光。
- **雨水花**：`.fx-splash` 由运行时定时生成，落点就是卡片的**上边线**（`getBoundingClientRect().top`），水一半在卡外、一半压在边上。一个落点画三件：一片很快散掉的湿痕 `.fx-splash__wet`（700ms）、沿边线向两侧铺开的水膜 `.fx-splash__edge`（`scaleX` 0.12→1）、四粒先抛起再落回的水珠 `.fx-splash__drop`（620ms，`--dx/--dy` 各不同）。早先那版是描边椭圆，读起来像胶囊不像水，已换掉。同一时刻最多 14 个，都带 `pointer-events: none`。
- **雪片的层次**：每片雪按 `depth` 决定半径（1.1–3.4px）、透明度（0.32–0.82）与下落速度（52–118px/s），画的是 32px 的径向渐变贴图而不是实心圆，近处大而虚、远处小而实，画面才有前后两层。
- **后台**：「节日」页（`/api/festivals`）三态 —— 跟随日期 / 固定某个节日 / 全部关闭，另有总开关和每个节日的单独开关；固定模式适合提前看效果或截图。
- **减弱动态**：`prefers-reduced-motion: reduce` 时 canvas 直接不挂载（CSS 也隐藏），只留图案与配色，没有任何循环动画。
- **加节日**：往目录里加一项，图放一张 256×256 的透明 PNG 到 `public/brand/festival/<id>.png`，保存一次即出现在后台清单，前台自动跟着走。

### 图片灯箱

`src/components/Lightbox.astro` + `src/styles/lightbox.css`，在 `BaseLayout` 里全局挂一次就行。

- 能点开的范围：`.prose` 正文图、`.post-cover__img` 封面，以及任何 `[data-lightbox-group]` 容器内的图。判断只看「渲染宽度 > 120px」，不看 `naturalWidth`——SVG 封面在很多浏览器里 `naturalWidth` 是 0，但它恰恰最需要放大。
- 同一容器（同一个 `.prose` / 封面区 / `[data-lightbox-group]`）内的图算一组，可以左右翻。
- 键盘：`Esc` 关、`←/→` 翻、`Tab` 焦点锁在三个按钮里，关掉后焦点还给原图。正文图和封面会被加上 `tabindex="0"` 和 `role="button"`，回车 / 空格也能打开。
- 手机：左右滑 60px 翻页，轻点关闭。
- 打开时给 `<html>` 加 `is-lightbox`：锁滚动，并把 `.post-fab` / `.to-top` 这类浮层淡出，免得在遮罩上留一块发亮的东西。
- 配色固定「深底 + 亮字」，不跟主题走。浅色主题下如果用中性色遮罩，说明文字就成了灰底灰字。

### 收藏与分享

- `src/components/PostTools.astro` 放在文章页 hero 底部（和标签同一行），两个按钮：收藏、分享。
- 收藏按「来人是谁」分两种，判断靠一次带凭据的 `GET /api/bookmarks`（`credentials:'include'`）：
  - **博主**（浏览器里带着后台会话）：点收藏写进后台的 `data/bookmarks.json`（`{ slug, title, category, date, minutes, at }`），`/bookmarks/` 列出全部，可单条取消、一键清空；换浏览器、换设备都还在。
  - **访客**：浏览器不允许网页替用户打开「添加书签」，所以点击只弹一张说明卡（`<dialog>`），告诉访客按 `Ctrl/⌘ + D` 或右键「添加书签」，并存进浏览器自己的书签。弹层里有「复制链接」，点遮罩或 `Esc` 关闭。
- **收藏页对所有人开放**：`/bookmarks/` 不再是「博主私页」——任何人进来都能看到作者收了哪些文章。`GET /api/bookmarks` 一律回 `{ admin, items }`，`admin` 只表示「你是不是本人」，页面靠它决定要不要显示「取消 / 清空」；访客看到的是只读列表，下面多一张讲 `Ctrl/⌘ + D` 的说明卡。写操作（加、删、清空）仍然只认本人。
- 接口在后台 `admin/lib/bookmarks.mjs` + `admin/server.mjs`：`POST /api/bookmarks` 要本机 Origin 且登录着（跨端口的 `127.0.0.1` 与 `localhost` 都放行，其它来源 403，没登录回「只有作者本人能改收藏夹」）。
- 站点用 `127.0.0.1` 打开前后台时，两边的 cookie 才算同一个站点；一个用 `localhost`、一个用 `127.0.0.1` 会被判成访客。启动器（`launcher/`）里统一走 `127.0.0.1`，所以正常用不会有这个问题。
- **分享面板**：点「分享」弹一张 `<dialog>`，六个平台一行 —— 微信、微博、X、Telegram、豆瓣、复制链接。每个平台是一块品牌色圆角方块 + 白色单笔图标 + 一行小字，和 Fluent 的「品牌按钮」同一套做法；手机上 520px 以下掉成 3×2。
  - **微信**不跳转，点开出二维码（`qrcode-generator` 动态 import，`createSvgTag()` 出 SVG，衬底固定白，深色模式也能扫）；库没加载上就退成一行文字提示，不会变成空白框。
  - **系统分享**：`navigator.share` 存在时才显示这个按钮；触屏设备点「分享」直接拉系统面板（那才是手机上「分享到哪儿」的标准入口），桌面才开面板。
  - 打开面板时焦点落在第一个平台块上，而不是「关闭」——默认操作不该是「关掉它」；底部两个按钮在手机上并排等宽，不竖着堆。
  - 复制仍是 `clipboard` → `textarea + execCommand` 三档降级，保证按钮一定有反馈。
- **书单分组**：收藏不再是平铺一串链接。`data/bookmarks.json` 多一个 `collections: [{ id, title, lead }]`，每条收藏带 `collection` 字段指向其中一份；前台 `/bookmarks/` 按书单渲染（标题 + 一句导语 + 篇数），没有归属的落在最后一份虚线「未分组」里。
  - 本人视角每行右侧有一个书单下拉（`POST /api/bookmarks { action: 'collection', slug, collection }`，选完立即生效，不用重新构建），以及「管理书单」弹层：每份书单可改标题 / 导语 / id（留空自动生成），可增可删，保存走 `POST { collections: [...] }`；删掉一份书单时里面的收藏不会消失，只是回到「未分组」。
  - 访客视角同一页、同样分组，只是没有下拉和删除按钮 —— 书单本身就是公开的阅读路线。

### 点赞

- `POST /api/likes { slug }`，`admin/lib/likes.mjs` 存在 `data/likes.json`：`posts[slug] = { total, days: { 'YYYY-MM-DD': n }, ips: [hash] }`。
- **双去重**：服务端按 IP 的 `sha256` 前 16 位判重（每篇最多记 2000 条），浏览器再记一条 `localStorage.pb-liked:<slug>`；重复点只回当前数字，`counted: false`，不会把计数刷上去。
- 日粒度只留 400 天，写盘时顺手裁掉，文件不会无限长。
- 按钮在文章页 hero 底部的工具条里，已赞是品牌红（深色模式换浅一档），点下去有一次 320ms 的缩放反馈，文案从「赞」变「已赞」，`aria-pressed` 跟着走。
- `GET /api/likes` 一次回全部计数，列表页不用逐篇请求；后台「数据」页的排行里也会带一行「N 赞」。

### 阅读设置

`src/components/ReadingSettings.astro`，右下角那颗「Aa」——位置在「回到顶部」上面一格，不跟它抢。

- 三组开关：**字号**（小 / 标准 / 大）、**行距**（标准 / 宽松）、**字体**（无衬线 / 衬线）。取的是 `zoom`（0.94 / 1 / 1.08）而不是改 `font-size`，因为正文里混着图片、代码、表格，改字号只会把它们一起弄乱；行距与衬线走 CSS 变量覆盖。
- 存在 `localStorage.pb-reading`，只影响这台浏览器；`<html data-read-*>` 承载状态，`BaseLayout.astro` 里一段 `is:inline` 的早期脚本先把值写回去，避免「先按默认排版、再跳一下」。
- 面板从按钮上方展开，正常滚动时自动收起（放大字号后它会顶出屏幕）。
- ⚠ 踩过的坑：`<html>` 上也挂着 `data-read-size` / `data-read-leading` / `data-read-serif`，所以按钮的选择器必须写成 `.read-seg__btn[data-read-serif]`。用裸的 `[data-read-serif]` 时，`closest()` 会一路找到 `<html>`，三组按钮全被当成「改字号」，改行距和字体没有任何反应。

### 版权与转载声明

`src/components/PostLicense.astro`，挂在文末、系列卡之前：

- 上半是作者行（头像、名字、一句 bio）与「关于作者 →」；下半是 `CC BY-NC-SA 4.0` 徽章（链到 creativecommons 的 deed 页）+ 一句「转载请注明作者与原文链接，不得商用，改作需同许可共享」+ 原文地址与发布 / 更新时间。
- 原文地址用 `SITE.url` 拼，域名一换全站跟着换；没配域名时是 `example.com`，上线前记得改。
- 只吃构建期数据，不额外请求。

### 公告

写到首页顶部的公告条，后台「公告」页维护。**构建时数据 + 运行时 JSON 混合**：真相在 `data/announcements.json`，后台每存一次就重写 `public/brand/announcements.json`（`dist/` 存在时同步写一份），和 `theme.json` / `festival.json` 是同一套做法——**发布即生效，不用重新构建**。

- **字段**：`id`、`title`（≤80）、`body`（≤600，换行保留）、`image`（媒体库路径）、`url` + `urlLabel`（站内 `/posts/…` 或站外完整地址）、`pinned`（是否置顶到首页）、`startAt` / `endAt`（`YYYY-MM-DDTHH:mm`，都可留空）、`createdAt` / `updatedAt`。
- **到点自动下线**：状态不落库成布尔值，而是浏览器端按 `startAt` / `endAt` 现算（`announcementState()` → `live | scheduled | ended | off`），所以过期不需要回后台点一下、也不需要重新构建；`pinned` 关掉就只是「存着但不置顶」。
- **首页卡片**（`src/components/AnnouncementCard.astro`）：取 `/brand/announcements.json`，只渲染 `live` 的，最多 3 条；左侧一道 3px 品牌色条 + 6% 品牌色径向渐变，标题、正文 3 行截断、可选配图（16:10）、可选按钮；右上角 × 关闭后按 id 记进 `localStorage`（`announce-dismissed`），不再出现；「全部公告」链到 `/archive/#announcements`。
- **归档页**：构建时用 node `fs` 直接读 `data/announcements.json`，新老公告全列、可展开看正文与配图，过期的标「已结束」——首页只留正在公告的，归档负责记住说过什么。一条都没有时整节不渲染（不显示「公告 0 条」）。锚点补了 `scroll-margin-top`，从首页跳过来不会被 sticky 顶栏盖住。
- **接口**：`GET /api/announcements`（带 `state` 与统计）、`POST /api/announcements`、`PUT|DELETE /api/announcements/:id`；写入校验「结束时间要晚于开始时间」，落盘走 tmp + rename 原子写，坏文件先备份成 `.broken-<时间戳>`。
- **后台**：「公告」页有置顶中 / 待开始 / 已结束 / 不置顶四个计数、公告行（状态徽章 + 时间段 + 配图与外链标记）、右抽屉编辑器（正文带字数、配图从媒体库选、开始/结束用 `datetime-local`、置顶开关），删除走 `dangerDialog` 的三秒倒计时。
- **两处容易踩的坑**（记在这里免得再犯）：公告卡是 JS 拼 `innerHTML`，Astro 的 scoped 样式加不上 `data-astro-cid-*`，样式必须 `is:global` 且选择器锁在 `.announce` 下；`.announce { display:block }` 会盖掉 `hidden` 的 `display:none`，要补一条 `.announce[hidden]{display:none}`。
### 移动端导航抽屉

`src/components/NavBurger.astro`（触发钮）+ `src/components/MobileNav.astro`（面板与脚本）+ `src/styles/drawer.css`。

- 断点：**< 1024px 用抽屉，≥ 1024px 用顶栏横排导航**。顶栏现在七项（首页 / 分类 / 标签 / 系列 / 归档 / 收藏 / 友链），768 那档早就挤到贴边，所以断点放在 `lg`，不是 `md`。
- 触发钮在顶栏**最左**：面板从左侧推出，按钮跟着放左边才不反直觉（Fluent 的移动端导航也是左上角汉堡）。两者拆成两个组件，脚本靠 `[data-nav-open]` 全局找按钮。
- 面板里有全部导航项（当前页带实心卡选中态和 `aria-current`）与底部的「切换外观」。**分类不再平铺在「关于」下面**，而是「分类」这一项的子级：点右侧箭头展开（`grid-template-rows: 0fr → 1fr` 过渡，不写死高度），在分类相关页面上进来就默认展开；父项只有停在 `/categories/` 索引页时才是激活卡，进到具体分类时只高亮子项，避免两张实心卡叠在一起。
- 视觉照后台侧栏抄，不是另设计一套：同一份 acrylic-strong（`blur(40px) saturate(1.4)` + 半透明底 + 噪点）、左上角同一束品牌光、列表 2px 间距 + `radiusLarge`、选中项是「实心卡片 + `shadow2` + 左侧 3px 品牌竖条」而不是品牌淡色块、遮罩是中性反色 26% + `blur(8px)`。改后台 `.nav` 的配方时，这里要跟着改，两边才不会被改出差异。
- **滚动条补偿**：开抽屉时锁滚动（`html.is-drawer { overflow: hidden }`）会让经典滚动条那 15px 被收回，整页横向抖一下。所以 `open()` 里先量 `innerWidth - clientWidth`，把差值写到 `documentElement.style.paddingRight`，关闭时清掉；用 overlay 滚动条的平台差值为 0，自然不补。
- 三个坑写在这里：
  1. 顶栏有 `backdrop-filter`，会给 `position: fixed` 的后代造一个包含块。抽屉留在 `header` 里就只会有顶栏那么高，所以脚本里第一件事是 `document.body.append(drawer)`。
  2. `.nav-burger` 的显隐用「默认 `display:none` + 媒体查询打开」，不要依赖 Tailwind 的 `md:hidden`：`drawer.css` 在 tailwind 之后加载，同权重会把隐藏覆盖掉。
  3. 收起的分类是 `overflow: hidden` 裁掉的，`offsetParent` 依然在，所以折叠时给容器上 `inert`（并让 Tab 循环跳过 `[inert]` 里的元素），否则键盘会 Tab 进看不见的链接。另外品牌副标题的类名是 `.drawer__tagline`，别叫 `.drawer__sub` —— 那是展开容器的名字，撞过一次。
- 交互：`Esc` 关、`Tab` 在面板内循环、点遮罩 / 关闭钮 / 任意链接都关，拉到 ≥1024px 自动关，关闭后焦点还原到汉堡钮；「切换外观」借的是顶栏那颗主题按钮，主题逻辑只留一份，点完抽屉不关。

### 顶栏的作者头像卡

`src/components/AuthorCard.astro`（结构 + 定位 + 键盘）+ `src/styles/persona.css`，挂在 `Header.astro` 里主题按钮的右侧。

- 内容全部来自 `src/config.ts` 的 `SITE`：`author`（署名）、`avatar`、`authorBio`、`links.github / mail / douyin`。改文案改配置，换头像只替换 `public/media/images/avatar.jpg`。
- 三条账号行是「图标 + 账号」，**不写「GitHub / Mail / 抖音」文字标签**：图标已经说明了是什么，再挂一行标签只是占宽度，面板还得为此加宽。面板现在 `min(17.5rem, calc(100vw - 1.5rem))`（≤480px 时 `16rem` 起），长账号单行省略。
- 顶栏导航里**没有「关于」**：头像浮层底部的「关于我」是唯一入口，页脚也有；导航再放一遍就是同一件事说两次。`/about/` 页面本身仍在，可直接访问、可被搜索收录。
- 面板同样 `document.body.append(panel)`：顶栏的 `backdrop-filter` 会给 `position: fixed` 的后代造包含块，留在 `header` 里会被裁成一条（和移动端抽屉是同一个坑）。
- 定位：右边缘对齐头像，顶部不低于 72px（顶栏 64 + 8px 缝），窄屏左右各留 12px，靠 `clamp()` 一次算完，窗口缩放时重算。
- 交互：鼠标移入开、移出 160ms 关；点击 / `Enter` 开合，`↓` 聚焦第一项，`Esc` 关并把焦点还给头像；外部点击、焦点移出、窗口 resize 都会关。收起时面板加 `inert`，Tab 不会走进看不见的链接。
- 抖音只给了号、没有稳定的主页地址，所以那一行做成「复制 ID」：复制后按钮文字变「已复制」，1.6 秒后复原。

### 播客的播放卡片

`src/components/media/PodcastDock.astro` + `src/styles/podcast.css`，只在 `category: 播客` 的文章页渲染（`PostLayout` 判断）。

- 入口在**标题头**，不在文末：摘要下面一颗 `2.25rem` 高的品牌淡色药丸 `.listen-chip`（`1.5rem` 品牌圆底 + `0.75rem` 白色三角 + 「播放本期」+ 时长），带 `data-podcast-play`，由播放卡片里的脚本统一绑定。读者不用先滚到文末才知道这期能听，按钮也不是一个大三角。
- 位置：宽屏贴在右下角那列浮动钮（`.post-fab` / `.to-top`，占 right 2–4.75rem）的**左边**，`right: 5.5rem`、`bottom: 2rem`（底边与 `.to-top` 齐平），与按钮留 13px 空隙；窄屏改成**屏幕正下方居中**，`left: 50%` + `translate: -50% 0`、`bottom: 1rem`，宽 `min(15.5rem, 100vw - 5.5rem)`，右边那列浮动钮落在空档里。居中用的 `translate` 和进场用的 `transform` 分开写，动画才不会把 -50% 覆盖掉。
- 手机上卡片就压在底部正中，评论提示条（同样底部居中、`bottom: 1.5rem`）会整块盖在卡片上，所以卡片出场时给 `<html>` 挂 `has-dock`，把提示条抬到 `bottom: 10rem`。这个类**只管提示条**，不再像旧版那样推浮动钮。
- 结构三段：`__head`（44px 封面 + 封面底部渐隐遮罩上的等化器，`linear-gradient(to top, rgba(0,0,0,.62), rgba(0,0,0,.12) 70%)`、条宽 2.5px）/ `__track`（fill + knob）/ `__foot`（2rem 品牌圆播放钮 + `0:02 / 1:41` + 右侧下载）。
- 动效：进场 `translateY(.875rem) scale(.94)` + opacity，`transform-origin` 跟着停靠方向走（宽屏 `bottom right`、手机 `bottom center`），300ms `curveDecelerateMid`；收起反向走完再 `display:none`（也是 300ms，早了会「啪」一下）。播放中面板跑 4.2s 无限 `dock-breathe`（品牌色 10% 外扩 3px 呼吸光），进度条 fill 带一层品牌色外发光，等化器三根条各自的 `scaleY` 相位错开，播放/暂停两个 glyph 绝对定位叠放做 opacity + scale 交叉淡入。`prefers-reduced-motion: reduce` 关掉呼吸和过渡。
- 附件区不再重复一个播放器：`AttachmentList` 的 `variant="podcast"` 把 `audio` 降级成一行「文件名 + 大小 + 下载」的 bare 行（不加分隔线、不渲染说明主体），另给 `<noscript>` 一条原生 `<audio controls>` 兜底。
- 交互：空格切播、`←/→` ±5 秒、`Shift` 再 ±30 秒、`Home/End` 跳首尾；进度条可拖动，`setPointerCapture` 放在 `try/catch` 里——合成事件下它会抛错，抛了也不该把 seek 一起废掉。关掉卡片会 `pause()`，再点标题下的「播放本期」重新唤起并接着放。
- 期号从标题正则 `慢半拍\s*(\d+)` 读，读不到就写「特别篇」；时长从前台 `note` 里的「N 分 M 秒」抠。别按列表下标倒推期号，插一篇特别篇就全偏。
- 坑：Astro 开发工具条默认钉在底部正中，会盖住卡片还会吃掉点击，所以 `astro.config.mjs` 里关了 `devToolbar`。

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

### 图片的响应式管线

原图是 4K 截图，单张 800KB+。每次构建都现转太慢，所以拆成「前置脚本 + 渲染期挂插件」两半：

| 角色 | 文件 | 干什么 |
| --- | --- | --- |
| 前置脚本 | `scripts/media-optimize.mjs` | 把 `public/media/images` 下的照片转成 640 / 960 / 1440 三档 WebP（q80），落在 `public/media/variants/`，并写清单 `src/lib/generated/media-variants.json` |
| 正文 | `src/lib/rehype-responsive-images.mjs` | 渲染 Markdown 时读清单，给 `<img>` 补 `srcset` / `sizes` / `width` / `height` / `loading=lazy` |
| 组件 | `src/lib/images.ts` 的 `responsiveImage()` | 给卡片封面这类组件图生成同样的 srcset（`PostCard` 已接） |

挂法在 `astro.config.mjs` 的 `markdown.processor`：Astro 7 起顶层 `markdown.rehypePlugins` 已废弃，要写 `unified({ rehypePlugins: [...] })`（来自 `@astrojs/markdown-remark`）。

几个刻意的取舍：

- **前置而不是构建期**：按源文件 `mtime + size` 缓存（`node_modules/.cache/media-opt.json`），只有改过的图才重转，正常一次不到 1 秒
- **小于 760px 宽的图、多帧图跳过**：放大没意义，动图转 WebP 会只剩第一帧
- **产出不进 git**：`public/media/variants/` 与 `src/lib/generated/` 都在 `.gitignore` 里，`predev` / `prebuild` 会自动补齐
- **`width`/`height` 是原图尺寸**：浏览器在图片到达前就能把版面占住，长文不会边读边跳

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

品牌色只有一处真相：`src/data/site.json` 的 `themeColor`。整套色阶由 `src/lib/brand-core.mjs`（纯 JS，`brand-core.d.mts` 给类型）算出来，`src/lib/brand.ts` 只是给前台用的薄封装——前台、后台、构建脚本共用同一份台阶，不会出现两套算法。

- 构建时：`BaseLayout` 把色阶作为内联 `<style>` 注入（首屏不闪），`theme-color` meta 跟着变。
- 运行时：`scripts/theme-runtime.mjs`（`predev` / `prebuild` 自动跑）和后台保存主题色时都会写 `public/brand/theme.json`（`themeColor / css / meta / ramp`）。前台加载后再 `fetch('/brand/theme.json', { cache: 'no-store' })`，颜色和注入的不一样就换掉 `<style id="brand-runtime">`、改 `data-brand`、更新两个 `theme-color` meta。
- 所以 **改完刷新前台就生效，不用重新构建**：后台「设置 → 外观」点色即预览（换 `#brand-theme` 样式表，走后台现算的 `/assets/brand-theme.css?hex=`），450ms 防抖后自动落盘，状态行会显示「已保存 · 前台刷新即生效」。

直接改 `src/data/site.json` 也可以，那种情况跑一次 `npm run build` 或 `npm run dev` 把 `theme.json` 重新生成即可。深浅两套值都由同一个色值算出来，不用再手填一堆 `--colorBrandBackground2`；`src/styles/theme.css` 末尾那份注释模板仍保留，用于需要把某一档手动钉死的场合。

站点名、副标题、描述、作者头像与简介、GitHub / 邮箱 / 抖音、归档与收藏是否进导航，同样在 `src/data/site.json` 里，也可以在后台「个人」页改——那份文件就是站点身份的唯一数据源。

### 站点标识

站点标记（`p` 连体字形）只有一份源图，所有出现位置都用同一套导出的 PNG，不各画一份：

| 位置 | 用的文件 | 画法 |
| --- | --- | --- |
| 浏览器标签页 | `public/favicon.ico`（16–256 多尺寸）、`public/brand/icon-32.png`、`icon-192.png` | 品牌色圆角方块 + 白色标记 |
| iOS 添加到主屏 | `public/brand/icon-180.png` | 同上 |
| Web App Manifest | `public/site.webmanifest` 指向 `icon-192/512` | 同上 |
| 顶栏 | `public/brand/mark-white.png` | 顶栏自带的 `size-8 rounded-lg bg-brand` 方块里放 24px 白色标记，方块始终跟主题 token 走 |
| 本地后台 | `admin/ui/brand-mark.png` | `.brand__mark` 30px 品牌色方块 + 22px 标记（`background-size` 控制） |
| 启动器 | `launcher/Assets/app.ico`（exe 图标）、`Assets/mark-tile.png`（标题栏 18px） | 同一张方块图 |

标记按尺寸做了光学修正：16–24px 占方块 62%，25–48px 占 68%，更大尺寸占 75%，
小尺寸留出呼吸空间才不会糊成一团。方块圆角是边长的 22.5%，与 Fluent 的 app icon 观感一致。

换图或换色不用手改任何文件，跑一次导出器就会把上面全部文件重写（含 `app.ico`，
启动器需要再 `dotnet publish` 一次才带上新图标）：

```powershell
cd X:\Coder\Java\Pirrorism_Blog
X:\Programs\dotnet\dotnet.exe run --project scripts/brand-icons -- "D:\path\to\logo.png" "#0f6cbd"
```

源图透明底或纯白底都行（白底会用亮度反推 alpha），会自动裁到标记外框并补成正方形。
换色时把第二个参数改成新品牌色，同时把 `--colorBrandBackground` 也改掉，两边要一致。

---

## 八、上线准备（还没上线时就能做完的部分）

代码里**没有一个硬编码域名**，只剩一个开关：

```ini
# .env
SITE_URL=https://你的域名          # 不要带结尾斜杠
# BASE_PATH=/仓库名                # 只有 GitHub Pages 子路径部署才需要
```

没配 `SITE_URL` 时构建会打一条警告、回退到 `https://example.com`，站点本身照常跑 —— 这样「还没上线」和「已经上线」只差 `.env` 里一行。`astro.config.mjs` 用 `loadEnv` 读它（配置文件比 Vite 早执行，拿不到 `import.meta.env`），之后 canonical、`og:url`、sitemap、robots、RSS 会一起改过来。

| 上线时自动就有的东西 | 怎么来的 |
| --- | --- |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts`：首页与分页、分类/标签/归档/收藏/关于、五个分类页、全部标签页、每篇文章；`lastmod` 取 `updatedDate ?? pubDate` |
| `/robots.txt` | `src/pages/robots.txt.ts`：放行全站，关掉 `/admin/` 与 `/pagefind/`，末尾写上 sitemap 的绝对地址 |
| JSON-LD | `src/lib/seo.ts` 造 `BlogPosting` + `BreadcrumbList`（文章页）、`WebSite` + `Person`（首页）、`Person` + `BreadcrumbList`（关于页），`@id` 统一指向首页的 `#author` / `#website`，多个页面不会互相打架 |
| 分享卡 | `/og/<slug>.png`：构建时用 sharp 把一段 SVG 光栅化成 1200×630 的 PNG，配色跟文章分类走（命中节日时用节日色），共 22 张（每篇文章 + 一张站点默认卡） |
| 订阅源 | `/rss.xml` 全文（含 `content:encoded`、封面、音频 `enclosure`、分类与标签）、`/categories/<slug>/rss.xml` 五个分类源、`/comments/rss.xml` 最新评论（`approved`、剥掉邮箱/IP/设备、最多 50 条） |

页面 `<head>` 里 OG / Twitter 是成套的：`og:image` 带 `width`/`height`/`alt`/`locale`，Twitter 用 `summary_large_image`。`alt` 不写空串 —— 微信、Slack、Discord 里裂图时显示的就是它。

部署本身（GitHub Pages / Nginx）仍然只是「发布 `dist/`」：构建跑 `npm ci && npm run build`，Pagefind 索引和 `og/` 会一起产出。

---

## 九、本地后台

写文章、管文章、看统计都在 `http://127.0.0.1:4322/`，**只在本机跑，不参与 Astro 构建，也不上线**。

### 启动

双击 `PirrorismLauncher.exe`，选「开发站点」或「仅后台」，也可以直接 `npm run admin`：

```bash
npm run admin
```

只开后台时右上角「打开站点」仍然能用：后台先探 4321 / 4331，发现前台没起就问一句，然后自己拉一个 dev server（`admin/lib/dev-supervisor.mjs`），等端口可连再把标签页指过去。这个 dev server 跟着后台窗口走——关掉后台窗口，它也会被一起收掉，不会留个孤儿进程占着 4321。已经用启动器选「开发站点」起过前台的话，点按钮直接开新标签，不会重复启动。

### 为什么是独立服务

内容的唯一真相仍然是 `src/content/blog/*.md` + git。后台**没有数据库**，它就是「安全的 Markdown 编辑器 + git 操作面板」：

- 保存 = 原子写回 `.md`（frontmatter 用 `yaml` 解析、序列化手写，保证回写不产生无意义 diff）
- 发布 = 构建 → 提交 → 推送，三步都要手动确认，不会偷偷推送
- 统计 = 直接扫描本地 Markdown 算，离线可用、零外部依赖

所以不存在「后台改了、站点没变」这种双份真相的问题。

### 登录

账号 `allen`，密码来自项目根目录 `.env` 的 `ADMIN_PASSWORD`。

**第一次启动会自动生成一个随机密码写进 `.env` 并打印在控制台**，改密码就改这一行然后重启服务。会话是自签名的 `pir_admin` cookie（HttpOnly、SameSite=Lax，HMAC 用 `ADMIN_SESSION_SECRET` / `ADMIN_PASSWORD` 派生），登录页勾「30 天内记住我」就是 30 天，不勾是 12 小时；因为签名密钥是固定的，重启服务不会被踢下线。连续输错 8 次锁 5 分钟。所有写操作还要额外带 `x-admin-token` 头与会话 token 对齐，算第二道 CSRF 锁。

服务只监听 `127.0.0.1`，不要在路由器/内网穿透里把它暴露出去。

### 有什么

左栏按用途分四组：**概览**（仪表盘、数据）/ **内容**（文章、评论、分类与标签、媒体库）/ **站点**（公告、友链、节日、个人）/ **维护**（内容体检、构建与发布、设置）。分组只是往上挪了位置，路由没变；收起侧栏时组名收成一条 1px 分隔线。

| 页面 | 能干什么 |
| --- | --- |
| 仪表盘 | 篇数/字数/草稿/媒体体积四个指标、写作节奏热力图（近 28 周）、分类与标签分布、最近编辑；两张图卡共用行高，底部留白用归档与体检提示补齐。右下「内容体检」卡与体检页同一套判定：右上写 `分数 · 条数`，列前 4 条，底下同一句评语 |
| 个人 | 只改「人是谁」：前台头像（从媒体库选或上传）、称呼、一句话简介、所在地、三项联系方式，右侧是顶栏头像卡的实时预览；站点页面开关与归档统计已经搬到「设置 → 站点与页面」 |
| 数据 | 总阅读 / 今日 / 近 7 天 / 近 30 天四张卡，阅读趋势可选近 30 天 / 本季度 / 近一年，带环比与同比、日均、峰值（手写 SVG，有描线动画）；Top 10 阅读排行、一键导出 JSON 备份。趋势图按容器实测像素画（`viewBox` 与 CSS 宽度 1:1），所以 11px 的字和 1.75px 的线在任何窗口宽度下都不被缩放；悬停出竖直辅助线与读数 |
| 文章 | 搜索 + 分类 / 状态 / 排序收进一条工具条；表头三列可排序并粘在滚动区顶部；勾选后才出现批量条（发布、转草稿、改分类、删除）；新建、复制 |
| 评论 | 待审/已通过/垃圾三个筛选、搜索、按文章筛选、每页 20 条分页、批量通过/标垃圾/删除（勾选后才出现批量条）、行内编辑昵称与正文、抽屉里回复、删除、一键切换人工/自动审核；每行动作收成「通过 / 回复 / ···」菜单；导航上有待审数徽章 |
| 编辑器 | 左边写 Markdown、右边实时预览，≤1100px 收成「写 / 预览 / 信息」三档；frontmatter 表单（标题/摘要/分类/标签/日期/草稿/定时/目录/封面/附件）；`Ctrl+S` 保存；工具栏还有「修订历史」（`git log` + 单篇 diff + 一键恢复，恢复前自动备份到 `data/restore-backup/`）与「预览链接」（把编辑器里未保存的内容生成一个带 token 的临时页面） |
| 分类与标签 | 一页两个 tab（分段控件）：分类是五张卡，引用数、字数分布、草稿徽章、`查看文章` / `分类页`，以及「隐藏」——只从导航、分类菜单、首页分类带和总览撤下入口，文章、分类页与 RSS 不动（页面顶部用 InfoBar 说清这件事）；标签是 51 个标签的引用排行 + 标签云 + 「怎么写标签」。原来的 `#/categories`、`#/tags` 旧哈希仍能打开，会落到对应 tab |
| 媒体库 | 拖拽上传到 `public/media/{images,audio,video,files}`，搜索 + 类型筛选（下拉带各类计数）+ 分页，多选与全选删除；点开单个媒体可在抽屉里预览大图、上一张/下一张（←→ 键）、复制路径、替换文件；批量或单选「压缩 / 转 WebP」（质量滑杆 + 640/960/1440 三档 + 可选覆盖原图）。压缩生成的派生文件在 `variants/`，默认不列出来（要管就打开「含派生文件」）；视频卡用 `<video preload="metadata">` 取第一帧当封面 |
| 公告 | 首页顶部的公告条：标题、正文、配图、外链与按钮文字、开始/结束时间、是否置顶；四个状态用 Tag 计数（置顶中/待开始/已结束/不置顶）并给一句「当前首页展示 N 条」，保存即重写 `/brand/announcements.json`，首页刷新就出现，到点自己下线，旧的留在归档 |
| 友链 | 按顺序维护 `src/data/links.json`：拖动手柄或 ↑↓ 键调顺序，头像块 / 站名 + 一句话 / 域名一行一站，编辑走抽屉表单，删除走确认框，底部「加一条」与「保存全部」，写 `PUT /api/owner/links`，前台重新构建后生效 |
| 节日 | 今天命中哪个节日、生效的色/图案/特效；三态（跟随日期 / 固定某个节日 / 全部关闭）+ 总开关 + 每个节日的单独开关，「钉在哪个节日」不可用时用 InfoBar 解释，保存即重写 `/brand/festival.json`，前台刷新就换主题 |
| 构建与发布 | 一键 `astro build`（实时进度 + 按行着色的日志、复制日志、取消构建）、看 git 变更摘要与逐文件 diff、写提交信息后提交、再推送；本地没有领先远程的提交时，推送按钮上方直接说清原因 |
| 内容体检 | 扫全站出一份清单：死链（正文里的 `/posts/…`、`/media/…` 目标不存在）、封面丢失、图片缺替代文本、摘要过长/缺失、标题重复、孤岛文章（没有其它文章链到它）、日期在未来却已发布、frontmatter 损坏；给一个分数，按错误/提醒/建议筛选，每行都能直接跳去改 |
| 设置 | 左栏五项：站点与页面（站点身份、归档/收藏入口、归档分布）、外观（预设色 + 自定义十六进制 + 取色器 + 色阶预览 + 深浅色切换，点色即预览、自动落盘）、评论与通知、自动化（定时构建）、本机与数据（运行时、数据文件、账号、快捷键、数据都在哪）；窄屏左栏变横向可滚的 tab |
| 全局 | `Ctrl+K` 打开命令面板：页面、动作（新建文章 / 构建站点 / 切换主题）、文章、分类、标签一起搜，↑↓ 选择、Enter 跳转、Esc 关闭 |

#### 五个后台工具怎么用

- **修订历史**（`admin/lib/history.mjs`）：`git log --follow` 取这一篇的提交，点一版看 `git show --unified=3` 出来的 diff；「恢复」先把当前文件另存到 `data/restore-backup/`，再原子写回，**不会自动提交** —— 恢复完自己去「构建与发布」看 diff 再决定要不要留。
- **内容体检**：只报能判定的事实，不打文笔分。孤岛是「按正文里的 `/posts/<slug>` 内链」算的，所以故意不互链的文章会一直挂着这条建议，属于预期。
- **草稿预览链接**（`admin/lib/preview.mjs`）：令牌是 9 字节随机串，页面存在 `data/previews/<token>.html`，默认 72 小时（可选 1/3/7 天），吊销即删。用 `noindex` + 严格 CSP，只有拿到链接的人能看。
- **媒体优化**（`admin/lib/image-pipeline.mjs`）：靠 `sharp`，默认在原目录旁生成 `名字.webp` 与 `名字-宽度.webp`，只往小了做；勾「覆盖原图」才原地重编码（jpeg 走 mozjpeg，png 走 compressionLevel 9）。视频不做，本机没有 ffmpeg。
- **定时构建**（`admin/lib/scheduler.mjs`）：只认勾了「到点自动发布」的草稿，到这个日期就转正式并跑构建。为什么不是「所有草稿到点都发」—— 草稿里常年躺着残篇，日期多为随手填，那样等于把垃圾桶倒在首页上。

想把预览链接发给同网段的人，启动时加 `ADMIN_LAN=1`（见 `.env.example`）：后台改听 `0.0.0.0`，预览地址换成局域网 IP。默认只听本机。

删除评论、文章、媒体这类不可逆操作一律走 `dangerDialog`：红色标题、列出受影响的条目、**3 秒倒计时结束才允许点确认**，误触不会直接删掉东西。

「数据」页的导出走 `GET /api/admin/export`：把文章元信息、`views.json`、`comments.json` 和审核设置打成一份 JSON 下载（文件名 `pirrorism-backup-<日期>.json`）。正文本身在 git 里，所以不重复打包。

界面材质和前台是同一套配方：整页铺一层 Mica（底色 + 极淡品牌光晕 + 3% 噪点），侧栏是 Acrylic-strong（`blur(40px) saturate(1.4)` + 半透明底 + 噪点），顶栏是 Acrylic（`blur(30px) saturate(1.25)`），对话框和抽屉同理 —— 所以「模糊」下面真的有东西可以糊，不是给纯色加滤镜。侧栏可收起成 72px 图标轨道（点标题右侧的箭头，或 `Ctrl+B`），收起状态记在 localStorage，悬停有自绘 tooltip。

`Ctrl+K` 全局搜索，`Esc` 关弹层。视觉全部复用前台的 `src/styles/fluent-tokens.css`（后台通过 `/assets/fluent-tokens.css` 直读同一份文件），所以深浅色和前台一致，改品牌色只改一处。

---

## 十、目录结构

```text
Pirrorism_Blog/
├── astro.config.mjs          站点配置（site / trailingSlash / Shiki / Vite）
├── package.json
├── tsconfig.json             继承 astro/tsconfigs/strict，@/* → src/*
├── .env.example              环境变量模板（评论接口地址等）
├── README.md / CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md / LICENSE
├── .github/                  CI（check + build）、Issue 表单、PR 模板
├── launcher/                 WinUI 3 启动器源码（C# + XAML）
│   ├── PirrorismLauncher.csproj
│   ├── App.xaml / MainWindow.xaml    Mica 背景 + Fluent 2 折叠侧栏外壳
│   ├── Views/                启动页、设置页
│   ├── Services/             Node 探测 / 端口 / 子进程与日志
│   └── Assets/               app.ico（exe 图标）、mark-tile.png（标题栏标识）、VS Code / IDEA logo
├── tools/PirrorismLauncher/  启动器发布产物（双击 PirrorismLauncher.exe 即可）
├── scripts/
│   ├── version.mjs           版本号与 tag
│   ├── media-optimize.mjs    图片响应式管线：三档 WebP + 清单（predev / prebuild）
│   ├── theme-runtime.mjs     把 site.json 的主题色写成 public/brand/theme.json（predev / prebuild）
│   ├── festival-runtime.mjs  把节日配置编译成 public/brand/festival.json（predev / prebuild）
│   ├── giscus.mjs            giscus 配置生成（旧方案留档）
│   └── brand-icons/          站点标识导出器（源图 → favicon / 后台 / 启动器图标）
├── data/                     评论、阅读量、收藏、公告等运行时数据（不入库）
├── admin/                    本地后台（不参与构建）
│   ├── server.mjs            HTTP + 路由 + API + 静态资源
│   ├── lib/                  env / auth / content / media / ops / stats / views / profile / theme / festivals / announcements / bookmarks / design / likes / notify / links / http
│   └── ui/                   index.html + admin.css + admin.js（原生 ESM，无框架）
├── public/
│   ├── brand/                站点标识（favicon 各尺寸 PNG + 白色标记）+ theme.json / festival.json / announcements.json（运行时，生成物）+ festival/（六张 Fluent Emoji 3D 图案）
│   ├── favicon.ico           多尺寸图标（16–256）
│   ├── site.webmanifest      Web App Manifest
│   ├── sw.js                 service worker（页面 network-first / 资源 SWR / 离线页回落）
│   └── media/                图片 / 音频 / 视频 / 附件
└── src/
    ├── data/site.json        站点身份数据源（站名 / 作者 / 联系方式 / 主题色 / 页面开关 / 隐藏分类）
    ├── data/festivals.json   节日开关（enabled / mode / fixed / overrides），后台「节日」页写这份
    ├── data/series.json      系列的中文名与一句话说明（frontmatter 里只写 slug）
    ├── src/data/links.json       友链（站点名 / 地址 / 一句话 / 头像 / RSS），后台「友链」页写这份
    ├── config.ts             从 site.json 派生站点信息、导航、可见分类
    ├── content.config.ts     内容集合 schema
    ├── env.d.ts              自定义元素 + 环境变量类型
    ├── content/blog/         Markdown 文章
    ├── layouts/
    │   ├── BaseLayout.astro  <head> + 主题初始化 + Mica + 页头页脚 + 搜索弹窗
    │   └── PostLayout.astro  文章详情页排版
    ├── components/
    │   ├── Header.astro / Footer.astro / ThemeToggle.astro / MobileNav.astro
    │   ├── AuthorCard.astro      顶栏头像 + 联系方式浮层
    │   ├── PostCard.astro / PostList.astro / PostNav.astro
    │   ├── PostTools.astro       文章页的点赞 / 收藏 / 分享按钮
    │   ├── ReadingSettings.astro 右下角 Aa：字号 / 行距 / 衬线，存 localStorage
    │   ├── PostLicense.astro     文末作者卡 + CC BY-NC-SA 4.0 转载声明
    │   ├── Lightbox.astro        图片灯箱（正文图与封面可点开）
    │   ├── Pagination.astro / TableOfContents.astro
    │   ├── CategoryMenu.astro   导航里的分类下拉窗
    │   ├── CategoryIcon.astro   五类图标（描边）
    │   ├── PageHero.astro / Reveal.astro / BackToTop.astro
    │   ├── AnnouncementCard.astro 首页顶部公告卡（取 /brand/announcements.json，只显示进行中的）
    │   ├── SeriesCard.astro     文章末的系列卡（进度条 + 全部篇目 + 当前篇高亮）
    │   ├── PwaBoot.astro        注册 service worker、更新 InfoBar、安装入口
    │   ├── FestivalMark.astro   首页右上角的节日图案（八种，运行时点亮一个）
    │   ├── FestivalWeather.astro canvas 天气物理层（雪堆积 / 手势剥离 / 雨水花）
    │   ├── SearchDialog.astro   Pagefind 搜索弹窗
    │   ├── Giscus.astro         giscus iframe（自管加载 + 高度 + 主题 + metadata）
    │   ├── CommentSection.astro 评论区外壳：分层卡片 / 计数 / 分享 / 跳到评论与返回
    │   ├── category/            EssayList / TechGrid / PodcastList / DesignGallery / VideoGrid / CategoryEmpty
    │   └── media/               VideoPlayer / AudioPlayer / PodcastDock / ImageFigure / AttachmentList / MediaIcon
    ├── lib/
    │   ├── posts.ts          取文章、分类聚合（getCategoryFeed）、媒体类型判定、分页、前后篇
    │   ├── brand-core.mjs    色阶算法（纯 JS，前后台与脚本共用）+ brand-core.d.mts 类型声明
    │   ├── brand.ts          品牌色阶的 TS 薄封装（hover / pressed / selected / 描边 / meta 色）
    │   ├── festivals.mjs     节日目录与日期解析（annual / windows）+ festivals.d.mts
    │   ├── announcements.mjs 公告的共享口径（字段归一、状态现算、排序）+ announcements.d.mts
    │   ├── festival-marks.mjs 八种节日图案 SVG + festival-marks.d.mts
    │   ├── design.mjs        界面风格目录与 --design-* 契约（前后台、脚本共用）+ design.d.mts
    │   ├── design.ts         上面那层的 TS re-export（只为了让 `import type` 拿到类型）
    │   ├── links.ts          友链：构建期读 src/data/links.json 并校验地址
    │   ├── seo.ts            JSON-LD 构建器（BlogPosting / BreadcrumbList / WebSite / Person / 封面图）
    │   ├── feed.ts           RSS 公共层：XML 转义、站内地址绝对化、正文渲染、rssDocument()
    │   ├── images.ts         组件用的 srcset 生成（读媒体清单）
    │   ├── rehype-responsive-images.mjs  正文图片补 srcset / sizes / 宽高
    │   ├── rehype-prose-extras.mjs       图注（figure/figcaption）、站外链接、脚注皮肤
    │   ├── generated/        媒体清单（构建产物，不入库）
    │   ├── url.ts            站内链接与资源路径（处理 base 和尾部斜杠）
    │   └── format.ts         日期格式化、阅读时长估算
    ├── pages/
    │   ├── index.astro       首页（第 1 页）
    │   ├── page/[page].astro 分页
    │   ├── posts/[...id].astro
    │   ├── categories/       分类总览 + 单分类
    │   ├── tags/             标签总览 + 单标签
    │   ├── series/           系列总览 + 单个系列（按 seriesOrder 串成阅读路径）
    │   ├── links/index.astro 友链页（构建期读 src/data/links.json）
    │   ├── subscribe/index.astro 订阅说明页（全文 / 分类 / 评论共七个源）
    │   ├── offline.astro     离线页（service worker 回落目标，noindex）
    │   ├── bookmarks/index.astro 收藏页（列表对所有人可见，只有本人能改）
    │   ├── about.astro
    │   ├── 404.astro
    │   ├── rss.xml.ts        全文 RSS（content:encoded + 封面 + 音频）
    │   ├── categories/[category]/rss.xml.ts  分类订阅源（五个）
    │   ├── comments/rss.xml.ts               最新评论订阅源（剥掉隐私字段）
    │   ├── og/[slug].png.ts  分享卡：SVG → sharp 光栅化成 1200×630 PNG
    │   ├── sitemap.xml.ts    站点地图
    │   └── robots.txt.ts     robots（放行全站、关掉 /admin/ 与 /pagefind/）
    └── styles/
        ├── global.css        入口（按顺序 import 下面十五层）
        ├── fluent-tokens.css 官方 token 全量
        ├── design/           界面风格层：index.css + fluent2（基线）/ material3 / oneui / liquidglass
        ├── theme.css         Tailwind 语义映射
        ├── base.css          基础样式 + Acrylic / Mica
        ├── prose.css         Markdown 排版
        ├── post.css          文章页外壳 / 目录 / 进度条 / 入场
        ├── pages.css         首页 / 标签 / 返回顶部的版面与动效
        ├── category.css      分类下拉窗 + 五种分类页版式
        ├── comments.css      评论区外壳 / 计数徽章 / 跳到评论与返回按钮
        ├── player.css        Video.js 播放器主题
        ├── podcast.css       播放本期药丸 + 右下角播放卡片
        ├── persona.css       顶栏头像与联系卡片
        ├── lightbox.css      图片灯箱（固定深底亮字）
        ├── drawer.css        移动端导航抽屉 + 汉堡钮
        └── festival.css      节日图案、canvas 天气层、剥雪手势（reduced-motion 关闭）
```

---

## 十一、许可

- **代码**（`src/`、`admin/`、`launcher/`、`scripts/` 与构建配置）：[MIT](LICENSE)。可以自由使用、修改、分发，保留版权声明即可。
- **文章正文、图片、音频**（`src/content/`、`public/media/`）：版权归作者 Allen Lau 所有，**不随代码一起授权**。转载、引用、做二次创作前请先联系；播客音频不要剪辑后另作他用。
- **节日图案**（`public/brand/festival/`）：取自 [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji)，同为 MIT 许可，© Microsoft Corporation。
- **第三方依赖**各自遵循原许可：Astro（MIT）、Tailwind CSS（MIT）、Pagefind（MIT）、Video.js（Apache-2.0）、.NET 与 Windows App SDK（MIT）、Fluent 2 设计 token（MIT，取自微软公开的设计系统）。
- 文章里引用的书目、外部图片素材，如涉及版权问题，联系 `aeolian20071@foxmail.com` 处理。

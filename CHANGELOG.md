# 更新日志

版本号规则见 README「版本号规则」：上线前固定 `0.MINOR.PATCH`，功能与结构调整走 MINOR，修复与文档走 PATCH，每次发版打 `vX.Y.Z` 标签。

## [0.19.0] - 2026-12-29

以前想进后台，得自己记住 `127.0.0.1:4322` 这个地址。这一版把它放到页脚，顺手解决一个隐患：线上是纯静态站，没有后台进程，页脚不能挂一个点开后必然失败的链接。

### 新增

- **页脚「后台管理」入口**（`src/components/Footer.astro`）：导航组末尾一枚次级按钮，1px `--colorNeutralStrokeSubtle` 描边、`--borderRadiusLarge` 圆角，悬停换 `--colorSubtleBackgroundHover` 并把文字转成品牌色，按下走 `--colorSubtleBackgroundPressed`，过渡统一 `--durationFast` + `--curveDecelerateMid`；`prefers-reduced-motion` 时关闭过渡。右侧带一枚 12px 的外链箭头（`stroke-linecap: round`，和全站图标的描边口径一致），指向后台地址并在新标签页打开。
- **`PUBLIC_ADMIN_URL` 变量**：默认 `http://127.0.0.1:4322`；置空则整个入口不渲染。

### 变更

- **Pages 构建注入空值**（`.github/workflows/pages.yml`）：线上没有后台进程，`PUBLIC_ADMIN_URL: ''` 让这个入口不出现在演示站，访客不会点到一个连不上的 `127.0.0.1`。
- **页脚导航允许换行**：链接组加 `flex-wrap`，移动端多了这枚按钮也不会把版权行挤成一条。

## [0.18.0] - 2026-12-29

这一版只动前台的「怎么动」：把换页、搜索、目录、导航这几处原来「啪一下就到」的地方，换成有起点的过渡；再加一层跨文档 View Transition，让整站换页不再是硬切。不动信息结构，不加页面，站点仍不上线。

### 新增

- **跨页过渡层**（`src/styles/motion.css`，约 140 行）：用浏览器原生跨文档 View Transition（`@view-transition { navigation: auto }`，Chromium 126+）承接换页 —— 旧页 90ms 加速淡出、新页 180ms 减速淡入，顶栏与页脚各自具名、退到 `animation: none` 保持不动，所以观感是「内容在换、框架稳住」，而不是整页一起闪。没有引入 `ClientRouter`：Astro 的 SPA 换页会把全站二十来个组件脚本改成必须在 `astro:page-load` 重绑，成本远高于收益；这里用 CSS 选择器 + 原生 API，Firefox / Safari 自动退化成原来的瞬时跳转，不写 JS 也不坏。
- **无 VT 浏览器兜底**：`@supports not (view-transition-name: none)` 下给 `main#main` 一次 200ms 淡入 + 4px 上浮，让老浏览器也有「进入」的层次；`prefers-reduced-motion` 时整层关闭。

### 变更

- **顶栏聚焦条**：原来每个 `aria-current` 链接各画一条 3px 下划线，换页就是「旧页那条消失、新页那条凭空出现」。现在抽成一枚独立元素（`.site-nav__indicator`），位置由 `--nav-x / --nav-w` 驱动、200ms 减速缓动；鼠标移到哪一项、键盘焦点落到哪一项，它滑过去；鼠标离开导航回到当前页那一项。换页时它带 `view-transition-name: nav-indicator`，由浏览器把旧页位置插值到新页位置 —— 这才是「条跟着页面移动」。分类按钮的下划线也交给这枚条统一画，导航里不再有两种粗细不一致的线。
- **文章目录指示条**：右侧目录原来靠 `.toc__link.is-active::before` 伪元素，切换是「这节亮、那节灭」，而且 `is-active` 带了 `font-weight: 600` —— 字重一变，目录项宽度跟着变，整列会横向抖一下。现在改成 `.toc__marker` 一枚 2px 竖条，按当前项的实测位置写 `--toc-y / --toc-h`，位移与高度都走 200ms 减速缓动；`.is-active` 只保留品牌色，去掉字重。移动端折叠目录展开后再量一次（`toggle` + `document.fonts.ready`），不会量到 0 高度。
- **搜索弹窗开合**：`<dialog>` 原来 `display` 一翻就直接出现/消失。现在入场是 `opacity 0 → 1`（150ms）+ `translateY(10px) scale(.985) → 0`（250ms）配 `@starting-style`，出场反向收到 4px / .99，`::backdrop` 同步淡入淡出，`overlay` / `display` 走 `allow-discrete` 等动画走完再收。
- **搜索结果跳转**：回车或点一条结果，原来是 `location.href` 硬赋值 —— 弹窗和整页同一帧消失。现在先给这一行上品牌底高亮、弹窗按出场动效收 120ms，再 `location.assign`，目标页由跨页过渡层接手淡入；连按两次回车有 `leaving` 去重。
- **排序下划线**：`.sort-tab.is-active::after` 换成 `.sort-tab__marker` 元素，带 `view-transition-name: sort-underline`，在「最新 / 热度 / 热议」之间换页时下划线滑过去，而不是各自出现。
- **主题三态开关**：三枚图标原来是 `display: none / block` 瞬切。现在叠在同一格里，靠 `opacity` + 轻微旋转缩放（150 / 200ms）交叉过渡，切换时是「换掉」不是「闪掉」。
- **归档公告折叠**：`<details>` 的高度没法过渡，展开的内容给一次 180ms 淡入 + 4px 下落，chevron 保持原有的 180° 旋转。

### 修复

- 聚焦条的定位从 `offsetLeft` 改成 `getBoundingClientRect()` 差值：分类按钮的 `offsetParent` 是它自己的包裹元素，`offsetLeft` 恒为 0，鼠标移上去聚焦条会滑到导航最左边。
- 搜索弹窗 `Esc` 原来由 `<dialog>` 默认行为直接 `close()`，绕过出场动画：改成拦下 `cancel` 事件、`preventDefault()` 后走同一条关闭路径；`close` 事件里统一清掉 `.is-closing / .is-opening` 与行上的临时高亮，下一次打开是干净状态。

### 验证

- `npm run check`：125 文件 0 error / 0 warning；`npm run build`：102 页、Pagefind 21 页 10421 词。
- 真机（Chromium，1440×900 / 390×844）：`pagereveal` 事件带 `viewTransition`，跨页过渡确实在跑；导航聚焦条悬停时 `--nav-x` 逐帧插值（60ms 采样中点 → 200ms 落位），分类项位置 54+78、标签页 134+52 与实测 rect 一致；目录指示条随滚动插值（145.3px → 152px）、`.is-active` 字重回到 400；搜索弹窗入场 40ms 时 opacity 0.31 / scale 0.986，关闭与 `Esc` 都先跑 `.is-closing` 再 `close()`；移动端 390 宽无横向溢出，折叠目录展开后指示条正常出现。
- 换页、搜索、目录滚动过程中控制台无异常、无 VT 中断报错。

## [0.17.0] - 2026-12-28

这一版只动前台：把逐页评审里的 3 个重做页、9 个优化页和 8 条系统性缺陷一次改完。后台只带上一处遗留（媒体库音频预览的胶囊宽度）。站点仍不上线，只做上线准备。

### 重做

- **分类详情**：图片墙原来混着 16:9 / 4:3 / 竖版三套比例，标题压在图上靠渐变遮罩兜底。现在统一成 4:5 固定画幅（`object-cover`，视频在右上角加播放角标），标题和「日期 · 分钟」放到图下的身体区，标题固定两行高，一行标题的卡不再比两行的矮半截。
- **订阅页**：原来七条 `example.com/rss.xml` 加七张同构卡片，地址还是假的。现在一张主卡（全文 RSS：只读输入框 + 复制 + 打开 XML）带六条 `feed-rows` 列表行（五个分类 + 评论，每行名称 / 篇数 / 一句说明 / 复制 / 外链），地址在运行时按 `location.origin` 补全，SSR 阶段没有站点域名就退回相对路径，不再编造域名。
- **阅读最多 / 讨论最多**：两个页面原来共用一套模板，只有排序不同。保留两条静态路由（`/hot/`、`/talk/`，可关 JS、各自可索引），`/talk/` 顶部加「最新讨论」区块：读 `data/comments.json` 里已通过的评论，按时间取三条，露出昵称、日期、评论正文（两行截断）并链到原文评论区。

### 变更

- **文章卡**：meta 拆成不可拆的 `post-card__meta-unit`（分隔点包在组内、`nowrap`），窄于 40rem 时隐藏分隔点改纯间距，行首不再出现孤立的「·」；hover 只抬 elevation，去掉整卡 `translateY` 和封面 `scale`；标题两行截断；封面加 1px 内描边，浅色主题下白底封面不再和卡片糊在一起。
- **分类索引**：卡片信息栈从「图标 + 名称 + 篇数 + 箭头 / 导语 / 分类说明 / 两种内容形态 / 最近三篇」压成「图标 + 名称 + 篇数 + 箭头 / 导语 / 最近两条标题（单行省略）」，高度回到一屏能看全五张。
- **标签总览**：去掉外面那圈描边卡，加本地筛选框（不发请求，`li[hidden]` 过滤）与实时计数；字号三档（18 / 15 / 13px）只靠字号和字重区分，不再把最大档做成品牌色胶囊；只有一篇的标签不再显示「1」，51 个标签的噪声少一半。
- **标签详情**：补传热度，卡片与首页、分类页口径一致。
- **归档**：整块公告收进 `<details>` 折叠（一行摘要：公告 / n 条 / 提示 / chevron）；年份做跳转 chips；字数口径统一成「3.4 万字」；手机端日期顶对齐，长标题换行不再把日期挤到中间。
- **系列索引**：「从这里开始」从整条彩色带改成「分隔线 + 文字链 + 箭头」，读作一句「从《第一篇》开始读」。
- **系列详情**：每篇补「第 n/8 篇 · 日期 · 分钟」，长导语最多两行。
- **收藏页**：说明卡从浅底带阴影的大块改成无阴影小内距；`Ctrl` `D` 改键帽贴纸（浅底 + inset 底线，不再描边）；未分组标题改「其他」；分组线改实线。
- **友链**：卡底显示「订阅源」（带 RSS 图标）与「自 2024」，页头不再承诺「最近更新」。
- **关于**：整页重写成三块 —— 作者卡（72px 头像 + 名字 + 所在地 + 起始年 + 「22 篇文章 / 5 个分类 / 51 个标签」）、技术栈两列清单、联系方式四行（邮箱 / 抖音 / GitHub / 订阅，带图标）。标题用页面主标题层级，不再是正文大小。
- **404**：改成整屏居中（大号 404 + 一句原因 + 「搜索文章」/「回首页」两个按钮 + 分类与归档/标签/订阅文字链），不再是一段左对齐的小字。
- **搜索弹窗**：`Esc` 文字按钮换成 8×8 图标 X；输入框从 `type="search"` 改 `type="text"`，消掉浏览器原生清除按钮与自绘 X 并存的「两个关闭」；键位提示压成「↑↓ 选择 · Enter 打开」和「Ctrl+K 唤起」两行。
- **移动端抽屉**：分类行从「链接 + 独立箭头按钮」改成整行可点的展开器（箭头是行内 span，带 `aria-expanded/aria-controls`）；新增「发现」组（按热度 / 按讨论 / 订阅 / 关于）与「最近」三篇；底部「切换外观」循环按钮改成「跟随系统 / 浅色 / 深色」三态分段控件；打开时焦点交给面板本身，不再落到第一项上带出一圈白焦点环；滚动区补上内距，首项不再贴着页头。
- **浮动按钮列**：评论、Aa、回顶统一按 `--fab-base` 推算，三枚 44px 按钮同列等距 0.75rem，互不重叠；回顶与阅读设置首屏隐藏，滚过一屏多才出现，不再压在标题上。
- **入场动画**：`Reveal` 只观察首屏折叠线以下的元素，首屏内直接 `is-in`；时长收到 150ms opacity / 200ms transform，位移 8px，错峰 30ms 上限 120ms；文章页不再逐段隐藏正文（整段 `.prose` 的隐藏规则删掉），打印前全部显示。

### 修复

- 首屏内容要等第一次 IntersectionObserver 回调才亮，慢一帧或截图/无头浏览器里就是一片黑 —— 改首屏直显，并用 `beforeprint` 兜底。
- 媒体库音频预览的胶囊未点开时短、点开后变长（播放条撑开宽度）：播放条改整宽、胶囊固定内距，宽度不再随状态跳。
- 主题三态按钮与页头开关不同步：统一写 `localStorage['theme']`、`dataset.themePref/theme` 与 `.dark` 类，两边读同一份状态。

## [0.16.1] - 2026-12-28

0.16.0 铺完之后对着真机看出来的几处不顺眼：图表没铺满、提示条发灰、音频预览套了个图片框、体检圆环里多一个字。这一版逐个修掉，不改结构。

### 变更

- **写作节奏铺满卡片**：格子边长由 JS 按卡片实测宽度算（28 列 + 27 个 3px 间隙正好铺满），宽度变化用 `ResizeObserver` 重算，不再固定 14px 挤在左边留一条白；窄屏保持 14px 并横向滚动，默认贴到最近一周。
- **媒体库每页 28 个**：`PER` 从 24 改成 28，一页六行整排。
- **音频预览不再套图片框**：类型为音频时换成一张小卡 —— 波形图标 + 文件名 + 体积/提示，下面是整宽的原生播放条；上一张/下一张从画面浮标挪到底栏，不再压住播放条（图片和视频仍用画面中间的浮标）。
- **内容体检评分**：圆环里只留数字，去掉「分」字，字号与环形一起居中。
- **提示条对比度**：`.infobar--info` 的淡蓝底从硬编码 `#f5faff` 改成 `color-mix(品牌色 7%, NeutralBackground1)`，描边同步用品牌色 30% 混色，正副文案统一 `NeutralForeground1`，白天模式也够清楚；深色模式下跟着主题走，不会再出现浅底浅字。

## [0.16.0] - 2026-12-28

这一版把后台逐页评审列出的问题一次性改完：三个页面重做（友链、设置、构建与发布），两处交互模型重做（编辑器窄屏、评论与媒体的批量条），其余十来个页面按条修，最后把动效、圆角、焦点管理收回到 Fluent 2 的尺度上。前台不动，仍不上线。

### 新增

- **命令面板**：`Ctrl+K` 不再只是把顶栏搜索框 `focus()`，改成真的面板。页面 14 项 + 动作 3 项（新建文章 / 构建站点 / 切换主题）+ 异步补拉的文章、分类、标签；↑↓ 选择、Enter 跳转、Esc 关闭、点遮罩关闭，无结果时给一句「在文章列表里搜『q』」的兜底。
- **构建可取消**：`admin/lib/ops.mjs` 记住当前构建子进程，`POST /api/build/cancel` 在 Windows 走 `taskkill /pid <pid> /T /F`、其他地方 `SIGTERM`，日志写「已手动取消构建」。
- **逐文件看改动**：`GET /api/git/diff?path=`，已跟踪文件给 `git diff HEAD`，未跟踪文件读前 300 行按新增展示；提交清单每行的眼睛按钮开宽抽屉，`+` / `-` / `@@` 各自上色。
- **媒体预览翻页**：抽屉里上一张 / 下一张（按钮与 ←→ 键）、计数「第 x / y」、类型改中文标签、路径独占一行按字符折行。
- **登录页主题**：右下角一个按钮切深浅色，只记在这台浏览器里。

### 重做

- **友链页**：从「每站一张卡、卡内横排五个带标签输入框」改成列表 —— 拖动手柄（也支持 ↑↓ 键换位）、头像块（没填头像就用站名首字）、站名 + 一句话、域名、编辑 / 删除图标；编辑走抽屉表单，顺序就是前台顺序，未保存时「保存全部」带品牌色圆点。
- **设置页**：十张卡按职责拆成左栏五项 —— 站点与页面 / 外观 / 评论与通知 / 自动化 / 本机与数据，一屏只看一件事；「站点页面」开关（归档、收藏）与「归档分布」从「个人」页搬到这里，保存即时生效并回滚失败态。
- **构建与发布**：黑色圆角日志块换成中性 `runlog`（按行着色、可复制、可收起、空态只占一行）；加进度条与「取消构建」；提交清单从 `M` 字母改中文状态标签 + 路径 + 看改动；推不了的时候在按钮上方用 InfoBar 说清「本地没有领先远程的提交」。

### 变更

- **仪表盘**：四张统计卡去掉不知分母的进度条，改语义标签 + 一句脚注（本月新增占全部比例、总字数较上月、媒体文件数）；热力图外面套横向滚动容器，窄屏默认贴右显示最近；体检卡按文章聚合「N 处 · 代码」，最多四行，底部复用体检页同一句评语。
- **数据页**：排行行从五个数字挤一行改成「名次 / 标题 + 一行次指标 / 主数字竖排」，分类与草稿用 Tag；趋势图 hover 改竖直辅助线 + 圆点 + 读数，不再只靠一个圆点。
- **文章页**：搜索 + 三个下拉收进统一工具条；表头三列可排序并粘住；分类 / 状态改只读 Tag；全选框移到表头，批量条改成没勾选就整条收起。
- **评论页**：每行动作收成「通过 / 回复 / ···」菜单（编辑、复制链接、标记垃圾、删除），分页每页 20 条；批量条同样没勾选就收起。
- **分类与标签**：顶部改成 InfoBar，说清「隐藏只撤掉前台入口，文章与地址都还在」；卡片里的胶囊改 Tag，行内三个同权按钮改「查看文章」+ 两个图标按钮。
- **公告**：顶部「1 1 1 0」四个裸数字改成四条 Tag，并补一句「当前首页展示 N 条，结束的自动撤下」。
- **节日**：图案块放大到 42px 方格，主题色色块 + hex 用等宽字体；「固定某个节日」不可用时用 InfoBar 解释原因。
- **个人页**：只留「人是谁」——头像、称呼、简介、所在地、联系方式、前台预览；站点页面与归档统计搬去设置，右栏加一张「不在这里改的」指路卡。
- **编辑器窄屏**：≤1100px 出现「写 / 预览 / 信息」三档分段控件，不再把 Markdown 和预览上下堆叠让人滚两遍。
- **动效与形状**：`.reveal` 收成 250ms + 每项 24ms 错峰（最多 5 项），`view-enter` 用 `--durationNormal`，抽屉与所有 `setTimeout` 关闭对齐 `--durationGentle`；散落的 `2px / 3px / 50%` 圆角换 `--borderRadius*` 与 `--borderRadiusCircular`；`prefers-reduced-motion` 从一处扩到全量，动画、过渡、滚动一起降级；全局补 `:focus-visible`。

### 修复

- 自绘 `.dialog` / `.drawer` 没有焦点管理：补 `trapFocus()`，Tab 首尾循环、Esc 关闭、关闭后把焦点还给打开它的按钮；`aria-modal` / `aria-labelledby` 补齐。
- 媒体抽屉「类型」显示 `images`（拿 `item.group` 当标签），改成 `KIND_LABEL`；路径行换行把 kv 行撑歪，改成一整行代码块。
- 媒体 / 评论 / 文章批量条在没有勾选时仍占一条，全是灰按钮；三处都改成有选中才出现。
- 友链行在 390px 下名字与一句话横排溢出、压住右侧图标；改纵向排布并 `min-width:0`。
- 设置左栏按钮自带边框与底、窄屏横排被切掉最后一项；去掉按钮外观，窄屏变可横滚的 tab 条。
- InfoBar 标题与说明粘成一行；改纵向两行。
- 空构建日志按 `clamp(160px, 32vh, 300px)` 撑高，一行占位占掉半屏；空态改自适应高度。
- 媒体抽屉长文件名把关闭按钮顶出视口；标题改单行省略。
- 个人页「不在这里改的」卡片引用设置页的局部 `kv()` 导致整页 `kv is not defined`，改为直接写 kv 行。

## [0.15.0] - 2026-12-28

这一版不新增功能，专治后台**同一件事两套说法**：仪表盘说「1 处提醒该补」，体检页说「21 条建议」，两处还各有一套配色和评语。顺带把侧栏 14 项平铺收成四组，把「分类」「标签」并成一页两 tab，再修掉一个点了没反应的按钮。

### 变更

- **体检口径统一**：`admin/lib/stats.mjs` 不再自造一套 checks（缺摘要 / 分类不在五类 / 没封面 / frontmatter 坏），改为直接调 `health.mjs` 的 `healthReport()`，返回 `health: { score, counts, totals, scannedAt, top }`；「分类不在五类内」不属于体检九类，单独留 `misCategorized`。仪表盘卡片从此读 `stats.health`。
- **仪表盘体检卡改版**：右上 meta 写 `96 分 · 22 条`（错误 + 提醒 + 建议），列前 4 条（标题 + `类型 · 说明`），卡片底部 `card__foot` 写与体检页**同一句**评语，链到 `#/health` 看全部。
- **评语与配色单点定义**：`healthScoreColor`（≥90 绿 / ≥70 品牌色 / 否则红）、`healthVerdict`（有错 / 有提醒 / 只有建议 / 全清四档）、`healthRing`（r=34 环形 SVG）提到 `HEALTH_LABEL`、`HEALTH_LEVEL` 旁的模块级位置，体检页里原来那份同名局部实现删掉，两处共用。
- **体检页按严重度的 code 按钮换成 Fluent Tag**：原来套 `.chip` 是胶囊形，全站里胶囊只给「状态」用（已发布 / 草稿 / 待审）。改成 `.health-code`：高 24px、4px 圆角、`NeutralBackground3` 底、12px/600，hover 加中性描边、`:active` 用 pressed 色、`:focus-visible` 2px 焦点环，选中态换品牌色底 + 品牌描边；计数 `__n` 11px `tabular-nums`。问题清单行里的类型标签同步换 `.health-tag`（同外形、不可点），整页不再混着两种标签形状。
- **侧栏分组**：`NAV` 从 14 项平铺改成带 `group` 的四段 —— 概览（仪表盘、数据）、内容（文章、评论、分类与标签、媒体库）、站点（公告、友链、节日、个人）、维护（内容体检、构建与发布、设置）。组名 11px/600 `NeutralForeground3`，收起态收成一条 1px 分隔线；入场错峰只在真实项上递增。
- **分类与标签并成一页**：`viewCategories` + `viewTags` 合成 `viewTaxonomy`，右上分段控件「分类 · 5 / 标签 · 51」，同一 URL 切 tab（`#/taxonomy?tab=categories|tags`）。分类卡与标签排行/标签云的内容原样搬过来。`#/categories`、`#/tags` 仍是可用别名，会跳到对应 tab，旧书签不用改。仪表盘「分类分布」的「管理」链接也指到 `#/taxonomy`。

### 修复

- **分类「隐藏」按钮点了没反应**：`PUT /api/categories/hidden` 的白名单是按中文名（`c.name`）建的，页面发的是 slug，于是每次都被过滤成空数组 —— 请求成功、状态没变。改成按 `c.slug`，与前台的 `VISIBLE_CATEGORIES` 对齐（`src/config.ts` 也从按 `name` 过滤改成按 `slug`，注释写明存 slug 的理由：中文名改一个字，存的值就失效了）。实测「隐藏 → `site.json` 写 `["essays"]` → 恢复 → `[]`」闭环通过。

## [0.14.0] - 2026-12-23

上一版补齐了「读者能回应、作者能知道」，这一版回头看**写作者这一侧**：文章改坏了能不能退回去、发出去有没有死链、草稿能不能先给人看排版、图片是不是白白胖着、到点的稿子还要不要我记着手点。顺手修了两个挡路的界面缺陷。

### 新增

- **修订历史与回滚**：`admin/lib/history.mjs`，`GET /api/posts/:slug/history`（`git log --follow`，给 hash/short/日期/作者/标题）、`GET /api/posts/:slug/history/:sha`（先用 `git cat-file -e` 与 `git log -1 sha -- 文件` 双重校验这一版确实改过这篇，再取 `git show sha:文件` 与 `--unified=3` 的 diff）、`POST /api/posts/:slug/restore`（先把当前文件备份到 `data/restore-backup/`，再 tmp+rename 原子写回，**不自动提交**）。编辑器工具栏「修订历史」抽屉：左列提交、右列 diff（`+++`/`---`/`@@`/`+`/`-` 分别上色、不折行横向滚），恢复走 `dangerDialog`。
- **内容体检**：`admin/lib/health.mjs` + `GET /api/health?refresh=1`，扫全站出九类问题 —— 死链、封面丢失、图片缺替代文本（Markdown 空 alt 与 `<img>` 缺 alt 都算）、摘要过长（>120 字）、缺摘要、标题重复（去空格标点后比对）、孤岛文章、日期在未来却已发布、frontmatter 损坏；给分数（按篇数归一的加权扣分），后台新增「内容体检」页：评分环、三档严重度计数（可点筛选）、code chips、问题清单每行直接跳去改。
- **草稿预览链接**：`admin/lib/preview.mjs`，`GET|POST /api/previews`、`DELETE /api/previews/:token`、公开的 `GET /preview/:token`。令牌 9 字节随机串当凭据，正文存 `data/previews/<token>.html`，默认 72 小时（可选 24/168），过期返 410、不存在 404，响应带 `noindex` 与严格 CSP。编辑器「预览链接」抽屉取的是**编辑器里当前内容**（含未保存改动），不是磁盘上的旧版。
- **媒体处理管线**：`admin/lib/image-pipeline.mjs` + `POST /api/media/optimize`，`sharp` 按质量与 640/960/1440 三档宽度生成 webp，只往小了做（比原图还宽的档跳过），可选原地重编码覆盖（jpeg 用 mozjpeg、png 用 compressionLevel 9）。媒体库批量栏与预览抽屉各有一个入口，结果行显示 before → after 与 −N%。
- **定时构建**：`admin/lib/scheduler.mjs` + `GET|PUT|POST /api/scheduler`、`POST /api/scheduler/run`。语义是 `draft: true` + 新字段 `scheduled: true` + 发布日期 ≤ 今天 → 转正式并跑构建；后台 60 秒一跳、启动 8 秒首探，状态存 `data/scheduler.json`。设置页新增「定时构建」卡（开关、时间、下一次/上次/到点清单、最近 3 条日志、保存、「现在检查一次」）。
- **`scheduled` 字段**：`content.config.ts` 加 `scheduled: z.boolean().default(false)`，站点本身不读它，只给后台判断「这篇是计划好的，不是残篇」。为什么不做成「所有草稿到点都发」—— 草稿里常年躺着没写完的东西，日期多是随手填的，那样等于把垃圾桶倒在首页上。
- **`ADMIN_LAN=1`**：可选环境变量，开了后台改听 `0.0.0.0` 并把预览链接换成局域网 IP，方便把草稿发给同网段的人看；默认仍只听 `127.0.0.1`。

### 修复

- **「管理书单」弹窗关不掉**：`<form method="dialog">` 的提交被拦下来自己 POST，`×` 是 `type="button"` 又没绑监听，点遮罩也没人管 —— 于是只有 Esc 能关。补 `closeManage()` 并绑到 `×`、给 dialog 加「点到遮罩（`event.target === dialog`）就关」。
- **文章页两个浮动钮叠在一起**：「Aa」与「跳评论」几乎同坐标。改成右下角自下而上三格（返回顶部 → Aa → 跳评论），并在阅读设置面板打开时让评论钮淡出（面板从 Aa 往上展开，会正好盖住它）。
- 体检页的评语从「没有死链了…」改成按错误/提醒/建议分级说话；修订历史的 diff 改成不折行（折了看不出缩进与长度）；预览链接的结果从被截断的输入框改成整条可见、可整选的文本框；媒体优化抽屉里长文件名用省略号压回一行（完整名在 `title` 里）。

### 变更

- 后台导航新增「内容体检」（放在「节日」与「构建与发布」之间）；编辑器草稿开关下面补一句规则说明与「到点自动发布」开关。
- `admin/lib/media.mjs` 的 `resolveMediaPath` 改为导出，供图片管线复用同一套路径校验。
- `admin.css` 追加约 500 行（体检 / 历史 / 预览 / 优化 / 定时构建 / 宽抽屉）。
- README 后台页面表补三行与「五个后台工具怎么用」一节，`.env.example` 补 `ADMIN_LAN`。

## [0.13.0] - 2026-12-23

上一版把功能做齐了，但入口没露、社交闭环缺两环。这一版是**把已经做好的东西摆到台面上，并补齐「读的人能回应、作者能知道」**：系列进顶栏、点赞、评论通知、收藏变书单、搜索能按标签筛、友链页、阅读设置、文末转载声明。

### 新增

- **顶栏入口补齐**：导航从五项变七项（首页 / 分类 / 标签 / 系列 / 归档 / 收藏 / 友链），移动端抽屉同步加「系列」（格子）与「友链」（链条）两个图标，页脚加「友链」。上一版系列页只挂在页脚，等于藏起来了。
- **文章点赞**：`admin/lib/likes.mjs` + `GET|POST /api/likes`，存 `data/likes.json`（`total` / `days` / `ips`）。IP 的 `sha256` 前 16 位去重（每篇最多 2000 条），浏览器再记 `pb-liked:<slug>`；重复点只回数字、`counted: false`。日粒度留 400 天。按钮进 `PostTools`，已赞是品牌红（深色换浅一档），320ms 缩放反馈，`aria-pressed` 跟着走；后台数据页排行补「N 赞」。
- **评论通知**：`admin/lib/notify.mjs`，Telegram Bot 或任意 Webhook（`plain` / `feishu` / `dingtalk` / `wecom` / `bark` / `serverchan` 六种格式）。触发点是新评论、新回复、新举报、进待审核；`void notify()` 不阻塞提交，6 秒超时，失败只追加 `data/notify.log`（256KB 轮转）。后台设置页新增「评论通知」卡（通道 / 触发点 / 失败记录 / `.env` 提示 / 发测试），`GET /api/owner/notify` 只报配置状态不回 token。
- **收藏书单**：`data/bookmarks.json` 增 `collections: [{ id, title, lead }]`，每条收藏带 `collection`。`/bookmarks/` 按书单分组（标题 + 导语 + 篇数），没归属的落进末尾虚线「未分组」（该组空着就不渲染）。本人每行多一个书单下拉（选完即生效）与「管理书单」弹层（改标题/导语/id、增删、保存）；删书单不删收藏，只回到未分组。访客看同样的分组，没有操作按钮。
- **搜索补标签与最近**：构建期把 `tags` 与 `url` 塞进 `data-pool`，标签 chip 取前 8 个高频（虚线描边，与实线分类 chip 区分），分类 × 标签可叠加；`localStorage.pb-recent-search` 记最近 5 条，空态给 chip 与「清除」；真搜不到时用 `/api/heat` 挑三篇热门顶上，接口不通退回最近发布。
- **`/links/` 友链页**：`src/data/links.json` + `src/lib/links.ts`（构建期读 + 只认 http(s)）。卡片是头像或首字色块、站点名与外链箭头、一句话、`hostname`，有 `rss` 才显示「有订阅源」；底部「关于这里放什么」与交换友链的邮箱。首批六条都是真在看的站（Fluent 2、Astro、Tailwind、Pagefind、MDN、少数派）。后台新增「友链」页，行内五个输入框 + 删除（`confirmDialog`）+ 保存全部（`PUT /api/owner/links`）。数据放 `src/data/` 而不是被忽略的根 `data/`：这一页是构建期渲染的，放根 `data/` 换台机器构建出来就是空页。
- **阅读设置**：`ReadingSettings.astro`，右下角「Aa」（在回到顶部上面一格）。字号 小/标准/大、行距 标准/宽松、字体 无衬线/衬线；存 `pb-reading`，`<html data-read-*>` 承载，`BaseLayout` 的 `is:inline` 脚本首屏前回填，不闪。字号用 `zoom`（0.94/1/1.08）而不是改 `font-size` —— 正文里混着图、代码、表格，改字号会一起乱。
- **版权与转载声明**：`PostLicense.astro` 挂在文末、系列卡之前 —— 作者行 + 「关于作者 →」、`CC BY-NC-SA 4.0` 徽章（链 deed 页）、一句转载规矩、原文地址与发布/更新时间。

### 变更

- 文章页工具条从「收藏 / 分享」两个变三个（点赞、收藏、分享）。
- `.bookmarks__groups` 改成 `grid-template-columns: minmax(0, 1fr)` 并给 `.bm-group` 加 `min-width: 0`：标题 `nowrap` 时单列 grid 会被 min-content 撑宽，手机上整页横向溢出。
- 窄屏书单标题改成两行 `line-clamp`，比省略号有用；≤640px 搜索的 chips 收成一行横滑（隐藏滚动条与「标签」分隔字），三行 chips 会把结果区挤到只剩两条；触摸设备不再显示键位提示。
- 移动端抽屉的品牌标识换成顶栏那张 `mark-white.png`（原来是一条 `clip-path` 手画的近似字形，放大看像「F」，和顶栏不是同一个东西）。
- 后台友链行重排列宽（一句话 2.6fr），120 字的说明不再被压成一截；补 `.muted` 与 `.rank__sub--like` 两条遗漏的样式。
- `sitemap.xml` 补 `/links/`；README 新增「友链」「点赞」「阅读设置」「版权与转载声明」「评论通知」五节，扩写「搜索」「收藏与分享」，后台页面表补「友链」与通知卡，目录结构补新增文件。

### 修复

- **阅读设置只有字号生效**：`<html>` 上也挂着 `data-read-size/-leading/-serif`，按钮用裸属性选择器时 `closest()` 会一路匹配到 `<html>`，三组按钮全走「改字号」分支，行距和字体点了没反应。选择器收紧到 `.read-seg__btn[data-read-*]`，`apply()` 的遍历同步收窄。
- 书单页窄屏横向溢出（见上），顺带修好组导语被裁掉。

## [0.12.0] - 2026-12-23

P0 解决了「能不能被找到、被转发、被订阅」，这一版往下走一层：**让人愿意按顺序读，且读得下去** —— 系列成组、正文有图注和外链标记、搜索引擎能用键盘、断网也能翻、七个订阅源摊在明面上。

### 新增

- **系列 / 专栏**：frontmatter 加 `series` + `seriesOrder`，系列的中文名与说明放 `src/data/series.json`。新增 `/series/`（两张系列卡，按最近一篇更新排序）与 `/series/<slug>/`（竖向阅读路径，细轨 + 圆点编号 + 「从这里开始／最新一篇」标记）。文章页页头加空心徽标「系列 · 第 3/8 篇」，文末加整张系列卡：系列名、说明、进度条、全部篇目，当前篇高亮且不做成链接。首批归了两组 —— 八篇设计记录归入 `fluent-redesign`，三期播客归入 `slow-half-beat`。
- **后台的系列字段**：文章编辑器多一张「系列（专栏）」卡，下拉的选项来自 `series.json` 与现有文章的聚合（`taxonomy()` 多返回一个 `series` 数组），数字框填序号。留空就不写这两行，老文章保存后 diff 仍只有一行。
- **PWA 与离线**：`public/sw.js` 三条策略（页面 network-first、`_astro/pagefind/media` stale-while-revalidate、`/brand/*.json` 与 `/admin/` 不拦）；`/offline/` 离线页（说明 + 还能看什么 + 重新加载，监听 `online/offline`）；`PwaBoot.astro` 负责注册、更新 InfoBar 与安装入口。安装时故意不 `skipWaiting`，新版本要用户点「刷新」才接管；`userAsked` 挡住 `clients.claim()` 触发的那次 `controllerchange`。仅在 `import.meta.env.PROD` 注册。
- **搜索补齐三件事**：`↑`/`↓` 循环选择、`Enter` 打开（输入法组合中的回车不算）、按分类过滤的 chips（出现过的分类才给，带条数，再点取消）、空态给最近五篇（构建期算好塞进 `data-suggestions`），底部一排键位提示（触摸设备自动收掉）。
- **`/subscribe/` 订阅页**：七个源（全文 RSS、五个分类、评论）逐条给名称、说明、篇数、绝对地址与「复制地址」；页脚新增「系列」「订阅」入口，sitemap 补 `/series/`、`/subscribe/` 与每个系列页。
- **正文阅读细节**：新增 `src/lib/rehype-prose-extras.mjs` —— 独占一段的图自动包 `<figure><figcaption>`（图注取 `title`；没写 title 但 alt ≥ 12 字时用 alt 并给 figcaption 加 `aria-hidden`，读屏器不重复朗读）；站外链接补 `target="_blank"` / `rel="noopener noreferrer"` / 小箭头（CSS 画）；GFM 脚注补皮肤。

### 变更

- `astro.config.mjs` 的 markdown 管线变成 `[rehypeResponsiveImages, rehypeProseExtras]`：先补 srcset，再包结构，属性跟着节点走。
- `src/lib/posts.ts` 增加 `seriesMeta / getSeriesList / locateInSeries`，系列内排序规则 `seriesOrder` 升序、没写序号的按时间接在末尾。
- `SeriesCard` 当前篇的底色改成 `color-mix(..., 42%, transparent)`：深色模式下纯 `Palette*Background2` 亮得像选中态。
- `sitemap.xml` 的系列页 `lastmod` 取系列内最新一篇。
- README 新增「系列 / 专栏」「订阅页与订阅源」「离线与可安装（PWA）」「正文的阅读细节」四节，扩写「搜索（Pagefind）」，目录结构补上新增文件。

### 修复

- 离线页的图标原本是一条画歪的 wifi 弧线，换成「云 + 斜杠」的描边图。
- 系列页 CTA 条原本直接用 `--cat-tint` 实心填充，深色下过亮；改为 38% 混底，hover 58%。

## [0.11.0] - 2026-12-23

这一版不动视觉，只做「上线前必须先在代码里备好」的那一层：站点地址可配置、能被搜到、能被人转发、能订阅、图片别再把 4K 原图直接塞给手机。

### 新增

- **站点地址可配置**：`astro.config.mjs` 用 `loadEnv` 读 `.env` 的 `SITE_URL` / `BASE_PATH`（配置文件比 Vite 先执行，拿不到 `import.meta.env`），没配时回退到 `https://example.com` 并打一条构建警告。canonical、`og:url`、sitemap、robots、RSS 里的地址全部跟着这一行走，代码里不再有硬编码域名。
- **`/sitemap.xml`**：手写端点（不引集成）。首页与分页、分类/标签/归档/收藏/关于、五个分类页、全部标签页、每篇文章，`lastmod` 取 `updatedDate ?? pubDate`，本站 90 条。
- **`/robots.txt`**：放行全站、关掉 `/admin/` 与 `/pagefind/`，末尾用 `url('sitemap.xml')` 写绝对地址（子路径部署也对）。
- **JSON-LD**：`src/lib/seo.ts` 造 `BlogPosting` + `BreadcrumbList`（文章）、`WebSite` + `Person`（首页）、`Person` + `BreadcrumbList`（关于）。`@id` 统一指向首页的 `#author` / `#website`，多个页面不会互相打架；`BaseLayout` 新增 `jsonLd` 入参，单条输出对象、多条输出数组。
- **动态分享卡 `/og/<slug>.png`**：构建时把一段 SVG 用 sharp 光栅化成 1200×630 PNG。配色跟文章分类走（blue / lavender / pink / marigold / teal，命中节日时用节日色），版式是图标 + 站名、分类胶囊、标题（按 em 估宽断行，最多两行补省略号）、两行摘要、页脚（作者 · 日期 · 阅读分钟 / 域名）。共 22 张：每篇文章一张 + 一张站点默认卡。
- **全文 RSS**：`src/lib/feed.ts` 把 XML 转义、站内地址绝对化、正文渲染、`rssDocument()` 收成一层。`/rss.xml` 改成 `content:encoded` 全文 + 封面 + 音频 `enclosure` + 分类与标签；新增 `/categories/<slug>/rss.xml`（五个分类各自一源）与 `/comments/rss.xml`（只出 approved、剥掉 email / IP / ipHash / device、最多 50 条、链到 `#comments`）。
- **图片响应式管线**：`scripts/media-optimize.mjs` 在 `predev` / `prebuild` 里把 `public/media/images` 的照片转成 640 / 960 / 1440 三档 WebP（q80），按源文件 mtime + 体积缓存，产出 `public/media/variants/` 与清单 `src/lib/generated/media-variants.json`；`src/lib/rehype-responsive-images.mjs` 给正文 `<img>` 补 `srcset` / `sizes` / 宽高；`src/lib/images.ts` 的 `responsiveImage()` 给组件图（卡片封面已接）生成同样的 srcset。首跑 35 张、78 个变体，5.48 MB → 2.17 MB。
- **分享面板**：文章页「分享」从「复制链接」升级成六宫格 —— 微信、微博、X、Telegram、豆瓣、复制链接，每格是品牌色圆角方块 + 白色单笔图标 + 一行小字。微信点开出二维码（`qrcode-generator` 动态 import，白底保证深色模式能扫）；`navigator.share` 存在时才显示「系统分享」，触屏设备直接拉系统面板。

### 变更

- **主题改成三态**：`auto`（跟随系统）/ `light` / `dark`，按 `auto → light → dark → auto` 循环。`data-theme-pref` 记「选的哪个」、`data-theme` 记「现在实际是哪个」，按钮图标看前者、配色看后者；`auto` 下挂 `matchMedia` 的 `change`，系统换了页面立刻跟着换，不刷新。和 Fluent / Windows / macOS 的「应用模式」三选一对齐。
- 生产构建**过滤未来日期的文章**：`getPosts()` 在 `import.meta.env.DEV` 下全放行，生产只出 `draft !== true && pubDate <= now`。定时发布靠这个，不用守着点在后台按发布。
- OG 全套补齐：`og:image` 带 `width` / `height` / `alt` / `locale`，Twitter 用 `summary_large_image` + `twitter:image:alt`；`alt` 不写空串（微信、Slack、Discord 裂图时显示的就是它）。
- 分享面板打开时焦点落在第一个平台块上，而不是「关闭」——默认操作不该是「关掉它」；手机上底部两个按钮并排等宽，不再竖着堆。
- `markdown.processor` 改用 `@astrojs/markdown-remark` 的 `unified({ rehypePlugins: [...] })`：Astro 7 起顶层 `markdown.remarkPlugins` / `rehypePlugins` 已废弃，这条警告在每次 dev / build 都会刷一遍。
- README 补「上线准备」一节（SITE_URL / BASE_PATH / sitemap / robots / JSON-LD / 分享卡 / 订阅源各是什么、怎么来的），「图片的响应式管线」一节讲清前置脚本 + 渲染期插件的两半分法，`.env.example` 补上两个变量。

### 修复

- **正文图片一直没拿到 srcset**：插件读清单时少下钻了一层 —— 清单是 `{ base, generatedAt, items }`，代码却拿文档根当映射，`map['/media/images/x.jpg']` 永远是 undefined，于是静默什么都不做（清单缺了也不报错，这是当初刻意写的容错，也让它安静地坏了一版）。改成 `load()?.items`。
- **改了 rehype 插件却看不到效果**：Astro 的内容集合把渲染后的 HTML 缓存在 `node_modules/.astro/data-store.json` 里，源 `.md` 没变就跳过重渲染。改插件之后要连这个目录一起删，否则会以为插件没生效（本轮就是被这个骗了一次）。
- **图片管线的增量缓存一次都没命中**：缓存里存的是 `{ stamp, entry }`，变体挂在 `entry.variants` 上，代码却读 `cached.variants` —— 永远 undefined，等于每次 `predev` / `prebuild` 都把 35 张图重转一遍（多花 6 秒）。改成 `cached.entry.variants` 后命中：0.28s，33 张走复用。
- **分享卡 SVG 少一个闭合标签**：外层 `<g clip-path>` 没写 `</g>`，sharp 直接报 `XML parse error: Opening and ending tag mismatch: g line 14 and svg`，整个 build 失败。补齐后通过。
- RSS channel 里写了非标准的 `<lastPubDate>`，改成 RSS 2.0 的 `<pubDate>`（内容最新一条的时间）。
- `@astrojs/markdown-remark` 升到 7 之后 `markdown.rehypePlugins` 会在构建前直接抛错（提示装这个包），已按新写法接上。

## [0.10.0] - 2026-12-22

### 新增

- **界面风格（设计语言）切换接口**：站点只记一个 id（`data/design.json` 的 `active`），四套设计语言共用一套组件 —— Fluent 2（已实现，也是基线）、Material 3、One UI、Liquid Glass（后三套为脚手架，样式文件留空）。这一轮定的不是四套皮肤，是接口：将来补皮肤不用动任何组件。
- 风格契约 `--design-*`：`radius-control`、`radius-card`、`elevation-card`、`elevation-flyout`、`motion-standard`、`motion-enter`、`state-hover`、`state-pressed`、`font-ui` 九个变量。`src/styles/design/fluent2.css` 把 Fluent 官方 token 收成这九个；其余三份只有注释和 `TODO(...)` 的空规则 —— 某个风格没实现时变量落回基线，页面不会烂，只是看起来仍是 Fluent 2。
- `src/lib/design.mjs`：目录（`DESIGN_SYSTEMS`）、契约（`DESIGN_TOKENS`）、`resolveDesign` / `readDesign` / `buildDesignPayload` 只此一份，构建脚本、后台、前台共用；认不出的 id 一律落回 `fluent2`，一个错字不会把站点搞成无样式。
- 两层生效：构建时把 active 写进 `<html data-design>`（首屏就是对的值，不会闪一下 Fluent 再跳），运行时 boot() 再取一次 `/brand/design.json` 校正属性与 `data-design-ready` —— 后台改完、前台刷新即换，**不用重新构建**。
- `scripts/design-runtime.mjs` 写 `public/brand/design.json`（`dist/` 存在时同步一份），接进 `predev` / `prebuild`，与 `theme.json` / `festival.json` 同一套做法。
- 后台「设置 → 外观」新增「界面风格」四张卡：名称、组织、已实现 / 脚手架 chip、一句观感说明。点一下即 `PUT /api/design` 保存，就地更新选中态；选脚手架风格时 toast「接口已记住，样式待实现」，不假装切换成功。
- **前台评论：博主置顶与删除**。带着后台会话访问前台时，评论操作行末尾多出博主按钮：顶层可「置顶 / 取消置顶」，每一层可「删除」（连带它下面的回复）。身份靠一次带凭据的 `GET /api/session` 认，访客那边一个字节都不渲染。
- `PATCH|DELETE /api/owner/comments/:id`：要会话 cookie + `x-admin-token`，只放行本机来源；楼中楼单独置顶会被拒（提示「置顶它所在的楼层即可」），删除连带子回复。
- 置顶视觉：昵称后一枚品牌色「置顶」徽章，卡片描边加重、左侧一道 2px 品牌色脊线，按钮变「取消置顶」。
- 删除二段确认：点第一下变红底「确认删除 · 含 N 条回复 · 3s」并每秒递减，3 秒内点第二下才真删，超时自动复位 —— 与后台 `dangerDialog` 同一个规矩。

### 变更

- 评论排序改为「置顶优先 → 置顶内部按置顶时间倒序 → 其余按时间正序」，分页切在排序之后：置顶条永远在第一页第一条，不会翻页翻丢。
- `data/comments.json` 每条新增 `pinned` / `pinnedAt`，`publicShape` 与前台 `CommentItem` 同步输出；老数据缺这两个字段按未置顶处理。
- `/api/session` 与 `/api/owner/*` 在路由最前面就套 CORS（只对本机 Origin 放行凭据），允许方法补 `PATCH` / `DELETE`、允许头补 `x-admin-token`，并处理 `OPTIONS` 204。
- `src/styles/global.css` 的引入顺序表按现在的实际顺序重排编号（design 层插在 fluent-tokens 与 theme 之间，共十六层）。
- 后台「界面风格」区的说明文案改成讲接口而不是讲皮肤：四套共用一组 `--design-*`，没实现的落回 Fluent 2。

### 修复

- 构建报 `[MISSING_EXPORT] "design" is not exported by "src/lib/design.mjs"`：`@/lib/design` 会先命中 `.mjs`，所以构建时快照（`designSelection` / `design`）必须写在 `.mjs` 里；`design.ts` 改成纯 re-export，只承担类型。dev 下能跑、build 才炸，是这类双文件桥接最容易踩的一脚。
- 后台「界面风格」右上角当前风格 tag 在窄卡里折成两行，补 `white-space: nowrap`。

## [0.9.0] - 2026-12-22

### 新增

- 公告：后台「公告」页（`GET|POST /api/announcements`、`PUT|DELETE /api/announcements/:id`）写标题、正文、配图、外链与按钮文字、开始/结束时间、是否置顶；真相在 `data/announcements.json`，每次保存重写 `public/brand/announcements.json`（`dist/` 存在时同步一份），首页刷新即出现，不用重新构建。
- 公告状态由浏览器端按 `startAt` / `endAt` 现算（`live | scheduled | ended | off`），到点自动从首页撤下、不用回后台手动关；`pinned` 关掉只是「存着不置顶」。
- 首页公告卡（`AnnouncementCard.astro`）：hero 下面最多 3 条进行中的公告，左侧 3px 品牌色条 + 6% 品牌色径向渐变，正文 3 行截断、可选 16:10 配图与 CTA，右上角 × 关闭按 id 记进 `localStorage`。
- 归档页新增「公告」一节：构建时读 `data/announcements.json`，新老公告全列、可展开看正文与配图，过期的标「已结束」；一条都没有时整节不渲染。锚点补 `scroll-margin-top`，从首页跳过来不被 sticky 顶栏盖住。
- 公告行与抽屉编辑器：四个状态计数（置顶中 / 待开始 / 已结束 / 不置顶）、状态徽章、时间段、配图与外链标记；正文带字数、配图从媒体库选、`datetime-local` 选时间、置顶开关，删除走 `dangerDialog` 三秒倒计时。
- 共享口径 `src/lib/announcements.mjs`（字段归一、状态判定、排序）+ `announcements.d.mts`；后台落盘走 tmp + rename 原子写，坏文件先备份成 `.broken-<时间戳>`。

### 变更

- **收藏页对所有人开放**：`GET /api/bookmarks` 不再对访客返回空列表，统一回 `{ admin, items }`——`admin` 只表示「你是不是本人」。列表始终渲染，本人多出「取消 / 清空」，访客多一张讲 `Ctrl/⌘ + D` 的说明卡（排在列表下面）。
- 收藏页文案分两套：范围写「存在项目里」/「作者收藏」，空态写「在文章标题下面点收藏」/「作者还没收文章」，访客不会再看到只有本人能做的操作提示。
- 访客在文章页点「收藏」的逻辑不变：仍弹浏览器书签说明，不假装收藏成功。
- 写收藏的 401 文案从「收藏夹只对博主开放」改成「只有作者本人能改收藏夹」，不再和「列表已公开」自相矛盾。
- 后台导航加「公告」（bell 图标，排在媒体库之后、节日之前）；`pin` 图标删掉，列表行统一用 bell。

### 修复

- 公告卡是 JS 拼 `innerHTML`，Astro 默认 scoped 样式加不上 `data-astro-cid-*`，整卡样式失效、首页冒出一个巨大的黑色「∩」形 SVG——改为 `is:global` 并把选择器锁在 `.announce` 下。
- `.announce { display: block }` 盖掉了 `hidden` 的 `display:none`，没公告时也占位，补 `.announce[hidden] { display: none }`。
- 首页分类带原本用 `-1rem` 抵 hero 留白，插入公告后两段贴在一起（实测 -12px）；用 `.announce:not([hidden]) ~ .home-cats` 改到 28px（移动端 24px）。必须用通用兄弟选择器 `~`——dev 模式下 Astro 会在两者之间插一个空元素，相邻的 `+` 命中不了。
- 归档锚点被顶栏遮住，补 `scroll-margin-top`（桌面 5.5rem、窄屏 6.75rem）；窄屏公告配图限制高度，不再拉成一整屏。
- 后台列表行的 pushpin 图标读起来像个气球，换成 bell。

## [0.8.1] - 2026-12-22

### 变更

- 天气特效由 DOM 贴图改为 canvas 物理层（`src/components/FestivalWeather.astro`），`BaseLayout` 里原来那套 `snowPath / runSplash / stopSplash / mountWeather` 收成一次 `festival:weather` 事件派发；`.fx-flake / .fx-drop / .fx-snow-lip / .fx-splash*` 与它们的 keyframes 一并删掉。
- 雪从「一条贴上去的雪脊」变成「堆出来的高度」：撞击点按余弦权重铺开，桶与桶之间有上限，绘制时做三点平滑，雪包是缓坡不是锯齿。
- 横拖卡片可以剥雪：慢拖只掉雪屑，快拖才起雪雾；卡片橡皮筋位移、松手回弹，刮雪期间该卡暂停堆积，其余卡照常落雪。
- 雨丝长度改为 12–26px、按远近分两档线宽、桌面密度提到 96 条；积水上缘由描边换成随雨量变厚的薄膜 + 一线高光。
- 雪雾改用预生成的径向软贴图（浅色主题一层冷灰蓝），碎雪在浅色卡面上补一道投影，白雪花不再糊进白卡。

### 修复

- 雪片只初始化一次，十几秒后天上就没货了；改为每帧 `maintain()` 补足目标数量。
- 单桶堆积让 12 秒后的总高度不到 0.5px、肉眼看不见，改为余弦卷积铺开并提高堆积量。
- 浏览器原生的「拖图片」会在剥雪起手时抢走指针事件（`pointercancel`），下雪时关掉卡内图片 / 链接的 `-webkit-user-drag` 并拦 `dragstart`。
- `festival.css` 里 `.fx-splash {` 同时出现在组合选择器中，按 `IndexOf` 批量替换会误伤整段样式，改为唯一定位后重写。

## [0.8.0] - 2026-12-22

### 新增

- 节日主题引擎：到日子自动换主题色、首页右上角图案与下雪 / 下雨特效，六个节日（元旦、春节、平安夜·圣诞、万圣节、购物季、国庆节），日期口径分「每年重复」与「按年算好的区间」两类（春节按 2025–2045 公历表推除夕，按除夕到正月初六的七天假期生效；黑五按 11 月第 4 个星期五现算）。
- 后台「节日」页（`GET|PUT /api/festivals`）：显示今天命中哪个节日及生效的色 / 图案 / 特效；三态（跟随日期 / 固定某个节日 / 全部关闭）+ 总开关 + 每个节日的单独开关，保存即重写运行时文件，前台刷新就换主题。
- `scripts/festival-runtime.mjs`：把 `src/data/festivals.json` 编译成 `public/brand/festival.json`（每个节日的色阶预先生成），`predev` / `prebuild` 自动跑；跨年、换天都不用重新构建。
- 首页右上角节日图案改用微软官方 Fluent Emoji 的 3D 素材（`public/brand/festival/<id>.png`，MIT）：去掉原来的方形底板与名字标签，换成悬空物件 + 品牌色光晕 + 12 秒浮沉；只加载命中的那一张，没节日的页面不下图。
- 天气层 `src/components/FestivalWeather.astro`：全站一块 `<canvas>`，雪片 / 雨丝 / 碎雪 / 雪雾 / 水珠 / 水花环共用一套粒子（上限 320，每帧补足），风每 3.5–7 秒换向，雨丝倾角与雨量、雪片横飘都跟着它。
- 积雪：每张卡按 6px 分桶记积雪高度（`Float32Array`）。雪片撞上上边线即以落点为中心按余弦权重加厚（单桶上限 9px、无新雪时缓慢塌陷），绘制时按 x 线性取样再叠两段低频波做雪包，雪体压进卡面 4px，靠冷调渐变 + 脊线描边 + 内侧高光 + 雪粒 + 12px 薄霜读出厚度。
- 圆角不再积雪：读 `border-top-left-radius` 得到半径，落在圆角段的雪片直接滑掉，雪脊与薄霜只铺在两条圆角之间的直边上。
- 滚轮也能剥雪：按滚动速度（`|deltaY| / 间隔`）算风蚀，每秒 550px 以下不掉雪，快甩时整卡积雪在约 1 秒内被吹散，同时从边线抖落碎雪。
- 横拖剥雪：手贴上沿 90px 内横划才接管手势，卡片三倍阻尼橡皮筋位移（±22px），剥离量与「接触区转成碎雪 / 雪雾」都按手势速度分级——慢拖掉雪屑，快拖起雪雾，飞散粒子受重力与阻力；松手 340ms 回弹，拖动过则吞掉随后的 click。
- 雨水花：一个落点画四件——抛起再落回的水珠、压扁后摊开的水花环（只给 55% 的落点配）、随雨量变厚的积水膜（`wet` 累积、上缘一线高光、按 0.22/s 蒸发）、跟着落点走的一段白光反光。
- 雪片分层：每片雪按 `depth` 决定半径、透明度与下落速度，画的是径向渐变贴图，近处大而虚、远处小而实。
- 后台「个人」页（仪表盘之后）：头像、称呼、一句话简介、所在地、三项联系方式都能改，右侧是前台顶栏头像卡的实时预览；归档与收藏是否进导航一并在这里开关，并给出按年份的归档统计。
- 站点配置层 `src/data/site.json`：站点名、副标题、描述、作者与联系方式、主题色、页面开关、隐藏分类收敛到同一个文件，前台与后台都从它派生。
- 站点主题色：`src/lib/brand.ts` 由主题色推出 Fluent 品牌色阶（hover / pressed / 选中底色 / 描边），设置页可选预设色或输十六进制，整站按钮、链接、选中态跟着变。
- 文章页批量操作条：全选、发布、转草稿、改分类、删除，与评论页同款常驻样式。
- 媒体库支持搜索、类型筛选、分页、多选与全选删除；点开单个媒体可在抽屉里大图预览、复制路径、替换文件。
- 分类页支持隐藏分类：只从导航、分类菜单、首页分类带和分类总览撤下入口，文章、分类页与 RSS 不动。
- 数据页「阅读趋势」：区间可选近 30 天 / 本季度 / 近一年，给出当前与上一窗口的日均曲线、环比与同比；上一窗口没有记录时显示「—」而不是 -100%。
- 「按年份归档」与「收藏」页面入口可在个人页关闭。
- 收藏改为服务端：博主登录后台后收藏会写进 `data/bookmarks.json`，`/bookmarks/` 列出并从新到旧排序，可单条取消、一键清空；换浏览器与设备都还在。
- 主题色运行时：`src/lib/brand-core.mjs` 统一色阶算法，`scripts/theme-runtime.mjs` 与后台保存动作都会写 `public/brand/theme.json`，前台加载后按需替换 `<style id="brand-runtime">`，**改色刷新即生效，不用重新构建**。
- 后台新增 `GET|POST /api/bookmarks`（未登录只回 `admin:false`）与 `GET /assets/brand-theme.css[?hex=]`（现算色阶、不缓存）。

### 变更

- 前台品牌色运行时改为同时读取 `/brand/theme.json` 与 `/brand/festival.json`：命中节日时节日色优先于站点主题色，退出节日窗口自动回落。
- `brandCss()` 新增 `{ force }` 选项，节日若恰好选中 Fluent 默认蓝也不会被当成「无需覆盖」而吞掉。
- 雨丝由 8vh 缩到 5.5vh、桌面 32 条减到 26 条，避免满屏竖线读成划痕；水花只落在卡片上沿，不在正文里凭空冒圈。
- 仪表盘两张卡片等高：写作节奏与分类分布共用行高，底部信息条补齐空白。
- 评论页的批量条改为常驻，不再「选中后才滑出」；危险操作统一走 `dangerDialog`——红色标题、受影响条目清单、3 秒倒计时后才可点确认。
- 后台顶部导航换成十一项（仪表盘 / 个人 / 数据 / 文章 / 评论 / 分类 / 标签 / 媒体库 / 节日 / 构建与发布 / 设置），图标与文案对齐 Fluent 2。
- 窄屏（≤1100px）下趋势指标改两列，卡片底部信息条收起，评论行的操作按钮改为换行，避免把卡片撑出屏幕。
- 访客点「收藏」不再假装收藏成功：浏览器不允许网页替用户打开「添加书签」，改为弹一张说明卡（快捷键 / 右键添加书签 / 复制链接）；收藏页对访客也改成同一套说明，而不是一个空列表。
- 设置页把「站点主题色」与「外观」合成一张「外观」卡：预设色、十六进制、取色器、四档色阶预览、深浅色切换都在这里；点色即时预览（换后台自己的 `#brand-theme` 样式表），450ms 防抖后自动保存，状态行显示「已保存 · 前台刷新即生效」。
- 设置页由等高两列网格改为两列瀑布流（`columns: 2` + `break-inside: avoid`），每张卡按内容自然高度排，不再为对齐拉出大片空白；≤1100px 单列。
- 深浅色切换改为就地更新按钮状态，不再整页重渲染。

### 修复

- `admin/lib/ops.mjs` 漏引 `statSync` 导致 `/api/info` 报错的问题。
- 环比标签拼成「上一个本季度」这类别扭说法，改为「前 30 天 / 前 90 天 / 前一年」。
- 收藏说明卡（`<dialog>`）被全局 `margin: 0` 重置顶到左上角，补回 `margin: auto` 让原生居中生效；底栏按钮补 `align-items: center`，快捷键整组 `nowrap` 不再被拆到两行。
- 节日积雪挂在没有定位的容器上时会跑到页顶，改为挂载前补一次 `position: relative`。

## [0.7.2] - 2026-12-21

### 变更

- 站点标识统一换成新的 `p` 连体字形：顶栏、后台登录卡与侧栏、启动器 exe 与标题栏，全部用同一张源图导出的图标，不再一处处手绘字块。
- 品牌方块改为 Fluent 品牌色纯色（去掉了原来后台那层 `linear-gradient(135deg, …)` 自造渐变），圆角与标记占比按尺寸做光学修正（16–24px 62%、25–48px 68%、更大 75%）。

### 新增

- `public/brand/`：各尺寸 PNG 图标（16 / 32 / 48 / 180 / 192 / 512）与白色标记，`favicon.ico` 换成 16–256 多尺寸。
- `site.webmanifest`：Web App Manifest，配合 `apple-touch-icon` 与 `theme-color`，<head> 里不再只有一枚 SVG favicon。
- `scripts/brand-icons/`：标识导出器，一条命令把源图导出成上面全部文件（含 `app.ico`），换图换色不用手改资源。

### 移除

- `public/favicon.svg`（单尺寸自绘 SVG），连同后台服务里 `/favicon.svg` 的旧路由。

## [0.7.1] - 2026-12-21

### 补充

- 新增 `LICENSE`（MIT，代码部分）与 README 的「许可」一节，明确文章与图片不随代码授权。
- 新增 `CHANGELOG.md`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`。
- 新增 `.github/`：CI（`check` + `build`）、Issue 表单、PR 模板、Issue 模板选择页。
- README 顶部加徽章；技术选型表补上「评论区」「本地后台」「一键启动器」三项，并修正仍写着 Giscus 的旧描述。
- 修正 README 里 `package.json` 示例的版本号与脚本清单（补 `version:*`、`admin`）。

## [0.7.0] - 2026-12-21

### 新增

- 顶栏作者头像卡：鼠标移入或点按头像，浮层给出 GitHub / 邮箱 / 抖音三个联系方式，底部进「关于我」。
- 播客特别篇《慢半拍 · 朗读｜关于你的梦》（1 分 41 秒，朗读李修文《山河袈裟》片段）。
- 播客播放卡片：右下角浮动，封面等化器、进度条、倍速无关的极简控制，手机端改为底部居中。
- 首页分类入口改成一条分段导航，六个入口（五类 + 全部）共用一张底。

### 变更

- 播放入口从文末附件区搬到文章标题下方，正文末尾的音频降级为「文件名 + 下载」。
- 顶栏导航去掉「关于」；作者署名统一为 Allen Lau，关于页与页脚、站点描述同步。
- 联系方式浮层里去掉「GitHub / Mail / 抖音」文字标签，图标后直接跟账号。

### 修复

- 正文列表符号被 Tailwind preflight 清空。
- 播客列表的时长文案会带出整条备注，把波形挤没。
- 播客期号按列表下标倒推，插入特别篇后全偏；改为从标题读取。

## [0.6.0] - 2026-12-17

### 新增

- WinUI 3 启动器 `PirrorismLauncher.exe`：一个窗口里选前台 / 后台 / 全部启动，带运行日志与设置页，产物随项目分发。

### 变更

- 取代 `start-blog.bat` 与 `start-admin.bat`，不必再开两个命令行窗口。

## [0.5.0] - 2026-12-17

### 新增

- 图片灯箱：点正文图片放大，支持键盘左右切换与 `Esc` 关闭。
- 收藏页与分享按钮：收藏存 `localStorage`，分享在触屏上调系统面板、桌面复制链接。
- 移动端导航抽屉。

## [0.4.0] - 2026-12-17

### 新增

- 后台数据面板（阅读量、评论数、最近发布）。
- 评论批量操作、点赞与举报。
- 归档页与「相关阅读」。

## [0.3.0] - 2026-12-15

### 变更

- 首页分类卡改为紧凑单行。
- 首页每页 9 篇，新增「热度」「热议」排序。
- 详情页页头、页尾、前后篇与评论区不再为右侧目录留空位。

## [0.2.0] - 2026-12-14

### 新增

- 评论身份记忆（昵称、邮箱）与反垃圾限流。
- 后台「30 天记住我」。
- 首页分类入口。

### 变更

- 合并前后台启动脚本。

## [0.1.3] - 2026-12-13

### 新增

- 本地后台、自建评论（验证码 + 审核）、五个分类的示例内容。

## [0.1.2] - 2026-12-13

### 变更

- 文章排版对齐 Fluent 2 官网文章区。

## [0.1.1] - 2026-12-12

### 修复

- 双击启动时找不到 Node.js。

## [0.1.0] - 2026-12-12

### 新增

- 版本号管理脚本与规则。

## 0.0.x — 2026-12-12

### 新增

- 初始化项目：Astro + Tailwind CSS + Fluent 2。
- 播放器从 Vidstack 迁移到 Video.js 10，新增一键启动脚本。

[0.7.1]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/aeon20071/Pirrorism_Blog/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/aeon20071/Pirrorism_Blog/releases/tag/v0.1.0

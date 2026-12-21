# 更新日志

版本号规则见 README「版本号规则」：上线前固定 `0.MINOR.PATCH`，功能与结构调整走 MINOR，修复与文档走 PATCH，每次发版打 `vX.Y.Z` 标签。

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

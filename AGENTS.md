# AGENTS.md — Celestian 项目协作约定

> 面向接手本项目的 AI Agent 与开发者。本文件是**硬性约定**，新增或修改页面前必须先读。

## 1. 工具页/WORKBENCH 统一路由约定（重要）

**所有一次性工具页、工作台、编辑器、内部维护页面，统一挂在 `/studio/*` 路由下。** 不允许在 `/studio/` 之外新建工具页路由。

- 面向公众的正式内容页（百科、地图、档案等）**不受此约束**，继续用现有路径。
- 新增工具页时必须同时做三件事：
  1. 在 `src/App.jsx` 增加 `/studio/<page>` 路由（旧路径保留为 `Navigate replace` 重定向）。
  2. 在 `studio/index.html` 聚合门户中加入入口卡片。
  3. 在本文件「路由登记表」中登记。
- 禁止新增独立的顶层 HTML 工具页（如根目录 `xxx-tool.html`）；确需独立页面时放到 `public/studio/` 或纳入 Vite 多页面构建，并挂到 `/studio/*` 路径。

## 2. 已登记路由

### 聚合门户与静态工作室页（Nginx 直接服务 `studio/*.html`）

| 路径 | 说明 |
| :--- | :--- |
| `/studio/` | 开发者工具中心 · 聚合门户（`studio/index.html`） |
| `/studio/character.html` | 众生录 · 人物创作者工作台 |
| `/studio/map.html` | 海陆图志 · 地图工坊 |

### React 工具路由（`/studio/*` 由 React Router 接管）

| 规范路径 | 页面组件 | 旧路径（重定向） |
| :--- | :--- | :--- |
| `/studio/functions` | `FunctionsPage` 有求必应 | `/functions/*` |
| `/studio/functions/badge` | `BadgePage` 统一制证 | `/functions/badge` |
| `/studio/painter` | `MapPainterPage` 涂色工作台（旧地图） | `/map-painter` |
| `/studio/mapplus/copy` | `MapCopyEditor` 文案室 | `/mapplus/copy` |
| `/studio/mapplus/descriptions` | `CountryDescriptionsPage` 国家简介对照 | `/mapplus/descriptions` |
| `/studio/mapplus/migrate` | `MapMigrationPage` 迁移工作台 | `/mapplus/migrate` |
| `/studio/mapplus/paint` | `MapPainterPage` 涂色工作台（MapPlus） | `/mapplus/paint` |
| `/studio/mapplus/water` | `MapWaterEditorPage` 水域编辑 | `/mapplus/water` |

### 独立 HTML 工具页

| 路径 | 说明 | 归属 |
| :--- | :--- | :--- |
| `/political-study.html` | SVG 疆域测绘台 | 历史独立入口，保留原路径；已收录进 `/studio/` 聚合门户 |
| `/map-ship-editor.html` | 船只编辑器 | 历史独立入口，保留原路径；已收录进 `/studio/` 聚合门户 |

> 注：`/mapplus/text`、`/mapplus/wonders`、`/mapplus/parcels`、`/mapplus/place`、`/mapplus/workbench` 是重定向别名，仍保留原路径行为，不视为独立工具页。

## 3. 静态资源与构建的边界

- `studio/*.html` **不在** Vite 构建输入里（见 `vite.config.js` 的 `rollupOptions.input`），生产环境由 Nginx 直接服务磁盘文件；改动后需要单独部署到服务器的 `studio/` 目录。
- `/studio/xxx`（无 `.html` 后缀）在 Nginx 下走 `try_files ... /index.html` 回退，由 React Router 接管。因此静态门户 `/studio/` 与 React 工具路由可以共存。
- 推 GitHub 与部署服务器是**独立操作**；推代码不代表线上更新。

## 4. 其它约定

- 构建：`npm run build`（先跑 `fonts:check`）；MapPlus 素材生成需要 Python 3 + Pillow。
- 本地普通 `/mapplus` 优先读取最近一次构建的烘焙瓦片和预编译政区。编辑后用 `/mapplus?liveDraft` 看实时政区草稿，重新构建可更新普通预览的快照。
- 数据源/API 依赖线上 Supabase，仓库不含完整离线数据库。
- 未采用的设计预览页与试稿素材只在本地保留，不入库、不进生产构建。
- Windows 沙箱里跑 MapPro 浏览器回归时，使用 `scripts/check-mappro-cold.cjs` 的专用测试浏览器配置，每批只启动一次浏览器，每轮使用独立上下文。避免在循环中反复以全新配置启动 Chrome，曾因此触发 CodexSandboxOnline 锁定。上下文冷加载与进程冷启动需分别标注。
- 势力映射集中在 `src/map-country-factions.js`；无映射国家在 MapDetail 显示中性星盘徽记。

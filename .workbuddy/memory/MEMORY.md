# Celestian 项目长期笔记

## 项目定位
"无光的伊甸园"——幻想世界设定站（百科全书 + 海陆图志 + 人物/势力档案）。线上：https://celestian.jimmyhuang.cn/
GitHub：JimmyHuang05/celestian。当前工作分支 `mapplus-release-20261202`（另有 master、release/mapplus-1818）。

## 技术栈与结构
- React 19 + Vite 8 + react-router-dom 7 + React Compiler；Leaflet 1.9.4（地图）、Three.js 0.186（动态肖像）、Supabase JS（数据服务）。
- 主站 `src/App.jsx` 路由：首页 `/` → `/encyclopedia/`；`/map`（旧地图）、`/mapplus`（当前重心）、`/mapplus/*` 工作台（copy / descriptions / migrate / paint / water）；`/functions/*` 历史功能。
- `src/pages/` 页面组件；`src/components/encyclopedia/` 百科组件；`src/` 顶层大量 `map-*.js`、`mapplus-*.js`、`*-places.js` 为国家/地区/污染/文化等数据模块。
- `public/map/world-240705-base-v2/` 为当前地图瓦片与区域标记；`public/mapplus/` 为 MapPlus 素材（terrain、ocean-tiles、parcels、landmarks 等）。
- 多页面构建入口见 `vite.config.js`：index、political-study、map-ship-editor、character-profile(-classic)、faction-profile、unconventional-affairs、imperial-knights。

## 关键约定
- **工具页统一路由（硬性）**：所有一次性工具页、工作台、编辑器、内部维护页统一挂在 `/studio/*` 下，不允许在 `/studio/` 之外新建工具页路径。规范见仓库根目录 `AGENTS.md`（必须读）。新增工具页须同时更新 `src/App.jsx`、`studio/index.html` 聚合门户、`AGENTS.md` 路由登记表。旧路径保留 `Navigate replace` 重定向。正式内容页不受此约束。
- 推 GitHub 与部署服务器是**独立操作**；推代码 ≠ 线上更新。生产由 Nginx + Supabase 托管，凭据不入库。
- 构建命令 `npm run build` 会先跑 `fonts:check`；MapPlus 构建依赖 Python 3 + Pillow。
- 数据/API 依赖线上服务，仓库不含完整离线数据库。`/data/` 部分资源同样依赖服务器。
- 未采用的设计预览页与试稿素材只在本地保留，不入库、不进生产构建；`legacy/` 保留怀旧版源码。
- 势力映射集中在 `src/map-country-factions.js`（FACTIONS / COUNTRY_FACTIONS），无映射的国家在 MapDetail 显示中性星盘徽记。
- `studio/*.html` 不在 Vite 构建输入里，生产由 Nginx 直接服务磁盘文件；`/studio/xxx`（无 .html）走 try_files 回退到 index.html 由 React Router 接管，二者共存。改 `studio/index.html` 后须单独部署到服务器 `studio/` 目录。

## 近期工作重心（2026-12）
MapPlus 地图与国家档案：国家名称/外文名/势力/人物链接更新、地区城市命名、国家简介三栏编辑器与地图实时同步、地图边界钳制到金色边框、全览模式控件隐藏、相关人物与头像裁剪。最近提交 d54133a：移除沿海集团，新增喀琉珊德安全协定（Kalisande Pact）。

## 待处理
- 根目录 `hoi4_faction_icons/` 未被 Git 跟踪：273 个 PNG（4.2M），来自 Kaiserreich / The New Order: TLOE / vanilla 的势力图标，疑似准备用作阵营徽记素材。用途待用户确认。

## 相关目录
`D:/Files/celestian` 是另一份更早的本地副本（含 VISUAL_UPGRADE 计划文档），非当前工作区。

# 角色页交接 · 2026-11-12

正式入口 `/character-profile.html` 采用已确认的纸上星仪角色页，复用 `src/studies/character-threshold-study.js` 和其样式、星盘实现。实验地址继续可用，与正式页共用实现。

旧版群星角色页封存在 `/character-profile-classic.html`，保留原 HTML、`src/character-profile.js` 及其原有样式与交互模块。此入口也参与生产构建，可从开发导航「封存页面」进入；支持原有 `?id=` 参数。

旧版与新版共用角色数据、原立绘、字体及音频资源。请勿把旧版脚本及相关样式当作废弃代码删除。新版塔罗卡不替换旧版星盘使用的原立绘。

主页原有星环过渡通过 `threshold-frame.js` 适配新版；旧版 `nightfall-frame.js` 保持保留。

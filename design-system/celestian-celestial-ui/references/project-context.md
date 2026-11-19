# 项目状态与代码入口

记录时间：2026-11-12。修改前以用户当前指令与仓库内容为准。

原工作区 `D:/Projects/celestian/github`，开发端口曾为 5173。跨机器时从实际工作区定位，不要求这些绝对路径存在。

## 正式与试验边界

- 主页已采用象牙白、群青、金色 SVG 配蓝圈、正向对称星环。中心一个“神”字，神 SVG 隐藏。
- 桌面六入口：左上敌对物种、右上专有名词、左侧势力、右侧圣物、左下角色、右下海陆图志。尺寸属于槽位，不跟名称变化。
- 海陆图志接 MapPlus。自定义地图过渡页已被删除，不恢复。
- 正式角色页仍为原版暗色群星页，主页通过放慢的“星环入夜”进入。
- `character-threshold-study.html` 是独立本地实验：圆星盘、3:4 卡、蓝色垂带与影子、前景人物、纸白档案。已有细节修正，尚未获准替换正式角色页。
- 旧 `character-paper-study.html` 的满纸连线和大矩形档案框已放弃，不作正面范式。
- 左下通用播放器与顶部悬浮播放器均不作规范，除非用户重新开启设计，否则维持隐藏。
- “角色 6/7”等是项目内容，不是设计常量；无关页面不得复制数据。

## 活源码入口

| 能力 | 相对项目根的文件 |
| --- | --- |
| 主页 DOM、徽记、入口 | `src/components/encyclopedia/StarAtlas.jsx` |
| 圈框、字阶、材质 | `src/components/encyclopedia/star-atlas.css` |
| 主页几何、纸纹、眼睛、月相 | `src/components/encyclopedia/star-atlas.js` |
| 项目六徽记 | `src/assets/encyclopedia-icons/node-emblem-*.svg` |
| 字体角色与本地字体 | `src/fonts/index.css`、`src/fonts/faces.css` |
| 通用按钮 | `src/page-actions.css`、`src/page-actions.js`、`src/profile-sound.js` |
| 原版角色页 | `character-profile.html` |
| 星环入夜控制 | `src/studies/star-ring-nightfall.js`、`src/studies/nightfall-frame.js` |
| 正式过渡容器 | `src/components/encyclopedia/CharacterNightfall.jsx` |
| 新角色试验页面 | `character-threshold-study.html` |
| 新角色排版与行为 | `src/studies/character-threshold-study.css`、`src/studies/character-threshold-study.js` |
| 新角色场景与实圆几何 | `src/studies/threshold-scene.js` |
| 卡片连续轨迹和深度 | `src/studies/threshold-door-track.js` |
| 人物真实数据 | `public/character-profile/characters.json` |
| 现有立绘动效与加载 | `src/profile-portrait-motion.js` |
| 档案结构化文本 | `src/profile-content.js` |

`assets/code/` 保存关键绘图与样式快照，来源见 `source-manifest.json`。相对导入、DOM 结构与字体依赖原项目；使用前读接口，不当作独立应用运行，不覆盖更新的实现。人物立绘、正文与字体文件未重复打包，复用项目资产。

## 验证重点

同视口对比新旧角色页信息面积；检查 1912×994、1510×920、1280×720 及手机。六人都检查头饰、披风与正文间隔。缩略卡保持 3:4；圆不拉伸；最近卡在上层；动画不在人物中心闪现。

通用按钮高于场景、纸纹、档案，尺寸边距统一。正文展开、收起和滚动后仍可命中。DEV 页签工具不是正式美术元素。

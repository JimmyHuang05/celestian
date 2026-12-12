# 金属浮雕徽记制作工作流

用于 MapPro 详情页顶部的阵营、地点和异常现象徽记，也可用于同风格的新题材。参考 TNO 阵营图标的紧凑构图、深色金属与局部亮色。图案从 Celestian 的设定、旗帜和地理资料重新设计。

**先看 53 像素下能认出什么，再决定大图要加哪些细节。** 一轮交付包括同一主题的多种构图、同一页面位置的试装、推荐理由和透明素材。只要求出方案时，保持页面原样。

## 1. 用现有作品校准

下表中间列链接到可编辑的 SVG。右边两列使用项目现有 WebP，能直接比较底稿经过渲染后的效果。

| 题材 | 底稿与构图 | 放大 | 目标尺寸 |
| --- | --- | :---: | :---: |
| 帝国联邦 | [1A 共主冠章](examples/orania-empire.svg) · 奥兰尼亚红白十字铺底，王冠居中，强调共同君主 | <img src="../../src/mappro/factions/orania-empire.webp" width="108" alt="共主冠章"> | <img src="../../src/mappro/factions/orania-empire.webp" width="53" alt="共主冠章小图"> |
| 查士赫里忒圣约 | [2A 银翼盟誓](examples/hispernia-covenant.svg) · 抽取飞马一翼，右上破框，左下用橄榄枝平衡 | <img src="../../src/mappro/factions/hispernia-covenant.webp" width="108" alt="银翼盟誓"> | <img src="../../src/mappro/factions/hispernia-covenant.webp" width="53" alt="银翼盟誓小图"> |
| 工团国际 | [3F 断链](examples/peoples-liberation-front.svg) · 红闪电切断银链，断开的两端压在闪电前，让动作可见 | <img src="../../src/mappro/factions/peoples-liberation-front.webp" width="108" alt="断链"> | <img src="../../src/mappro/factions/peoples-liberation-front.webp" width="53" alt="断链小图"> |
| 阿尔蒂库里翁同盟 | [4B 半岛霸权](examples/kalisande-pact.svg) · 单首金鹰压在四国疆域之上，红铜盾衬托狭长金色版图 | <img src="../../src/mappro/factions/kalisande-pact.webp" width="108" alt="半岛霸权"> | <img src="../../src/mappro/factions/kalisande-pact.webp" width="53" alt="半岛霸权小图"> |
| 霍恩河-维什支海同盟 | [5B 北方协定](examples/hohen-vishch-alliance.svg) · 两国核心疆域用金银分色，黑十字和白熊各占一侧 | <img src="../../src/mappro/factions/hohen-vishch-alliance.webp" width="108" alt="北方协定"> | <img src="../../src/mappro/factions/hohen-vishch-alliance.webp" width="53" alt="北方协定小图"> |
| 恶土源旧版 | [B 裂隙之眼](examples/core-emblem.svg) · 黑色岩层沿裂隙张开，暖金色眼眶衬出深红竖瞳 | <img src="examples/core-emblem.webp" width="108" alt="裂隙之眼"> | <img src="examples/core-emblem.webp" width="53" alt="裂隙之眼小图"> |
| 恶土源现用 | [E 至暗天灾 · 九枚](examples/core-emblems/) · 潮汐之喉的暗色气旋 | <img src="../../src/mappro/core-emblems/pollution-core-proerth-ocean.webp" width="108" alt="潮汐之喉"> | <img src="../../src/mappro/core-emblems/pollution-core-proerth-ocean.webp" width="53" alt="潮汐之喉小图"> |

## 2. 确定主题，再分方案

1. **先写一句话。** 说清主体、关系和观看者应认出的第一件东西。例如“几个政治实体承认同一位君主”，可以用一顶王冠统摄多块旗色。
2. **核对资料。** 阵营查 [势力映射](../../src/map-country-factions.js)、[文化原型](../../docs/mapplus-cultural-prototypes.md)、主导国和成员国旗帜。先看政治组织方式，再选文化符号。帝国联邦按架空英联邦理解，避免船舵、船锚和泛海权意象。双主导国可以让两个主体等高、并置、共用底座。
3. **区分事实和隐喻。** 画版图时从 [MapPro 政区](../../public/mappro/politics/regions.json) 取路径，用共同包围盒等比缩放各国，保留相对位置。标明局部范围。先删小岛和细碎转折，再酌情加宽狭长轮廓。没有地理叙事时，可以完全舍去地球仪。
4. **用不同轮廓提出不同解释。** 按需求确定数量。可选共用标记、人物或动物、制度或仪式、发生中的动作、地形或器物。给各案编号和短名，写一句识别依据。继续出稿时沿用旧编号并递增。把初稿涂成黑色，如果几枚只剩同一个圆，优先改外轮廓和主次关系。

**跨题材示范。** 给恶土源设计时读 [九处观测记录](../../src/mappro/pollution.json)。E 套直接用地貌和灾害塑造轮廓，保留深色阴影和局部冷光，避开人造物、骷髅及五官。复用断环时取 `arc`，绕原坐标中心 `(16,16)` 旋转 180° 复制另一半，保留两个缺口。

## 3. 画 SVG 底稿

复制最接近的范例到本地草稿目录，保留 `defs` 中要用的渐变，替换主体。也可从空白 SVG 开始。根元素用 `width="480" height="480" viewBox="0 0 120 120"`，圆角连接与圆头描边。使用透明背景，文字需要时转为路径，素材自包含。

| 顺序 | 画法 |
| --- | --- |
| 轮廓 | 以 (60, 60) 为中心，先留约 6 个单位外边距。外轮廓用近黑色 2.3–3 单位，优先留出识别所需的缺口。 |
| 底层 | 按主题选暗盘、盾、旗、齿轮或镂空结构。暗面衬托亮主体，底层不要与主体争夺最高亮度。 |
| 主体 | 先铺大色块，靠遮挡表示前后。把动作线、翼尖或闪电伸出边框，仍要给投影留空间。对称体可先画半边再镜像。 |
| 刻面 | 内部分区用 1.2–2 单位暗线，刻面一侧亮、另一侧暗。关键缝隙建议至少 3 单位。53 像素下 1 个单位仅约 0.44 像素。 |
| 点睛 | 宝石、铆钉、裂纹和反光最后加。一个视觉中心、一种主要强调色。关掉点缀后主体仍应读得出来。 |

### 常用渐变

沿左上至右下排列色阶，末端适当回亮，形成金属反射。珐琅可用偏左上的径向渐变。色值为起点，实际效果看渲染图。

| 材质 | 由亮至暗的色阶 |
| --- | --- |
| 暗轮廓和黑铁 | `#0B0C11` 描边，`#484754 → #282A31 → #171720` |
| 旧金 | `#FFF4C3 → #DAB574 → #D09942 → #93622E → #B4874D → #775025` |
| 银 | `#FCFCF9 → #D8DFED → #C6C8C8 → #929097 → #B6B5BA → #747581` |
| 深蓝 / 暗红珐琅 | `#314B8C → #1E387A → #0A1B48` / `#E64A41 → #B9262C → #711623` |

## 4. 离线渲染

从仓库根目录运行。已用 Node.js 24.16.0 和 sharp 0.35.6 复现六枚成品。`sharp` 是此工作流的独立依赖。环境已有可用的 sharp 时可跳过安装。

```powershell
npm install --prefix workflows/metal-emblems --no-save --package-lock=false sharp@0.35.6
node workflows/metal-emblems/render.cjs
```

不带参数会渲染顶层范例。恶土源底稿以 pollution-core- 开头，渲染器自动减弱反光和颗粒。自定义 SVG 按传入顺序排列，可一次传多份，使用不同文件名。下面用已有底稿演示。

```powershell
$cores = Get-ChildItem workflows/metal-emblems/examples/core-emblems/*.svg
node workflows/metal-emblems/render.cjs $cores.FullName
node workflows/metal-emblems/render.cjs workflows/metal-emblems/examples/orania-empire.svg workflows/metal-emblems/examples/peoples-liberation-front.svg
```

[渲染器](render.cjs) 固定写入根目录 `output/metal-emblems/`。同名输出与 `proof.png` 会被覆盖，源文件和站点资源保持原样。对照图每行最多五枚，按控制台序号阅读。上方 192，下方依次为 75、浅底 53、32 像素。网页用 `webp/<文件名>.webp`。

**质感如何生成。** SVG 的色阶先转为高度，亮部凸起，深线下凹。两级模糊产生宽窄倒角，高度差控制受光和镜面反射。固定种子的颗粒调制表面，透明通道产生贴边阴影和向右下偏移的软影。最后从同一张 480 像素原图分别用 Lanczos3 缩小并轻锐化，192 像素版编码为 WebP，质量 94、透明度质量 100。所有计算都在离线完成。

## 5. 小尺寸验收与交接

- **先看 53，再看 32。** 暗底和纸白底都要试。细节糊成一片就合并线条，轮廓发黑就增大亮面或拉开相邻材质的明度。不要依靠继续锐化挽救构图。检查外缘透明且无裁切。
- **同位置比较。** 用同一个详情页、同一缩放和同一背景临时替换候选图。把放大图、编号、简短寓意和页面截图放在一起。指出首选理由及尺寸下会损失的细节。
- **只接入选定资源。** MapPro 阵营按势力 ID 放入 `src/mappro/factions/`，共用原有国家映射和无阵营星盘。恶土源顶部使用 `src/mappro/core-emblems/<恶土源 ID>.webp`，与地图点位和地形小图的断环分开。其他用途先找实际组件和显示尺寸。未采用试稿按 [项目约定](../../AGENTS.md) 留在 `output/`，不进构建。
- **接入后再验。** 跑 `npm run build`，确认预览服务读取了新构建。检查网络请求、实际显示尺寸和居中。54 像素外框扣去两侧边线只剩 52，注意全局图片最大宽度。验证切换条目、关闭、手机摘要与展开。Windows 沙箱按 [回归脚本](../../scripts/check-mappro-cold.cjs) 的专用浏览器配置执行，每批只启动一次，独立上下文分轮测试。

## 可复制的任务单

```text
使用 workflows/metal-emblems/README.md 制作徽记。
主题与页面位置：
需要表达的关系或现象：
设定、原型和已有标记来源：
必须保留的元素和禁用意象：
目标尺寸、背景和方案数量：
接入范围（只出稿、临时试装或接入指定版本）：
交付编号对照图、实际尺寸预览、推荐理由、SVG 和透明 WebP。
```

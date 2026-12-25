# 山河纪 · 开发与架构

项目使用 Next.js App Router、React、TypeScript、Zustand 和 Canvas 2D。网站和双击离线版复用同一套组件与绘图逻辑。历史数据、徽记、字体和高程均随项目提供。来源和使用范围见 [数据说明](SOURCES.md)。

## 本地运行

本次验证环境为 Node.js 24 和 npm 11。首次安装使用 `npm ci`。开发服务和静态预览默认都使用 [127.0.0.1:8108](http://127.0.0.1:8108/)，一次启动其中一个。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Next.js 开发服务 |
| `npm run check` | 执行严格 TypeScript 检查 |
| `npm test` | 验证纪年、史料、疆域、城市、相机、地势采样和链接状态 |
| `npm run build` | 导出网站到 `out/`，并生成双击离线包 |
| `npm run preview` | 使用 Python 3 预览导出的网站 |
| `npm run test:e2e` | 对运行中的应用执行桌面和移动端回归，可通过 `ATLAS_URL` 指定其他地址 |
| `npm run build:offline` | 只生成离线版，完成后打开项目根目录的 [index.html](index.html) |
| `npm run test:offline` | 重新生成离线包，使用断网的 Chromium 验证搜索、地势与对比 |

首次运行浏览器测试前用 `npx playwright install chromium` 安装对应浏览器。开发和构建会调用 [静态资源脚本](scripts/public.mjs)，将根目录的 `assets/`、样式和数据说明同步到生成目录 `public/`。修改这些文件后可单独运行 `node scripts/public.mjs` 并刷新页面。应用组件保留开发服务器热更新。

## 模块与数据流

- [页面入口](src/app/page.tsx) 和 [布局](src/app/layout.tsx) 提供静态外框、样式与元数据。[AtlasClient](src/features/AtlasClient.tsx) 挂载后读取地图和网址，创建独立的 Zustand store。
- [状态](src/state/atlas.ts) 保存年份、播放、图层、选中对象与对比选择。网址同步保留其他查询参数和锚点。浏览器前进或后退会重新解析选择。离线版读取启动参数，运行时不改写文件地址。
- [数据加载](src/data/loader.ts) 按需读取本地脚本。数据通过各自的脚本元素传给加载器，避免全局回调和重复注入。基础地图只装载一次，打开地势后才读取高程。早期和 1949 年的补充分期位于 [early.ts](src/data/early.ts)。
- [历史查询](src/domain/history.ts)、[纪年换算](src/domain/calendar.ts)、[政权标识](src/domain/polity.ts)、[代表城市](src/domain/cities.ts)、[史料选择](src/domain/statistics.ts) 和 [面积积分](src/domain/geometry.ts) 不依赖 DOM。地图年、疆域阶段和史料年份分开处理。同名政权的归属规则独立于颜色与徽记。
- [阶段预览](src/features/TimelineStages.tsx)和洞察共用 [地图阶段](src/domain/history.ts) 的起止年份。每段止于下一个快照的前一年，跳过公元零年。[阶段短标题](src/domain/timeline.ts)优先取简写，再取图集描述里的标题。时间轴始终按年定位，点标签可按阶段跳到首年。
- [时间轴](src/features/Timeline.tsx)、[政权卡片](src/features/PeriodCard.tsx)、[搜索与弹窗](src/features/Panels.tsx) 和 [对比](src/features/Comparison.tsx) 由 React 管理。固定参照后，时间轴、播放和搜索共同更新当前政权。初始时地图仍可点选同年的其他政权。对比卡可改选两侧、交换、切换叠加和分屏、查看数据。旧链接的 left 对应参照，right 对应当前年份，结束对比保留当前年。拖动分隔线直接更新画布，松手后保存位置。
- [地图组件](src/features/MapCanvas.tsx) 挂载、更新和销毁[引擎实例](src/engine/map.ts)。[手势绑定](src/features/mapGestures.ts) 处理鼠标、触控与滚轮。[页面适配器](src/features/mapHost.ts) 测量布局、定位光效画布，把选中对象和控件数值回传给 React。
- [详情面板](src/features/MapDetail.tsx) 渲染城市信息、人口与兵力、史料出处、地势和代表城市。[useRelief](src/features/useRelief.ts) 管理画布生命周期和异步请求，切换视图或关闭面板后忽略过期结果。[高程加载器](src/data/elevation.ts) 复用同一份格网，失败后可再次点击地势重试。

## 绘图与交互

[引擎接口](src/engine/types.ts) 定义了页面传入的场景、画布、布局和回调。每个实例独立保存视角、路径缓存和动画帧。引擎只绘制画布，通过回调通知页面更新控件。比例尺和分屏手柄等数值未变时，重绘不会触发相应的 React 更新。

| 修改目标 | 代码入口 |
| --- | --- |
| 主图投影、缩放和分屏适配 | [相机](src/engine/camera.ts) |
| 海陆裁切、疆域和地名 | [海岸线](src/engine/coast.ts)、[疆域](src/engine/territories.ts)、[标注](src/engine/labels.ts) |
| 鼠标高亮、年代切换和对比 | [悬停](src/engine/hover.ts)、[过渡](src/engine/transition.ts)、[分屏与叠加](src/engine/comparison.ts) |
| 立体疆域和操作 | [投影与绘制](src/engine/relief.ts)、[动画](src/engine/reliefAnimation.ts)、[旋转和点选](src/engine/reliefInteraction.ts) |
| 立体图上的数据 | [柱状图](src/engine/bars.ts)、[地势与采样](src/engine/terrain.ts)、[城市标注](src/engine/cities.ts) |

## 类型和样式

`src/` 的应用逻辑全部使用 TypeScript 和 TSX，由 [tsconfig.json](tsconfig.json) 开启严格检查。为支持直接打开本地文件，`assets/` 下的地图、海岸线与高程仍采用可由浏览器加载的数据脚本。构建脚本和浏览器测试单独运行。

[全局样式](style.css) 统一字体、颜色、间距、基础控件、面板和减少动态效果的偏好。组件样式放在 `src/features/` 下对应的 `*.module.css` 中。网站由 Next.js 打包，离线版由 esbuild 生成 `offline/app.css`。两种入口共用样式源文件。

## 链接与交付

[三国](http://127.0.0.1:8108/?year=240) · [汉唐叠加](http://127.0.0.1:8108/?year=240&compare=1&left=-100&right=741&mode=overlay) · [魏蜀分屏](http://127.0.0.1:8108/?compare=1&left=240&leftKey=曹魏&right=240&rightKey=蜀汉&split=45)

网站将 `out/` 作为 HTTP 服务根目录。双击离线版使用 [独立入口](src/offline.tsx) 和 [esbuild 脚本](scripts/offline.mjs)。复制离线版时保留根目录的 `index.html`、`offline/`、`assets/`、`style.css`、`seal.svg` 和 `SOURCES.md`。请同时保留源代码和许可文件，方便查阅史料及授权说明。

[GitHub Pages](https://ryanjin1.github.io/history-map/) 从 `gh-pages` 分支根目录发布。执行 `npm run build:pages` 会为站点设置 `/history-map` 前缀，并生成保留 `_next` 资源所需的 `.nojekyll`。将 `out/` 的完整内容（含隐藏文件）同步到该分支即可更新网站。常规 `npm run build` 仍用于根路径部署。

## 山河洞察

[洞察入口](src/insights/Insights.tsx) 使用独立的全屏对话框。主图继续保留相机和图层，进入时暂停播放。退出恢复主图，只有点击查看当年地图才调用主图的年份切换。按 Esc 先关闭统计说明或退出沉浸播放，再返回热力图、退出洞察。

- [构建脚本](scripts/insights.mjs) 用同一套补充分期，在构建期将每个多边形按奇偶规则转换成水平格网区间。网站与离线版分别生成 `public/insights.js` 和 `offline/insights.js`。更新格网、Worker 代码或基础数据后，运行 `node scripts/public.mjs` 并刷新开发页。离线版需重新执行 `npm run build:offline`。
- [后台统计](src/insights/useAnalysis.ts) 首次打开时加载本地数据脚本，通过 Blob 创建 Worker，支持断网和文件协议。时间范围改变时只传分期与政权编号，丢弃过时的计算结果。关闭面板时终止线程。
- [格网聚合](src/insights/aggregate.ts) 在后台计算归属更替、连续年数、边界、最大政权和重心。[地点查询](src/insights/model.ts) 按原始坐标独立查询政权序列，处理未覆盖年份、都城标记与地层取样。
- [热力图](src/insights/heat.ts) 用离屏栅格绘制地图与图例。[地层](src/insights/strata.ts) 按需加载 Three.js 透视相机，用 Canvas 路径绘制轮廓、侧壁和点选区域。[堆叠布局](src/insights/stackLayout.ts) 从下到上排列全部记录，选中层附近拉开间隔，密集处只隐藏重叠文字。
- [地层交互](src/insights/Stack.tsx) 共用地图的指针和触摸手势。滚轮向上浏览较晚的记录，向下浏览较早的记录。[触控板滚动](src/insights/layerScroll.ts) 按相邻事件的间隔累计位移，反向时重置累计量，系统惯性结束后吸附到最近一层。拖动旋转，双击或双指缩放。画布聚焦时用空格播放或暂停，上下换层，左右旋转。

## 世系

- 顶部导航的[世系](src/insights/StellarPage.tsx)使用独立路由 `/stars/`，离线版使用 `index.html?view=stars`。默认展示全景，网页版支持 `person` 参数定位一个人。星图不加载地图数据，也不订阅地图时间轴。返回时从当前标签页的会话存储恢复地图年份和疆域对比。
- [图谱](src/insights/chronicle.ts)汇总[早期王序](src/insights/earlyLineage.ts)、[历代在位表](src/insights/lineageData.ts)、[补充世系](src/insights/lineageHouses.ts)和[跨朝关系](src/insights/lineageLinks.ts)。[人物与关系](src/insights/imperial.ts)区分亲子、同辈、婚配、收养和帝位更替。人物姓名须唯一，朝代归属和坐标不用于推断关系。
- 横向按时代与首次即位次序排列，已知同年首次即位者共用横坐标。各段宽度随人物密度调整。早期王序在各自时段内依次排列，无在位段的亲属靠近已知亲属。近景君主按[国势节点](src/insights/fortunes.ts)及节点间的世次插值定高，同级同高，同年同高者横向错开，其他亲属按间距避让。每个有国势的分支从首位到末位均应覆盖。[投影](src/insights/stellarLayout.ts)让星点在全景与近景间平滑过渡，绘制、人物标签和点击命中共用屏幕坐标。横向定位沿用统一时间尺度。
- [全景星带](src/insights/galaxy.ts)以代表事件及分合点为锚，用统一的定性尺度平滑绘制趋势。分支在共用的分合点处有相同的高度与纵深。并立政权沿纵深分开，朝代内部的细微散布只帮助区分人物。装饰分支独立于亲缘和帝位更替数据。中景按可用空间显示君主和事件，近景恢复国势高度及亲属关系。
- [相机](src/insights/stellarCamera.ts)使用 Three.js 正交投影。正视按时间和国势读图，旋转时以朝代和人物为观察对象。缩放随时代移动相机并补偿纵向尺度。全景拖动旋转，正视近景横拖平移。倾斜时选择人物会在邻近角度中挑选遮挡较少的方向，手动操作可中断转场。“正视”只重置角度，“全景”还会重置人物和时间范围。
- [三维场景](src/insights/stellarScene.ts)按需载入 WebGL 渲染器。星核、星尘、星带细丝及关系线批量绘制，镜头停止后不持续渲染。[关系弧线与星点](src/insights/stellarObjects.ts)由三维坐标生成，高亮和普通连线共用曲线。[画布](src/insights/StarField.tsx)叠加人物标记与高亮，正视时叠加[星尘纹理](src/insights/galaxyDust.ts)。WebGL2 不可用或上下文丢失时保留相机投影与可交互的画布，恢复后重建场景。系统减少动态效果时禁用自动转场、视差和呼吸动画。
- [世系回归检查](src/insights/lineageChecks.ts)仅供测试，保留早前核对过的亲缘样例。[关系遍历](src/insights/starMeaning.ts)高亮直接亲属和三步内的跨朝亲缘路径，另行叠加直接前后任。帝位更替不参与亲缘推算。[图例和人物缩略图](src/insights/RelationMap.tsx)与主图共用[五类关系及可见性规则](src/insights/relations.ts)。星云纹理由[画布](src/insights/nebula.ts)生成并按颜色缓存。静态背景、星图和高亮分层绘制。

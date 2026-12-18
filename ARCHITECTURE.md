# 山河纪 · 开发与架构

项目使用 Next.js App Router、React、TypeScript、Zustand 和 Canvas 2D。网站和双击离线版复用同一套组件与绘图逻辑。历史数据、徽记、字体和高程均随项目提供。来源和使用范围见 [数据说明](SOURCES.md)。

## 本地运行

本次验证环境为 Node.js 24 和 npm 11。首次安装使用 `npm ci`。开发服务和静态预览默认都使用 [127.0.0.1:8108](http://127.0.0.1:8108/)，一次启动其中一个。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Next.js 开发服务 |
| `npm run check` | 执行严格 TypeScript 检查 |
| `npm test` | 验证纪年、史料、面积、地图分期和链接状态 |
| `npm run build` | 导出网站到 `out/`，并生成双击离线包 |
| `npm run preview` | 使用 Python 3 预览导出的网站 |
| `npm run test:e2e` | 对运行中的应用执行桌面和移动端回归，可通过 `ATLAS_URL` 指定其他地址 |
| `npm run build:offline` | 只生成离线版，完成后打开项目根目录的 [index.html](index.html) |
| `npm run test:offline` | 重新生成离线包，使用断网的 Chromium 验证搜索、地势与对比 |

首次运行浏览器测试前用 `npx playwright install chromium` 安装对应浏览器。开发和构建会调用 [静态资源脚本](scripts/public.mjs)，将根目录的 `assets/`、样式和数据说明同步到生成目录 `public/`。修改这些文件后可单独运行 `node scripts/public.mjs` 并刷新页面。应用组件保留开发服务器热更新。

## 模块与数据流

- [页面入口](src/app/page.tsx) 和 [布局](src/app/layout.tsx) 提供静态外框、样式与元数据。[AtlasClient](src/features/AtlasClient.tsx) 挂载后读取地图和网址，创建独立的 Zustand store。
- [状态](src/state/atlas.ts) 保存年份、播放、图层、选中对象与对比选择。网址同步保留其他查询参数和锚点。浏览器前进或后退会重新解析选择。离线版读取启动参数，运行时不改写文件地址。
- [数据加载](src/data/loader.ts) 按需读取本地脚本。数据通过各自的脚本元素传给加载器，避免全局回调和重复注入。基础地图只装载一次，打开地势后才读取高程。早期和 1949 年的补充分期位于 [early.js](src/data/early.js)。
- [历史查询](src/domain/history.ts)、[纪年换算](src/domain/calendar.ts)、[政权标识](src/domain/polity.ts)、[史料选择](src/domain/statistics.ts) 和 [面积积分](src/domain/geometry.ts) 不依赖 DOM。地图年、疆域阶段和史料年份分开处理。同名政权的归属规则独立于颜色与徽记。
- [时间轴](src/features/Timeline.tsx)、[政权卡片](src/features/PeriodCard.tsx)、[搜索与弹窗](src/features/Panels.tsx) 和 [对比](src/features/Comparison.tsx) 由 React 管理。对比两侧按各自选择派生数据，拖动分隔线直接更新画布，松手后保存位置。
- [MapCanvas](src/features/MapCanvas.tsx) 负责挂载、更新和销毁[地图实例](src/engine/map.js)。[引擎接口](src/engine/types.ts) 描述场景与事件。相机、路径缓存、手势和帧调度留在实例内部。对比、海岸线、立体图、地势和城市标注各有独立模块。立体图内部的详情控件仍由 [relief.js](src/engine/relief.js) 在专用的弹层节点内管理。
- 现有 Canvas 绘制与部分数据文件继续使用 JavaScript。`tsconfig.json` 对 TypeScript 和 TSX 启用严格检查。JavaScript 内部通过浏览器回归覆盖。

## 链接与交付

[三国](http://127.0.0.1:8108/?year=240) · [汉唐叠加](http://127.0.0.1:8108/?year=240&compare=1&left=-100&right=741&mode=overlay) · [魏蜀分屏](http://127.0.0.1:8108/?compare=1&left=240&leftKey=曹魏&right=240&rightKey=蜀汉&split=45)

网站将 `out/` 作为 HTTP 服务根目录。双击离线版使用 [独立入口](src/offline.tsx) 和 [esbuild 脚本](scripts/offline.mjs)。复制离线版时保留根目录的 `index.html`、`offline/`、`assets/`、`style.css`、`compare.css`、`seal.svg` 和 `SOURCES.md`。请同时保留源代码和许可文件，方便查阅史料及授权说明。

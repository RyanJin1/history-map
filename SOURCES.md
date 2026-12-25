# 山河纪 · 数据说明

本项目为本地运行的中国历史地理交互示意图。用 `npm run dev` 启动开发版。离线包生成后，直接打开项目根目录的 index.html 即可。网址参数 `?year=-221` 表示公元前 221 年。

## 分期与阅读

- 约前 2070 年至 1949 年，共 22 个浏览时期、236 个地图阶段。公元前 1 年直接接公元 1 年。时间轴按时期分段，每段内部按年均分，跨时期不能直接比较长度。短时期可用索引、年份搜索或左右方向键选择。
- 每个年份取不晚于该年的最新地图阶段。切换阶段时的渐变仅作视觉过渡，不表示疆域变化的实际方向或过程。色面表示主要政权或活动范围，部分虚线指都护府等特殊区域。并立、割据与过渡时期只展示代表性势力。政权归属、都城迁移、历史地名和水道均为概略呈现。
- 分期沿用地图数据的主要切换点。例如，西晋代魏后至灭吴前仍放在“三国”分期内，元朝建号后至南宋灭亡前仍放在“南宋”分期内。时间轴预览所示区间用于浏览，各政权的实际存续时间可能相互重叠。
- 公元前 841 年以前的纪年为推定，夏的历史地望尤其存在争议。前 403 年以前各范围为手绘示意，部分遗址跨越多个年代，图中并未复原逐年疆界。夏、商、西周、春秋、战国初期参考[中国国家博物馆《古代中国》](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail2.html)、[中国年表](https://atlas.dezhonger.com/china/)及[春秋列国地图目录](https://home.olemiss.edu/~gg/hstrymap/lishidit.htm)。
- 1949 年以 10 月 1 日中华人民共和国成立为终点。沿用 1946 至 1948 年阶段所示地理轮廓，更换名称与首都标志，不代表当日各方的实际控制线。图中未绘制完整海疆，不能用作标准地图或国界依据。

## 数据和许可

- [江山时序 Jiangshan Atlas](https://github.com/DeanChensj/jiangshan-map) © 2026 DeanChensj。本项目为非官方衍生作品，使用其 GPL-3.0 开放的政权、城邑、大事记与水系数据。上游政权图形源自 [Historical Basemaps](https://github.com/aourednik/historical-basemaps) 并经其修绘。未使用 CHGIS 郡县边界或 DataV 现代省界。
- 2026-12-14 依据上游 scripts/export_geojson.js 默认导出格式选取前 403 年至 1948 年的 229 个阶段。assets/atlas.js 为页面可直接读取和修改的地理数据。将重复轮廓合并，保留经纬度坐标，按阶段索引政权。周边仅取文字锚点。整理标题、调整新朝起点，改配色、标签位置与部分都城显示规则。前 403 年以前与 1949 年的阶段见 [补充分期](src/data/early.ts)。
- 地形和海陆线基于 [Natural Earth](https://www.naturalearthdata.com/downloads/) 1:10m Shaded Relief 及 Land 公共领域数据，裁切为东亚及外围底图并重新配色。默认黑底的海岸轮廓（assets/coast.js）从同一份 Land 数据简化提取，地形图在打开地形图层或立体疆域时加载。等距圆柱投影采用固定横向缩放，比例尺为视图中心纬度附近的近似值。
- 鸭绿江口至北部湾的海岸线和部分岛屿按阶段采用江山时序中相应的沿海轮廓。底图依次参考 91、280、1759、1946 年的图形，1898 年阶段单独适配。疆域可见时，重叠处只画政权边界。地形晕渲按相同的海陆轮廓裁切。分期仅用于图层对齐，无法反映逐年海陆变迁。
- 书法字采用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 中文字符子集，© 2018 The Ma Shan Zheng Project Authors，[SIL OFL 1.1](assets/OFL.txt)。
- 随附 [GNU GPL v3](assets/LICENSE) 全文。再分发含江山时序数据的衍生版本时请保留来源、变更说明、相应源文件及许可。

## 本地交互原型

桌面浏览器访问本地服务器时可选用 `?variant=A`、`?variant=B` 或 `?variant=C` 比较浮动信息卡、常驻大事记和纵向朝代索引。原型切换器只在本地带参数的预览中启用，左右键切换原型。正常访问时左右键逐年移动。

## 历代徽记

[徽记目录](assets/emblems/) 中的 40 枚 SVG 为「山河纪」原创图形，借用建筑、器物、花木等意象，供浏览时辨认时期与政权。它们不代表历史上实际使用的印信、旗帜或官方徽章。时代卡片和时间轴分组选单选用代表性政权的图案，所选政权不表示该时期唯一或正统的政权。[对应关系](src/domain/emblems.ts) 按时期区分同名政权。

## 代表色

[代表色表](src/domain/colors.ts) 为 216 个政权与势力指定固定色值，优先区分同一时期的相邻区域。地图填色、动态边光、标签和徽记沿用同一色系。未单独分配颜色的附属区域沿用当期代表色，以虚线区分。配色用于地图辨识，不代表史实中的官方用色。


## 立体疆域与数据柱

### 人口与兵力

[史料表](src/data/records.ts) 按政权保存人口、户数、兵力、记录年代、统计范围和出处。点选柱子可读原数，点击下方出处可联网查阅原文。每项独立选取距离地图年份最近的已收录记录，可能早于或晚于地图年份。距离相同时优先较早记录。没有逐年插值，也没有把缺失记录记成零。

- 人口多取户籍所载的“口”，登记范围因时代而异。户数单列。军人及家属的登记方式各异，两柱不能直接相加，也不宜据此计算军人占比。
- 兵力区分兵籍、核定兵额、估数、特定驻军和单次出征人数。例如[蜀汉降魏时的记录](https://zh.wikisource.org/wiki/文獻通考/卷十)列出带甲将士，[清代绿营兵额](https://zh.wikisource.org/zh-hans/清史稿/卷131)仅含绿营。各项口径见柱下标签和详情。
- 两柱位置不代表地理分布。为兼顾数量级差异，柱高为人数与当前较大值之比的平方根。每次选择政权时重新缩放，跨政权请比较标注数值。柱顶以万或亿为单位，保留至多两位小数。

### 地势

[地势视图](src/engine/terrain.ts) 使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 [Terrarium 高程数据](https://github.com/tilezen/joerd/blob/master/docs/use-service.md)。取第 5 级瓦片，横向编号 21 至 28，纵向编号 9 至 14。将像素值解码为米，双线性重采样到东经 57° 至 146°、北纬 15° 至 61° 的 0.05° 网格，按平方根编码到 [本地数据](assets/height-grid.js)。低于 −200 米的海底数据截断到 −200 米。

- 数据来自现代地形。图中沿用所选年代的疆界和主要水系。海岸、河道和古代地貌可能存在差异。为便于观察，垂直方向经过放大，远景的山体起伏经过平滑处理，点选时仍读取未经此平滑的网格，约数显示到十米。格网分辨率约数公里，无法反映单座山峰的精确高度。
- [数据署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) · Mapzen. Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.

### 代表城市

[城市标注](src/domain/cities.ts) 从当前年份有效且坐标在所选区域内的地点中，优先选取都城、各时期的代表城市和原始数据中等级较高的地点，兼顾地理分布及标签空间。星号为本图标记的都城。桌面最多显示 8 处，窄屏最多 6 处，较矮的横屏最多 4 处。早期地名可能为遗址。1949 年除北京外的代表城市复用民国时期同名城市的坐标，去掉原有身份与说明。缺少记录的区域保留空缺。

## 跨朝代疆域对比

在导航栏选择“对比”，或直接访问 [西汉与唐的分屏示例](http://127.0.0.1:8108/?compare=1)。两侧各选一个政权和年份，使用同一投影、视口和缩放。点标题更换时期与政权，滑杆在本时期内逐年移动，当前政权在新年份缺席时选取该阶段的首个政权。拖动分屏线或用左右方向键移动，Home 和 End 可查看完整单侧。按 Esc 退出并恢复原地图视角。

- [对比视图](src/features/Comparison.tsx) 采用固定的左右配色，蓝色指左侧，红色指右侧。叠加时金色表示两幅图形的交集。分屏时采用各自时期的示意海岸线，叠加时以所选较晚年份为底图。都护府等单列区域可另选，不自动合入政权主体。
- 图示面积按 6371 千米半径的球面估算。在各自纬度范围内分为 640 条等纬差窄带，取每条带中线与边界的交点，按奇偶规则确定内部区间。将区间的经度宽度乘以带上下缘的纬度正弦差和半径平方后求和。共有面积仅累加两个区间集合的重叠部分。估数受原图边界简化、阶段选取及采样精度影响。
- 都城按当年资料和所选轮廓筛选。人口取已有史料中最近的记录，日期随数值展示，点击对比表的说明按钮可查看原数、口径和出处。
- [起讫年代](src/data/chronology.ts) 分别取自[《中国年表》](https://atlas.dezhonger.com/china/)、[《中国历代纪年表》](https://dict.revised.moe.edu.tw/appendix.jsp?ID=21&la=0&powerMode=0)及[《中国历史年代简表》](https://id.china-embassy.gov.cn/zggk/zgjk/200404/t20040421_2343199.htm)。各政权的来源可在表格说明中查看。年表包含中断期，纪年口径可能与地图阶段不同。例如唐的年代范围包含武周时期，清采用入关起算的年表。未收录的政权不从地图反推年代。
- 通过本地服务打开时，地址栏记录两侧年份、政权、视图模式和分屏位置，复制网址可在同一部署中恢复对比。

## 山河洞察

热力图和历史地层均由上述分期、轮廓、都城与政权标识推算。统计值描述本图收录的资料。没有逐年疆界观测，分期较稀疏的年代可能低估更替，较细的地方势力划分也可能增加更替。前 403 年以前为推测范围，1949 年地图沿用上一期轮廓。

- 所选区间包括起止年。各期沿用至下一期前一年，公元前 1 年后直接进入公元 1 年。重叠处按主图点选顺序取最上方的政权，含单列的地方势力和都护府。未知年份中断连续时间，跨空白不计算更替。
- 格网分辨率为经纬各 0.1°。更迭统计相邻有效分期内政权标识的变化，稳定性统计同一政权连续覆盖的最长年数。边境年数统计沿经纬线四个方向 5 格内遇到不同已知政权的年数，遇到未知范围即停止。以上指标不能直接推断战事、治安或民生状况。
- 建都年数使用逐年都城标记，经纬度四舍五入至 0.1° 后同址同年只计一次，反映标记年数。每个城市样本以一个固定坐标代表，不等同于整个现代行政区。城市的更迭次数和最长连续年数直接查该坐标的原始轮廓，边界与最大政权覆盖年数取所在格网。
- 最大政权统计每期面积最大政权覆盖该格的累计年数。重心迁移按分期连线，颜色从早到晚。面积使用纬度余弦加权的有效格网估算，面积占比的分母为该期所有有效格网的加权面积，与双图对比中的矢量积分算法不同。重心是经纬度加权均值，可能落在疆域外。
- 历史地层按原始轮廓查点，靠近边界时可能与热力图的格网中心有差异。“政权演变”用每段连续归属首年的轮廓，层厚与连续归属年数成正比。“时代切片”在所选时段内，取每个时代最接近代表年且该地点有记录的一年。没有记录的时代会跳过。层间另留间隔以方便点选，不能用间隔推算年数。

地层视图使用 Three.js 的透视相机和矩阵计算，详见 [MIT 许可](assets/THREE-LICENSE.txt)。

## 世系

[人物与在位表](src/insights/lineageData.ts) 独立于疆域分期。[补充世系](src/insights/lineageHouses.ts)及[跨朝人物](src/insights/lineageLinks.ts)选录春秋秦晋、战国秦、秦汉与新、三国两晋及前赵、南北朝、西梁、隋唐武周、五代南唐、宋辽西夏金、蒙古及元明清。春秋秦与战国秦之间留有空白。未列全部后妃、宗室、割据和短期称帝者。称号采用常用名，可能是庙号、谥号、年号、封爵或追尊称号。

- [夏商周王序](src/insights/earlyLineage.ts)按《史记》[夏本纪](https://zh.wikisource.org/wiki/史記/卷002)、[殷本纪](https://zh.wikisource.org/wiki/史記/卷003)、[周本纪](https://zh.wikisource.org/wiki/史記/卷004)所录世次选排。夏为传说世系。商代武乙之子采用文丁一名，以区别成汤太子太丁，参见[《古今图书集成·皇极典》](https://www.shidianguji.com/book/GJTS09/chapter/1lpizyybaesz8)。王序采用传世文献的一种记载，未给早期各王补造在位年份。
- 总览自夏至清，时代起点沿用项目分期，元从建号起。年代导航按时代和图谱密度分配宽度。标有在位段者按首次即位先后定位，复位共用同一个星点。放大后的年份标记来自人物首次即位年。未录在位段的亲属按亲缘就近排布，位置不能用于推算生卒年。
- 正视时按星带起伏读国势。分叉和汇合示意政权分合。转动星系可以看到并立政权沿纵深分开，人物前后的微小错位用于区分星点。倾斜视角中的屏幕高低同时受相机角度影响，比较国势请先回到正视。远近与国力、血缘亲疏均无关。星带的走向不能用来判断血缘、正统或政权承继。中景的星云明暗和宽度受相邻国势节点影响，标出部分君主与代表事件。放大到人物近景后，君主星点的高度只在本支内表示相对国势，见下文“国势起伏”。星点半径按各段终年与始年之差的合计值开平方后缩放，跨公元纪年跳过零年。同年即退位者保留最小星点，缺少纪年的早期君主统一大小。
- 单环标注选录的开国君主，按建号或分立政权的首位君主识别，参考[历代开国君主表](https://www.hdhbj.cn/435.html)、[中国历代帝王年表](https://www.thepaper.cn/newsdetail_forward_4375910)与[故宫博物院·皇太极](https://www.dpm.org.cn/court/lineage/226251.html)。后金与清、北宋与南宋分列。双环表示多段在位，暗红星芒只表示[关系表](src/insights/imperial.ts)明确标注的夺位。高亮展示直接亲属及三步内选取的跨政权关系，最多经过一次婚配。线索以已收录的关系为限。
- 人物缩略图把同一人的多种关系合并在一个节点上。实线表示亲子，虚线和点线按图例区分婚配、同辈、收养和帝位更替。婚配包含后妃关系。金色虚线上的箭头由前任指向后任，涵盖传位和夺位，不能据此推断主动传位或血缘。图例中关闭的关系会从主图、路径高亮和缩略图中隐藏。即使全部显示，未连线也只表示未记录直接关系。
- 曹芳按曹叡养子处理，宋英宗、宋孝宗同时标出父系与入继。朱标等未在位者只作亲缘连接。武则天的亲属身份与武周在位段分别表示。宋跨南北两段，元从建号至元廷北迁，明止于北京明廷，清从后金汗位开始。
- 独孤信的长女、四女、七女分别联系北周、唐、隋，见[《周书·独孤信传》](https://zh.wikisource.org/wiki/周書/卷16)。杨丽华与北周宣帝见[《周书·皇后传》](https://zh.wikisource.org/wiki/周書/卷09)。杨广的母系见[《隋书·炀帝纪》](https://zh.wikisource.org/wiki/隋書/卷03)，李恪的母系见[《旧唐书·太宗诸子》](https://www.gushiji.org/guwen/7522)。
- 刘启至刘秀的支系见[《后汉书·光武帝纪》](https://zh.wikisource.org/wiki/後漢書_(四庫全書本)/卷001上)，曹节与刘协见[《后汉书·皇后纪》](https://www.chinese-classics.org/read/history/hou-han-shu/hou-han-shu-010)，司马睿的父系见[《晋书·元帝纪》](https://zh.wikisource.org/wiki/晉書/卷006)。
- 秦汉至隋参考[《史记·秦始皇本纪》](https://cn.jic.io/topic/shiji/006)、[两汉世系](https://zh.wikipedia.org/wiki/汉朝皇帝世系图)、[汉帝在位表](https://en.wikipedia.org/wiki/List_of_emperors_of_the_Han_dynasty)、[三国世系表](https://www.cne3online.com/culture/view/11071872/11092057805179.shtml)、[两晋世系](https://zh.wikipedia.org/wiki/晋朝皇帝世系图)与[隋至清年号对照表](https://rzzx.gov.cn/pdf/jrl/6.pdf)。
- 唐宋元参考[唐代在位表](https://en.wikipedia.org/wiki/List_of_emperors_of_the_Tang_dynasty)、[唐代世系](https://zh.wikipedia.org/wiki/唐朝皇帝世系图)、[宋代世系](https://zh.wikipedia.org/wiki/宋朝皇帝世系图)及[《中国通史要略》第二册元朝皇室世系图](https://upload.wikimedia.org/wikipedia/commons/2/2e/SSID-11353175_%E4%B8%AD%E5%9C%8B%E9%80%9A%E5%8F%B2%E8%A6%81%E7%95%A5_%E7%AC%AC2%E5%86%8A.pdf#page=123)。
- 明清参考故宫博物院[宫廷世系](https://www.dpm.org.cn/court/lineages.html)、[明代皇族艺术家谱系图](https://www.dpm.org.cn/Uploads/File/2020/05/08/u5eb504d43e9fa.pdf#page=4)、[建文皇帝](https://www.dpm.org.cn/court/lineage/226245.html)、[宣统皇帝](https://www.dpm.org.cn/court/lineage/226255.html)及[北京市文物局醇亲王园寝考察记](https://wwj.beijing.gov.cn/bjww/wwjzzcslm/1737418/1738090/wwgs/682226/index.html)。

### 新增支系的查证线索

公元前在位始年有即位年、次年纪元之别，古代岁末也可能落在下一公历年。以整年定位，交接、摄政和短期即位取简表，参照[历代帝王年表](https://dict.revised.moe.edu.tw/appendix.jsp?ID=2&page=2&ver=0)、[在位日期汇表](https://zh.wikipedia.org/wiki/中国皇帝在位时间列表)和[五代十国君主表](https://zh.wikipedia.org/wiki/五代十国君主列表)。人物的朝代标签用于长卷归类。政权并立时可点地图选定其中一支。五代时的契丹与后来的辽共用一支世系。南唐在宋建立后仍然存续，相关故事归入五代十国。

- 秦晋婚姻见[《列女传·秦穆公姬》](https://ctext.org/lie-nv-zhuan/qin-mu-gong-ji/zhs)与[《史记·秦本纪》](https://zh.wikisource.org/wiki/史記/卷005)。秦始皇上溯子楚、孝文王和昭襄王据[《史记三家注》卷六](https://zh.wikisource.org/wiki/史記三家註/卷006)。王莽之女为平帝后见[《汉书·外戚传下》](https://zh.wikisource.org/wiki/漢書/卷097下)。
- 孙权之妹与刘备、张飞女与刘禅，见[《三国志·先主传》](https://zh.wikisource.org/wiki/三國志/卷32)、[《二主妃子传》](https://zh.wikisource.org/wiki/三國志/卷34)和[卷九裴注引《魏略》](https://zh.wikisource.org/wiki/三國志/卷09)。不据小说给孙夫人取名，也不据夏侯氏所生之女曾为后，断定她是张飞哪位女儿的母亲。
- 王朗、王肃、王元姬与司马炎，以及羊献容与司马衷、刘曜，见[《晋书·后妃传上》](https://zh.wikisource.org/wiki/晉書/卷031)和[《刘曜载记》](https://zh.wikisource.org/wiki/晉書/卷103)。司马茂英嫁刘义符见[《宋书》卷四十一](https://zh.wikisource.org/wiki/宋書/卷41)。
- 南齐两支见[《南齐书》卷四十五](https://zh.wikisource.org/wiki/南齊書/卷45)及[卷五十](https://zh.wikisource.org/wiki/南齊書/卷50)。萧统至西梁、隋炀帝萧皇后，见[《周书》卷四十八](https://zh.wikisource.org/wiki/周書/卷48)与[《隋书》卷三十六](https://zh.wikisource.org/wiki/隋書/卷36)，后者亦载陈宣帝之女宣华夫人。陈氏支系参见[《陈书》卷二十八](https://zh.wikisource.org/wiki/陳書/卷28)、[卷五](https://zh.wikisource.org/wiki/陳書/卷5)及[《南史》卷十](https://zh.wikisource.org/wiki/南史/卷10)。
- 东魏、西魏的北魏支系见[《北史》卷五](https://zh.wikisource.org/wiki/北史/卷005)和[卷十九](https://zh.wikisource.org/wiki/北史/卷019)。东西魏后妃参见[《资治通鉴》卷一六四](https://zh.wikisource.org/wiki/資治通鑑/卷164)及[《太平御览》卷一四〇引《后魏书》](https://zh.wikisource.org/wiki/太平御覽/0140)。襄阳长公主、窦毅和太穆皇后见[《周书》卷三十](https://zh.wikisource.org/wiki/周書/卷30)、[《旧唐书》卷五十一](https://zh.wikisource.org/wiki/舊唐書/卷51)。
- 李嗣源、永宁公主、石敬瑭与石重贵分别见[《新五代史》卷六](https://zh.wikisource.org/wiki/新五代史/卷06)、[卷八](https://zh.wikisource.org/wiki/新五代史/卷08)、[卷九](https://zh.wikisource.org/wiki/新五代史/卷09)。柴荣的生父与养父见[同书卷二十](https://zh.wikisource.org/wiki/新五代史/卷20)。符彦卿两女与周宋皇室见[《宋史》卷二五一](https://zh.wikisource.org/wiki/宋史/卷251)。南唐二后据[《陆氏南唐书》卷十六](https://zh.wikisource.org/wiki/陸氏南唐書/卷16)、[《十国春秋》卷十八](https://zh.wikisource.org/wiki/十國春秋/卷018)。
- 辽朝君主见[故宫博物院《辽史本纪》](https://www.dpm.org.cn/ancient/nation/159624.html)，萧绰见[《辽史》卷七十一](https://zh.wikisource.org/wiki/遼史/卷71)。兴平公主和成安公主的婚配见[《辽史》卷一一五](https://zh.wikisource.org/wiki/遼史/卷115)、[《西夏书事》卷三十二](https://zh.wikisource.org/wiki/西夏書事/32)。两人不连推测的生父。
- 卫绍王和岐国公主见[《金史》卷十三](https://zh.wikisource.org/wiki/金史/卷13)、[《元史》卷一](https://zh.wikisource.org/wiki/元史/卷001)。拖雷、蒙哥、忽必烈见[《元史》卷一一五](https://zh.wikisource.org/wiki/元史/卷115)、[卷三](https://zh.wikisource.org/wiki/元史/卷003)、[卷四](https://zh.wikisource.org/wiki/元史/卷004)。忽必烈仍从建号大元开始显示在位段。
- 徐达至明仁宗见[《明史》卷一一三](https://zh.wikisource.org/wiki/明史/卷113)与[卷八](https://zh.wikisource.org/wiki/明史/卷8)。孝庄、吴克善、顺治及其废后见[《清史稿》卷二](https://zh.wikisource.org/wiki/清史稿/卷2)及[卷二一四](https://zh.wikisource.org/wiki/清史稿/卷214)。

### 国势起伏

[全景星带](src/insights/galaxy.ts)选取各时期的代表事件和政权分合点，按瓦解、受挫、并立、区域整合、广域整合、广域繁盛安排相对高度。分类是项目对政权控制范围、稳定程度及兴衰的定性概括。北魏统一北方与孝文帝改革归入区域整合，贞观与开元归入广域繁盛，参见中国国家博物馆的[三国两晋南北朝](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail5.html)和[隋唐五代](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail6.html)。分类由项目编者提出。夏代只展示世次，居中绘制。曲线经过平滑处理，星点有小幅散布，纵向距离不能换算成国力差值或世界排名。

人物近景的[国势节点表](src/insights/fortunes.ts)按王朝选取代表事件。史料用于核对事件，五档高低由项目编者定性归纳，未采用人口、兵额或疆域加权评分。判断优先考虑朝廷能否控制核心区域、维持统治，其次参考内外战事、疆域变化及治理恢复。各朝独立分级，近景同档同高，只在本朝内比较。

| 档位 | 判断依据 |
| --- | --- |
| 高峰 | 本朝统一、扩张、治世或权力巩固的代表时期 |
| 强盛 | 朝廷有效整合资源，治理恢复或在主要战事中占优 |
| 中位 | 立足、重建或得失并存，局势尚能维持 |
| 衰弱 | 重大失利、内乱或朝廷对地方和军政的控制明显减弱 |
| 危局 | 失都、君主被俘、政权濒危或覆亡等重大危机 |

一人只占一个横坐标，依首次即位或早期世次排列。选取的事件可能发生于任内较晚阶段。唐玄宗取开元时期，明英宗取土木之变。一个点不能概括整个在位期，也不评价个人功过。两节点间按君主次序线性过渡，标注“过渡示意”，不作独立分级。早期王序依传世叙述，夏代、仅一人入表的政权及其他亲属均不分级。显示时同年同高的星点会左右错开。

以下为分期参考，可配合上方的世系史料和地图阶段阅读。

- 商周秦晋见《史记》[殷本纪](https://zh.wikisource.org/wiki/史記/卷003)、[周本纪](https://zh.wikisource.org/wiki/史記/卷004)、[秦本纪](https://zh.wikisource.org/wiki/史記/卷005)、[晋世家](https://zh.wikisource.org/wiki/史記/卷039)与中国国家博物馆[春秋战国](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail3.html)。
- 秦汉、三国两晋南北朝参考中国国家博物馆[秦汉](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail4.html)、[三国两晋南北朝](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail5.html)，以及《资治通鉴》[卷八十八](https://zh.wikisource.org/wiki/資治通鑑/卷088)、[卷一〇五](https://zh.wikisource.org/wiki/資治通鑑/卷105)、[卷一六四](https://zh.wikisource.org/wiki/資治通鑑/卷164)、[卷一七五](https://zh.wikisource.org/wiki/資治通鑑/卷175)。
- 隋唐、五代参考中国国家博物馆[隋唐五代](https://www.chnmuseum.cn/portals/0/web/zt/gudai/detail6.html)、大都会艺术博物馆[500—1000 年中国年表](https://www.metmuseum.org/toah/ht/06/eac.html)，以及《资治通鉴》[卷一九二](https://zh.wikisource.org/wiki/資治通鑑/卷192)、[卷二一七](https://zh.wikisource.org/wiki/資治通鑑/卷217)、[卷二四〇](https://zh.wikisource.org/wiki/資治通鑑/卷240)、[卷二九四](https://zh.wikisource.org/wiki/資治通鑑/卷294)。
- 宋、辽、西夏、金与蒙古、元参考[1000—1400 年中国年表](https://www.metmuseum.org/toah/ht/07/eac.html)、[宋史](https://zh.wikisource.org/wiki/宋史/卷023)、[辽史](https://zh.wikisource.org/wiki/遼史/卷30)、[西夏陵与西夏历史](https://www.neac.gov.cn/seac/c103391/202301/1159980.shtml)、[金史](https://zh.wikisource.org/wiki/金史/卷8)和[元史](https://zh.wikisource.org/wiki/元史/卷008)。
- 明清参考[明史](https://zh.wikisource.org/wiki/明史/卷10)、[清史稿](https://zh.wikisource.org/wiki/清史稿/卷25)、大都会艺术博物馆[明清之际](https://www.metmuseum.org/toah/ht/09/eac.html)与[十九世纪中国](https://www.metmuseum.org/toah/ht/10/eac.html)。

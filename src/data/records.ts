// These are dated observations about a polity, independent of the map geometry.
// Keep the two series separate: even the same source may use different dates.
export const records = (() => {
  const book = (title: string, page: string) => ({ title, url: 'https://zh.wikisource.org/wiki/' + page })
  const tong = book('《通典》卷七', '通典/卷007')
  const wen = book('《文献通考》卷十', '文獻通考/卷十')
  const jin = book('《晋书·武帝纪》', '晉書_(維基文庫點校本)/卷003')
  const song = book('《宋史·地理志》', '宋史/卷085')
  const songArmy = book('《宋史·兵志一》', '宋史/卷187')
  const ming = book('《明史·户口》', '明史/卷77')
  const qing = book('《清史稿·户口》', '清史稿/卷120/戶口')
  const food = (volume: string) =>
    book('《古今图书集成·食货典》', '欽定古今圖書集成/經濟彙編/食貨典/第' + volume + '卷')
  const pop = (
    year: number,
    value: number,
    households: number | null,
    source: ReturnType<typeof book>,
    note = '',
    label = '登记人口',
  ) => ({
    year,
    value,
    households,
    source,
    note,
    label,
  })
  const army = (
    year: number,
    value: number,
    label: string,
    source: ReturnType<typeof book>,
    note: string,
    date?: string | null,
    qualifier = '',
  ) => ({
    year,
    value,
    label,
    source,
    note,
    date,
    qualifier,
  })
  return {
    秦朝: {
      military: [
        army(
          -215,
          300000,
          '北征兵力',
          book('《资治通鉴》卷七', '資治通鑑_(維基文庫點校本)/卷007'),
          '蒙恬北征的出兵数，仅计这次出征。',
        ),
      ],
    },
    西汉: {
      population: [pop(2, 59594978, 12233062, book('《汉书·地理志》', '漢書/卷028'), '元始二年户籍数。')],
      military: [
        army(
          -119,
          100000,
          '漠北出征骑兵',
          book('《史记正义》卷一一一', '史記正義_(四庫全書本)/卷111'),
          '卫青、霍去病各率五万骑，只计本次出征的骑兵。',
        ),
      ],
    },
    东汉: {
      population: [
        pop(57, 21007820, 4270634, tong, '光武帝中元二年。'),
        pop(157, 56486856, 10677960, tong, '桓帝永寿三年。'),
      ],
      military: [
        army(
          184,
          40000,
          '颍川出征兵力',
          book('《后汉书》卷七十一', '後漢書_(維基文庫點校本)/卷71'),
          '仅计皇甫嵩、朱儁征讨颍川黄巾时所率两军。',
          null,
          '余',
        ),
      ],
    },
    曹魏: {
      population: [
        pop(
          263,
          4432881,
          663423,
          tong,
          '《通典》从魏蜀合计数中扣除蜀汉户口，得出魏地户口。',
          '户籍人口（推算）',
        ),
      ],
      military: [
        army(
          257,
          500000,
          '兵力估计',
          book('《晋书·文帝纪》', '晉書_(維基文庫點校本)/卷002'),
          '司马昭议讨诸葛诞时对诸军的估计，未见同年完整兵籍。',
          null,
          '约',
        ),
      ],
    },
    蜀汉: {
      population: [pop(263, 940000, 280000, wen, '蜀汉降魏时所报男女口数。')],
      military: [army(263, 102000, '带甲将士', wen, '蜀汉降魏时所报将士人数，另列官吏四万人。')],
    },
    孙吴: {
      population: [pop(280, 2300000, 523000, jin, '吴降晋时所报男女口数。')],
      military: [army(280, 230000, '在籍兵力', jin, '吴降晋时图籍所列兵数，官吏另计。')],
    },
    西晋: {
      population: [
        pop(280, 16163863, 2459840, book('《晋书·地理志》', '晉書/卷014'), '太康元年平吴后的户口合计。'),
      ],
      military: [army(279, 200000, '伐吴兵力', jin, '咸宁五年各路伐吴兵力合计，仅计这次出征。', null, '余')],
    },
    东晋: {
      military: [
        army(
          383,
          80000,
          '淝水参战兵力',
          book('《玉海》卷一九〇', '玉海_(四庫全書本)/卷190'),
          '谢石、谢玄等率领的迎战兵力，仅计此次战役。',
        ),
      ],
    },
    刘宋: { population: [pop(464, 4685501, 906870, food('010'), '大明八年户口数。')] },
    北齐: { population: [pop(577, 20006880, 3032528, tong, '北周平齐所得户口。')] },
    北周: { population: [{ ...pop(579, 9009604, 3590000, tong, '大象年间所记户口。'), date: '579–580年' }] },
    陈: { population: [pop(589, 2000000, 500000, tong, '隋平陈所得户口。')] },
    隋: {
      population: [pop(609, 46019956, 8907536, wen, '大业五年户口数。')],
      military: [
        army(
          612,
          1133800,
          '出征兵力',
          book('《隋书·炀帝纪》', '隋書/卷04'),
          '仅计此次征高句丽的出征军，未计运粮人员。',
        ),
      ],
    },
    唐: {
      population: [
        pop(742, 45311272, 8348395, book('《通典》北宋刊本', '通典_(北宋刊本)/卷007'), '天宝元年户口数。'),
        pop(
          755,
          52919309,
          8914709,
          book('《通鉴地理通释》', '通鑑地理通釋_(四庫全書本)/全覽'),
          '天宝十四年户口数。',
        ),
      ],
      military: [
        army(
          742,
          490000,
          '边镇兵力',
          book('《资治通鉴》卷二一五', '資治通鑑_(維基文庫點校本)/卷215'),
          '天宝元年各边镇驻军合计，仅含镇兵。',
        ),
        army(
          807,
          830000,
          '官给军士',
          book('《元和国计簿》辑录', 'Page:Gujin_Tushu_Jicheng,_Volume_695_(1700-1725).djvu/63'),
          '李吉甫所记由官府供养的军士。',
          null,
          '余',
        ),
      ],
    },
    北宋: {
      population: [
        pop(1077, 30807211, 14245270, song, '熙宁十年所载口数，可能漏计妇孺。'),
        pop(1102, 45324154, 20264307, song, '崇宁元年所载口数，可能漏计妇孺。'),
      ],
      military: (
        [
          [968, 976, 378000, '开宝'],
          [995, 997, 666000, '至道'],
          [1017, 1021, 912000, '天禧'],
          [1041, 1048, 1259000, '庆历'],
        ] satisfies [number, number, number, string][]
      ).map(([year, end, value, reign]) =>
        army(year, value, '在籍兵力', songArmy, reign + '年间兵籍总数，含禁军。', year + '–' + end + '年'),
      ),
    },
    南宋: {
      population: [pop(1223, 28320085, 12670801, food('013'), '嘉定十六年诸路主客户口，可能漏计妇孺。')],
      military: (
        [
          [1142, 214500, '余'],
          [1153, 254540],
          [1160, 318138],
          [1167, 323301],
        ] satisfies [number, number, string?][]
      ).map(([year, value, qualifier]) =>
        army(
          year,
          value,
          '兵籍人数',
          book('《宋史·兵志》', '宋史/卷193'),
          '取本卷所引南渡以来兵籍数，实际在营人数可能有别。',
          null,
          qualifier,
        ),
      ),
    },
    金: {
      population: [
        pop(
          1187,
          44705086,
          6789449,
          book('《金史·食货志》', '金史_(維基文庫點校本)/卷46'),
          '大定二十七年户口数。',
        ),
      ],
    },
    元: {
      population: [
        pop(
          1290,
          58834711,
          13196206,
          book('《续文献通考》辑录', 'Page:Gujin_Tushu_Jicheng,_Volume_678_(1700-1725).djvu/35'),
          '至元二十七年户口数，未计山泽溪洞之民。',
        ),
      ],
    },
    明: {
      population: [
        pop(1393, 60545812, 10652870, ming, '洪武二十六年户口数。'),
        pop(1578, 60692856, 10621436, ming, '万历六年户口数。'),
      ],
      military: [
        army(
          1392,
          1198434,
          '在籍军士',
          book('《吴晗论明史》', '吳晗論明史'),
          '洪武二十五年京军与外军军士两项相加。',
        ),
      ],
    },
    清: {
      population: [
        pop(1764, 205591017, null, qing, '乾隆二十九年所报民数。'),
        pop(1849, 412986649, null, qing, '道光二十九年所报民数。'),
        pop(1875, 322655781, null, qing, '光绪元年所报民数。'),
      ],
      military: [
        [1764, 637323],
        [1785, 599814],
        [1812, 661671],
      ].map(([year, value]) =>
        army(
          year,
          value,
          '绿营兵额',
          book('《清史稿·兵志》', '清史稿/卷131'),
          '仅计各省绿营核定兵额，不含八旗，实际人数可能有别。',
        ),
      ),
    },
    中华民国: {
      population: [
        {
          ...pop(
            1935,
            458000000,
            null,
            { title: '《中国人口之分布》', url: 'https://www.geog.com.cn/CN/10.11821/xb193502002' },
            '胡焕庸论文中东南、西北两区估数之和，年份取发表年。',
            '估计人口',
          ),
          qualifier: '约',
        },
      ],
      military: [
        army(
          1946,
          4300000,
          '国民党军总兵力',
          {
            title: '《百年大党面对面》',
            url: 'https://www.ndrc.gov.cn/fggz/fgjh/djzc/202206/t20220630_1329717.html',
          },
          '1946 年 6 月国民党军总兵力估数，含正规军。',
          '1946年6月',
          '约',
        ),
      ],
    },
    中华人民共和国: {
      population: [
        pop(
          1949,
          541670000,
          null,
          { title: '国家统计局年鉴', url: 'https://www.stats.gov.cn/sj/ndsj/2011/html/D0301C.HTM' },
          '《中国统计年鉴 2011》表 3-1，取年末数。',
          '年末人口',
        ),
      ],
      military: [
        army(
          1949,
          5500000,
          '解放军总员额',
          { title: '《解放军报》', url: 'https://www.81.cn/2019zt/2019-09/12/content_9619109_2.htm' },
          '建国初期的概数，未精确到成立当日。',
          '建国初期',
          '约',
        ),
      ],
    },
  }
})()

// Test-only checks for recorded accessions and cross-house relationships.
import { type Person, type Edge, get, edges, political, other } from './imperial'
import { families, type Reign } from './lineageData'
import { yearIndex } from '../domain/calendar'
const discoveries = [
  ['嬴罃', '重耳', '秦康公送别的晋文公，原来是舅父', '秦康公之母穆姬与晋文公重耳同为晋献公的子女。'],
  ['嬴政', '嬴稷', '秦始皇与秦昭襄王相隔几代？', '从子楚、嬴柱往上追，秦昭襄王是秦始皇的曾祖父。'],
  ['刘衎', '王莽', '新朝皇帝，曾是汉平帝的岳父', '汉平帝在位时，王莽的女儿已被立为皇后。'],
  [
    '刘备',
    '孙权',
    '赤壁之战后，孙刘两家如何结亲？',
    '孙权的妹妹嫁给刘备。史书没有留下她的本名，图中称孙夫人。',
  ],
  [
    '刘禅',
    '张飞',
    '刘禅的岳父是哪位蜀汉名将？',
    '张飞长女嫁给刘禅，后来被立为敬哀皇后。她去世后，妹妹又成为皇后。',
  ],
  ['司马炎', '王朗', '曹魏司徒为何出现在晋武帝的家谱上？', '王朗的儿子是王肃，孙女王元姬生下了司马炎。'],
  [
    '司马衷',
    '刘曜',
    '谁先后成为西晋和前赵的皇后？',
    '羊献容先为晋惠帝皇后。洛阳陷落后被俘，后来又被刘曜立为皇后。',
  ],
  [
    '刘义符',
    '司马德文',
    '晋恭帝的女儿成为刘宋皇后',
    '晋恭帝之女司马茂英嫁给刘裕的儿子刘义符，改朝换代后成为宋少帝皇后。',
  ],
  [
    '元善见',
    '元宝炬',
    '分据东西的两位魏帝，共祖是谁？',
    '两支都出自魏孝文帝。元宝炬是他的孙子，元善见是他的曾孙。',
  ],
  [
    '高洋',
    '元善见',
    '北齐开国皇帝与东魏末帝如何结亲？',
    '高欢的儿子高洋建立北齐，女儿则是东魏孝静帝的皇后。',
  ],
  [
    '元钦',
    '宇文觉',
    '西魏与北周之间的一桩婚姻',
    '西魏废帝的皇后是宇文泰之女，北周孝闵帝宇文觉是宇文泰之子。',
  ],
  [
    '陈叔宝',
    '杨坚',
    '从陈后主到隋文帝，谁连接了两家？',
    '陈后主的父亲陈宣帝有个女儿，南陈灭亡后进入隋宫，后来被封为宣华夫人。',
  ],
  ['萧衍', '萧皇后', '从隋炀帝皇后追到梁武帝', '萧皇后之父萧岿是萧詧之子，萧詧的父亲正是昭明太子萧统。'],
  ['李世民', '宇文泰', '唐太宗的外曾祖父竟是宇文泰', '沿母亲窦氏往上，外祖母襄阳长公主是宇文泰的女儿。'],
  ['石敬瑭', '李嗣源', '后晋开国皇帝是后唐明宗的女婿', '李嗣源把女儿永宁公主嫁给石敬瑭。'],
  ['石重贵', '石敬瑭', '后晋的叔侄为何在图上是父子？', '石重贵是石敬儒的儿子，后被叔父石敬瑭收养。'],
  [
    '李煜',
    '周宗',
    '南唐后主的两位皇后出自一家',
    '周娥皇和小周后是姐妹，父亲都是周宗。两人先后成为李煜的国后。',
  ],
  ['柴荣', '郭威', '后周皇位如何从郭家传给柴家？', '柴荣是郭威妻子柴氏的侄子，郭威收他为养子。'],
  [
    '柴荣',
    '赵炅',
    '后周世宗和宋太宗有同一位岳父',
    '符彦卿的女儿分别嫁给柴荣与赵光义。赵光义即位后改名赵炅。',
  ],
  [
    '耶律隆绪',
    '萧思温',
    '辽圣宗的外祖父是谁？',
    '萧思温之女萧绰与辽景宗生下耶律隆绪。萧绰也是人们熟悉的萧太后。',
  ],
  ['李元昊', '兴平公主', '西夏开国皇帝也是辽朝驸马', '李元昊称帝前曾娶辽朝兴平公主。史料没有明确她的生父。'],
  ['李乾顺', '耶律南仙', '西夏与辽的另一桩联姻', '辽宗女耶律南仙被封为成安公主，嫁给西夏崇宗李乾顺。'],
  [
    '铁木真',
    '完颜永济',
    '金国哪位皇帝的女儿嫁给了成吉思汗？',
    '金宣宗在位时送往蒙古的岐国公主，是前任卫绍王完颜永济的女儿。',
  ],
  ['忽必烈', '铁木真', '从元世祖到成吉思汗，中间隔着谁？', '铁木真的儿子拖雷，是蒙哥和忽必烈的父亲。'],
  ['朱高炽', '徐达', '明仁宗的外祖父是开国大将', '徐达长女嫁给朱棣，生下后来即位的朱高炽。'],
  [
    '福临',
    '顺治废后',
    '顺治与第一任皇后有哪些关系？',
    '顺治的母亲孝庄是吴克善的姐妹。吴克善之女既是顺治的表亲，也曾是他的皇后。',
  ],
] as const

export const rulers = families
  .flatMap((f) => f.terms.map((term) => ({ p: get(term.person.name), term })))
  .sort((a, b) => a.term.start - b.term.start)
export function reignAt(year: number, preferred?: string) {
  const matches = rulers.filter(({ term: t }) => t.start <= year && t.end >= year)
  const current = matches.findLast(
    ({ p }) =>
      p.crest === preferred ||
      p.house === preferred ||
      (preferred === '契丹' && p.house === '辽') ||
      (preferred === '后金' && p.house === '清'),
  )
  const primary = matches.findLast(
    ({ p }) =>
      !['蜀汉', '孙吴', '前赵', '西梁', '南唐', '辽', '金', '西夏', '蒙古'].includes(p.house) &&
      !(p.house === '清' && year < 1644) &&
      !(p.house === '元' && year < 1279),
  )
  if (matches.length) return { current: current ?? primary ?? matches.at(-1)!, gap: !!preferred && !current }
  const distance = (t: Reign) =>
    Math.min(Math.abs(yearIndex(t.start) - yearIndex(year)), Math.abs(yearIndex(t.end) - yearIndex(year)))
  return { current: rulers.reduce((a, b) => (distance(b.term) < distance(a.term) ? b : a)), gap: true }
}
export type Route = { nodes: Person[]; links: Edge[] }
// Do not traverse parent -> child -> parent as a blood tie. Partners without
// a recorded union must never become related merely by having a child.
export function route(a: Person, b: Person, mode: 'blood' | 'marriage' | 'adopt'): Route | undefined {
  const queue: Route[] = [{ nodes: [a], links: [] }]
  const seen = new Set<string>()
  for (const path of queue) {
    const here = path.nodes.at(-1)!
    const used = path.links.some((e) => e.kind === mode)
    if (here === b && (mode === 'blood' || used)) return path
    const last = path.links.at(-1)
    // Once a common ancestor or a documented sibling link has been
    // traversed, only descend until a marriage starts a new family.
    const down = last?.kind === 'sibling' || (last?.to === here && last.kind !== 'marriage')
    const key = here.name + '-' + used + '-' + down
    if (seen.has(key)) continue
    seen.add(key)
    for (const e of edges) {
      if (political(e) || (e.kind !== 'birth' && e.kind !== 'sibling' && e.kind !== mode)) continue
      if (e.from !== here && e.to !== here) continue
      const next = other(e, here)
      if (
        path.nodes.includes(next) ||
        (down && (next === e.from || e.kind === 'sibling') && e.kind !== 'marriage')
      )
        continue
      queue.push({ nodes: [...path.nodes, next], links: [...path.links, e] })
    }
  }
}
export function paths(a: Person, b: Person) {
  if (a === b) return []
  return (['blood', 'marriage', 'adopt'] as const).flatMap((mode) => {
    const path = route(a, b, mode)
    return path ? [{ ...path, label: mode === 'blood' ? '血缘' : mode === 'marriage' ? '姻亲' : '收养' }] : []
  })
}
export const stories = [
  ...discoveries,
  [
    '杨广',
    '李渊',
    '隋炀帝与唐高祖是姨表兄弟',
    '两人的母亲都是独孤信的女儿。一个成了隋朝的第二位皇帝，一个开创了唐朝。',
  ],
  [
    '李世民',
    '杨广',
    '李世民与杨广，有几条亲缘线？',
    '杨广是李世民父亲的表兄弟。杨广的女儿杨妃又与李世民生下了李恪。',
  ],
  [
    '李恪',
    '杨广',
    '唐太宗的儿子，隋炀帝的外孙',
    '李恪是李世民与杨妃之子。沿着母亲这一支，能一路追到隋朝皇室。',
  ],
  ['宇文毓', '杨坚', '北周明帝和隋文帝是连襟', '独孤信的长女嫁给宇文毓，第七女嫁给杨坚。'],
  ['刘协', '曹丕', '接受汉献帝禅让的曹丕，与他有何关系？', '汉献帝的皇后曹节与曹丕同为曹操的子女。'],
  [
    '刘秀',
    '刘启',
    '东汉的开国皇帝，来自西汉哪一支？',
    '从光武帝刘秀的父亲刘钦往上追，经长沙定王刘发，可以找到汉景帝刘启。',
  ],
  [
    '司马炎',
    '司马睿',
    '两晋开国皇帝的共同祖先',
    '司马炎的父亲司马昭与司马睿的祖父司马伷，都是司马懿的儿子。',
  ],
  [
    '朱允炆',
    '朱棣',
    '建文帝的皇位为何到了叔父手中？',
    '朱标先于朱元璋离世，朱允炆以皇太孙身份继位。靖难之役后，叔父朱棣即位。',
  ],
  [
    '赵构',
    '赵昚',
    '南宋皇位如何回到太祖一支？',
    '赵构是太宗后裔，养子赵昚出自太祖一支。图中实线按生父追溯。',
  ],
] as const

import { men, women, crossLinks } from './lineageLinks'
import { families, type Reign } from './lineageData'
import { polityColors } from '../domain/colors'

export type Person = {
  name: string
  title: string
  house: string
  crest: string
  terms: Reign[]
  note?: string
  color: string
  female: boolean
}
export type Kind = 'sibling' | 'birth' | 'marriage' | 'adopt' | 'throne' | 'coup'
export type Edge = { from: Person; to: Person; kind: Kind }
export const people: Person[] = []
export const edges: Edge[] = []
export const byName = new Map<string, Person>()
export const get = (name: string): Person => {
  const p = byName.get(name)
  if (!p) throw new Error('谱系人物缺失 ' + name)
  return p
}
const femaleNames = new Set([
  '曹节',
  '独孤氏（四女）',
  '独孤氏（长女）',
  '独孤伽罗',
  '武则天',
  '杨妃',
  '杨丽华',
  ...women.map(([n]) => n),
])
function add(name: string, title: string, house: string, crest: string, terms: Reign[] = [], note?: string) {
  if (byName.has(name)) throw new Error('同名人物需要独立标识 ' + name)
  const p = {
    name,
    title,
    house,
    crest,
    terms,
    note,
    female: femaleNames.has(name),
    color: polityColors[crest] ?? '#c39977',
  }
  people.push(p)
  byName.set(name, p)
}
function connect(a: string, b: string, kind: Kind = 'birth') {
  edges.push({ from: get(a), to: get(b), kind })
}
for (const f of families) {
  for (const member of f.people) {
    const own = f.terms.filter((t) => t.person === member)
    const year =
      own[0]?.start ?? f.terms.find((t) => t.person.parent === member.name)?.start ?? f.terms[0].start
    const crest = member.name === '武则天' ? '武周' : f.name === '宋' && year >= 1127 ? '南宋' : f.emblem
    add(member.name, member.title, f.name, crest, own, member.note)
  }
  for (const p of f.people) {
    if (p.parent) connect(p.parent, p.name, p.adopted ? 'adopt' : 'birth')
    if (p.mother) connect(p.mother, p.name)
  }
  for (let i = 1; i < f.terms.length; i++) {
    const a = f.terms[i - 1].person.name,
      b = f.terms[i].person.name
    if (a !== b)
      connect(
        a,
        b,
        [
          '朱允炆朱棣',
          '朱祁钰朱祁镇',
          '司马衷司马伦',
          '朱温朱友珪',
          '李从厚李从珂',
          '刘义隆刘劭',
          '完颜亶完颜亮',
        ].includes(a + b)
          ? 'coup'
          : 'throne',
      )
  }
}
connect('李治', '武则天', 'marriage')
const relative = (name: string, title: string, house: string, note?: string) =>
  add(name, title, house, house === '独孤氏' ? '北周' : house, [], note)
relative('独孤信', '柱国大将军', '独孤氏', '三位女儿分别联系北周、隋与唐。杨广和李渊都是他的外孙。')
relative('独孤氏（长女）', '明敬皇后', '北周')
relative('独孤伽罗', '文献皇后', '隋', '独孤信第七女，隋文帝杨坚的皇后，杨广的母亲。')
relative('独孤氏（四女）', '元贞皇后', '唐', '李渊之母，唐建立后追尊为元贞皇后。')
relative('李昞', '唐国公', '唐')
relative('杨丽华', '周宣帝皇后', '北周', '杨坚长女，北周宣帝宇文赟的皇后。')
relative('杨妃', '唐太宗妃', '唐', '隋炀帝的女儿，吴王李恪之母。')
relative('李恪', '吴王', '唐', '父亲是唐太宗，外祖父是隋炀帝。')
for (const d of ['独孤氏（长女）', '独孤伽罗', '独孤氏（四女）']) connect('独孤信', d)
connect('独孤氏（长女）', '宇文毓', 'marriage')
connect('独孤氏（四女）', '李昞', 'marriage')
connect('李昞', '李渊')
connect('独孤氏（四女）', '李渊')
connect('独孤伽罗', '杨坚', 'marriage')
connect('独孤伽罗', '杨广')
connect('杨坚', '杨丽华')
connect('杨丽华', '宇文赟', 'marriage')
connect('杨广', '杨妃')
connect('杨妃', '李世民', 'marriage')
connect('李世民', '李恪')
connect('杨妃', '李恪')
connect('宇文阐', '杨坚', 'throne')
connect('杨侑', '李渊', 'throne')
relative('曹节', '献穆皇后', '东汉', '曹操之女，汉献帝皇后。献帝禅位后，魏使者曾向她索取玺绶。')
connect('曹操', '曹节')
connect('曹节', '刘协', 'marriage')
connect('刘协', '曹丕', 'throne')
connect('曹奂', '司马炎', 'throne')
relative('司马伷', '琅邪王', '西晋')
relative('司马觐', '琅邪恭王', '西晋')
connect('司马懿', '司马伷')
connect('司马伷', '司马觐')
connect('司马觐', '司马睿')
// Recorded line of descent in the opening of the Book of the Later Han.
let last = '刘启'
for (const [name, title] of [
  ['刘发', '长沙定王'],
  ['刘买', '舂陵节侯'],
  ['刘外', '郁林太守'],
  ['刘回', '钜鹿都尉'],
  ['刘钦', '南顿令'],
] as const) {
  relative(name, title, '西汉')
  connect(last, name)
  last = name
}
connect(last, '刘秀')
connect('赵构', '赵昚', 'adopt')
connect('赵祯', '赵曙', 'adopt')
// The affiliation describes the court or branch, never a guessed parent.
const affiliations: Record<string, string> = {
  穆姬: '春秋秦',
  孝平王皇后: '西汉',
  孙夫人: '孙吴',
  王朗: '曹魏',
  王肃: '曹魏',
  司马茂英: '东晋',
  太原长公主: '东魏',
  宇文皇后: '西魏',
  萧皇后: '隋',
  宣华夫人: '南陈',
  窦毅: '北周',
  兴平公主: '辽',
  耶律南仙: '辽',
  岐国公主: '金',
}
for (const [name, title, anchor, , , note] of [...men, ...women]) {
  const origin = get(anchor)
  const house = affiliations[name] ?? origin.house
  const crest = affiliations[name] ? families.find((f) => f.name === house)!.emblem : origin.crest
  add(name, title, house, crest, [], note)
}
for (const [name, , , parent, spouse] of [...men, ...women]) {
  if (parent) connect(parent, name)
  if (spouse) connect(name, spouse, 'marriage')
}
for (const [from, to, kind] of crossLinks) connect(from, to, kind)
export const political = (e: Edge) => e.kind === 'throne' || e.kind === 'coup'
export const other = (e: Edge, p: Person) => (e.from === p ? e.to : e.from)
const aliases: Record<string, string> = {
  赵炅: '赵光义 赵匡义',
  元宏: '拓跋宏',
  子楚: '嬴异人 嬴子楚 秦异人',
  任好: '嬴任好',
  重耳: '姬重耳',
  夷吾: '姬夷吾',
  太子圉: '姬圉',
  朱温: '朱全忠 朱晃',
  萧绰: '萧太后 萧燕燕',
  周娥皇: '大周后',
  李璟: '李景',
  铁木真: '元太祖',
  孝庄文皇后: '孝庄太后',
  柴荣: '郭荣',
  柴宗训: '郭宗训',
  独孤伽罗: '独孤皇后',
}
export function matchesPerson(p: Person, query: string) {
  const needle = query.trim()
  return [p.name, p.house, p.crest, p.title, aliases[p.name] ?? ''].some((v) => v.includes(needle))
}

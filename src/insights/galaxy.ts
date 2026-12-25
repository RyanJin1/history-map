import { houses, index, point, stars, type Star } from './chronicle'
import { clamp } from '../domain/types'

// Editorial overview, independent of the five within-house ranks. The
// horizontal position comes from the person associated with each event.
// Numbers are ordinal categories, never estimates of a share of world power.
const heights = { 未分级: 50, 瓦解: 80, 受挫: 70, 并立: 60, 区域整合: 47, 广域整合: 32, 广域繁盛: 14 }
type Phase = keyof typeof heights
type Knot = [time: number, phase: Phase]
type Anchor = [ruler: string, phase: Phase] | Knot
export type Plane = -1 | 0 | 1
export interface Stream {
  path: Knot[]
  courts: string[]
  plane: Plane
}

function stream(courts: string[], plane: Plane, anchors: Anchor[]): Stream {
  const path = anchors.map((anchor): Knot => {
    const [key, phase] = anchor
    if (typeof key === 'number') return anchor as Knot
    const star = point.get(index.get(key)!)
    if (!star?.fortune || star.fortune.transition) throw new Error('国势事件未收录 ' + key)
    return [star.x, phase]
  })
  return { courts, plane, path }
}

// Shared knots mark junctions in time, not genealogical links. The offset
// between layers is exclusively in depth, never added to the height.
const zhou: Knot = [16.8, '受挫'],
  qin: Knot = [26.15, '广域整合'],
  han: Knot = [37.55, '瓦解'],
  jin: Knot = [41.4, '广域整合'],
  split: Knot = [43.1, '瓦解'],
  sui: Knot = [59.5, '广域整合'],
  tang: Knot = [67.85, '瓦解'],
  song: Knot = [74.3, '区域整合'],
  yuan: Knot = [86.85, '广域整合']
export const streams: Stream[] = [
  stream(['夏', '商', '西周'], 0, [
    [-4, '未分级'],
    [5.3, '未分级'],
    ['成汤', '区域整合'],
    ['武丁', '区域整合'],
    ['周康王', '区域整合'],
    zhou,
  ]),
  stream(['东周'], 1, [
    zhou,
    ['周桓王', '受挫'],
    ['周悼王', '瓦解'],
    ['周威烈王', '受挫'],
    ['周赧王', '瓦解'],
  ]),
  stream(['晋国', '战国秦'], -1, [zhou, ['重耳', '区域整合'], [22, '并立'], ['嬴稷', '区域整合'], qin]),
  stream(['春秋秦'], 0, [zhou, ['任好', '区域整合'], ['嬴罃', '并立'], [23, '并立'], qin]),
  stream(['秦', '西汉', '新朝', '东汉'], 0, [
    qin,
    ['刘邦', '广域整合'],
    ['刘彻', '广域繁盛'],
    ['刘询', '广域繁盛'],
    ['刘衎', '受挫'],
    ['刘庄', '广域整合'],
    ['刘肇', '广域整合'],
    han,
  ]),
  stream(['曹魏'], -1, [han, ['曹叡', '区域整合'], jin]),
  stream(['蜀汉'], 0, [han, ['刘备', '并立'], ['刘禅', '瓦解'], jin]),
  stream(['孙吴'], 1, [han, ['孙权', '区域整合'], ['孙休', '并立'], ['孙皓', '瓦解'], jin]),
  stream(['西晋'], 0, [jin, split]),
  stream(['东晋', '刘宋', '南齐', '南梁', '南陈'], 1, [
    split,
    ['司马睿', '并立'],
    ['司马曜', '区域整合'],
    ['刘义隆', '并立'],
    ['刘彧', '受挫'],
    ['萧衍', '并立'],
    ['萧纲', '瓦解'],
    ['陈蒨', '并立'],
    sui,
  ]),
  stream(['前赵', '北魏', '东魏', '北齐'], -1, [
    split,
    ['拓跋珪', '并立'],
    ['拓跋焘', '区域整合'],
    ['元宏', '区域整合'],
    ['元诩', '受挫'],
    ['高洋', '区域整合'],
    ['高恒', '瓦解'],
  ]),
  stream(['西魏', '北周'], 0, [['元诩', '受挫'], ['元宝炬', '并立'], ['宇文邕', '区域整合'], sui]),
  stream(['西梁'], -1, [
    ['萧詧', '受挫'],
    ['萧琮', '瓦解'],
  ]),
  stream(['隋', '唐 · 武周'], 0, [
    sui,
    ['李世民', '广域繁盛'],
    ['李隆基', '广域繁盛'],
    ['李豫', '受挫'],
    ['李纯', '区域整合'],
    ['李儇', '瓦解'],
    tang,
  ]),
  stream(['后梁', '后唐', '后晋', '后汉', '后周'], 0, [tang, ['李存勖', '并立'], ['石重贵', '受挫'], song]),
  stream(['宋'], 1, [
    song,
    ['赵恒', '广域整合'],
    ['赵顼', '广域整合'],
    ['赵桓', '瓦解'],
    ['赵昚', '区域整合'],
    ['赵昀', '并立'],
    ['赵昺', '瓦解'],
  ]),
  stream(['辽', '金'], -1, [
    ['耶律阿保机', '并立'],
    ['耶律德光', '区域整合'],
    ['耶律璟', '并立'],
    ['耶律隆绪', '区域整合'],
    ['耶律延禧', '瓦解'],
    ['完颜吴乞买', '区域整合'],
    ['完颜雍', '区域整合'],
    ['完颜守绪', '瓦解'],
  ]),
  stream(['南唐'], 1, [
    ['李昪', '并立'],
    ['李璟', '并立'],
    ['李煜', '瓦解'],
  ]),
  stream(['西夏'], 0, [
    ['李元昊', '并立'],
    ['李秉常', '受挫'],
    ['李仁孝', '并立'],
    ['李纯祐', '受挫'],
  ]),
  stream(['蒙古'], 0, [['铁木真', '区域整合'], ['窝阔台', '广域整合'], yuan]),
  stream(['元', '明', '清'], 0, [
    yuan,
    ['铁穆耳', '广域整合'],
    ['妥懽帖睦尔', '瓦解'],
    ['朱棣', '广域繁盛'],
    ['朱瞻基', '广域繁盛'],
    ['朱祐樘', '广域整合'],
    ['朱翊钧', '广域整合'],
    ['朱由检', '瓦解'],
    ['玄烨', '广域繁盛'],
    ['弘历', '广域繁盛'],
    ['旻宁', '受挫'],
    ['载淳', '区域整合'],
    ['溥仪', '瓦解'],
  ]),
]

export function fade(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

// Short-lived reversals belong in the detail view. Apply the same time
// filter to every court, with no offset depending on its order or plane.
function sample(path: Knot[], time: number) {
  for (let i = 1; i < path.length; i++) {
    const [end, b] = path[i]
    if (time > end) continue
    const [start, a] = path[i - 1]
    return heights[a] + (heights[b] - heights[a]) * fade(start, end, time)
  }
  return heights[path.at(-1)![1]]
}
function smooth(path: Knot[], time: number) {
  // Limit how far a sharp reversal can pull down the preceding peak.
  const center = (sample(path, time - 0.7) + 2 * sample(path, time) + sample(path, time + 0.7)) / 4
  let sum = 0,
    total = 0
  for (let j = -5; j <= 5; j++) {
    const value = sample(path, time + j * 0.43)
    const weight = (6 - Math.abs(j)) / (1 + ((center - value) / 46) ** 2)
    sum += value * weight
    total += weight
  }
  return sum / total
}

// All streams sharing a junction must meet even after smoothing.
const junctions = new Map<Knot, number>()
for (const { path } of streams) {
  for (const end of [path[0], path.at(-1)!]) {
    if (junctions.has(end)) continue
    const joining = streams.filter((s) => s.path[0] === end || s.path.at(-1) === end)
    if (joining.length > 1)
      junctions.set(end, joining.reduce((sum, s) => sum + smooth(s.path, end[0]), 0) / joining.length)
  }
}
export function ridge({ path }: Stream, time: number) {
  let y = smooth(path, time)
  for (const end of [path[0], path.at(-1)!]) {
    const shared = junctions.get(end)
    if (shared !== undefined) y += (shared - y) * (1 - fade(0, 1, Math.abs(time - end[0])))
  }
  return y
}

// Each branch fans out from its shared endpoints. Even a single dynasty
// curves through space. Depth never participates in the strength calculation.
export function streamDepth({ path, plane }: Stream, time: number) {
  const start = path[0],
    end = path.at(-1)!
  const span = Math.min(1.15, (end[0] - start[0]) * 0.36)
  const taper =
    (junctions.has(start) ? fade(0, span, time - start[0]) : 1) *
    (junctions.has(end) ? fade(0, span, end[0] - time) : 1)
  return 0.24 * Math.sin(time * 0.48) + 0.1 * Math.cos(time * 1.13) + plane * 0.81 * taper
}

const byCourt = new Map(streams.flatMap((s) => s.courts.map((c) => [c, s] as const)))
const members = new Map(houses.map((h) => [h.name, h.members]))
function profile(star: Star) {
  const list = members.get(star.person.house)!
  const i = list.indexOf(star)
  const value = (j: number) => (list[clamp(j, 0, list.length - 1)].fortune?.level ?? 3) - 3
  return (value(i - 2) + 2 * value(i - 1) + 4 * value(i) + 2 * value(i + 1) + value(i + 2)) / 10
}
export const panorama = new Map(
  stars.map((s, i) => {
    const stream = byCourt.get(s.person.house) ?? byCourt.get(s.person.crest)
    const strength = s.fortune ? profile(s) : 0
    const position = stream ? ridge(stream, s.x) : s.y
    const scatter = s.depth * (s.ruler ? 3.2 : 8) + Math.sin(i * 3.7) * 1.5
    const z = stream ? streamDepth(stream, s.x) : 0
    const overviewZ = z + s.depth * (s.ruler ? 0.055 : 0.16)
    return [
      s,
      {
        y: clamp(position + scatter, 8, 92),
        strength,
        z: overviewZ,
        detailZ: overviewZ + s.depth * 0.31,
        plane: stream?.plane ?? 0,
      },
    ]
  }),
)

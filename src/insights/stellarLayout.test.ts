import { expect, it } from 'vitest'
import { persons, index, stars, houses, links, point, epochs, relation } from './chronicle'
import { allVisible, categories, category, directRelations, relationSides, type Category } from './relations'
import { spotlight, kinship, marks, describeRoute } from './starMeaning'
import { people, get, political } from './imperial'
import { families } from './lineageData'
import { streams, ridge, streamDepth } from './galaxy'
import { oblique } from './stellarCamera'
import { relationArc } from './stellarObjects'
import { frame, home, layout, geometry, readingAngle } from './stellarLayout'

it('夏至清的总览一次容纳所有世系、人物和跨朝连线', () => {
  expect(index.size).toBe(persons.length)
  expect(new Set(houses.map((h) => h.name))).toEqual(
    new Set(['夏', '商', '西周', '东周', ...families.map((f) => f.name)]),
  )
  for (const width of [320, 390, 1360, 3840]) {
    const graph = layout({ w: width, h: 530 }, home)
    expect(graph.visible.length).toBe(persons.length)
    expect(graph.detail).toBe(false)
    expect(graph.visible.every((s) => s.py >= 0 && s.py <= 530)).toBe(true)
  }
  for (const { from, to } of links) expect(point.has(from) && point.has(to)).toBe(true)
  expect(stars[0].person.name).toBe('大禹')
  expect(stars.at(-1)!.person.name).toBe('溥仪')
})
it('在位者按首次即位先后定位，同年并立共用横坐标，早期王序不虚构公历年', () => {
  const rulers = people.filter((p) => p.terms.length).sort((a, b) => a.terms[0].start - b.terms[0].start)
  for (const [i, p] of rulers.entries()) {
    const previous = rulers[i - 1]
    if (!previous) continue
    const difference = point.get(p)!.x - point.get(previous)!.x
    if (previous.terms[0].start === p.terms[0].start) expect(difference).toBe(0)
    else expect(difference).toBeGreaterThan(0)
  }
  expect(index.get('大禹')!.terms).toHaveLength(0)
  expect(links.some((e) => e.from.name === '周幽王' && e.to.name === '周平王' && e.kind === 'birth')).toBe(
    true,
  )
  expect(links.some((e) => e.from.house === '夏' && e.to.house === '商')).toBe(false)
})
it('选人只改变高亮，缩放和年代定位共用整张图', () => {
  const size = { w: 1260, h: 530 }
  const tang = epochs.find((e) => e.name === '隋唐')!
  const v = frame((tang.left + tang.right) / 2, 100 / (tang.right - tang.left))
  const graph = layout(size, v, get('李世民'))
  const original = layout(size, v)
  expect(graph.coords.size).toBe(persons.length)
  expect(graph.coords.get(get('李世民'))!.px).toBe(original.coords.get(get('李世民'))!.px)
  expect(graph.coords.get(get('杨妃'))!.lit).toBe(true)
  expect(graph.coords.get(get('弘历'))!.lit).toBe(false)
  expect(graph.names.some((n) => n.s.person.name === '李世民')).toBe(true)
  expect(frame(0, 0.5)).toEqual(home)
  expect(frame(120, 10).center).toBe(95)
})

it('按在位段合计时长，区分无纪年、同年即退位、复位和夺位', () => {
  const mark = (name: string) => marks.get(index.get(name)!)!
  expect(mark('大禹').years).toBeNull()
  expect(mark('刘贺').years).toBe(0)
  expect(mark('刘衎').years).toBe(6)
  expect(mark('朱祁镇')).toMatchObject({ years: 21, restored: true, coup: true })
  expect(mark('李显')).toMatchObject({ years: 5, restored: true, coup: false })
  expect(mark('李渊').founder).toBe(true)
  expect(mark('刘曜').founder).toBe(false)
  expect(mark('朱棣')).toMatchObject({ restored: false, coup: true })
})

it('跨朝亲缘保留中间人物，排除帝位更替', () => {
  const origin = get('李世民')
  const family = kinship(origin)
  expect(family.hops.get(get('李治'))).toBe(1)
  expect(family.hops.get(get('杨广'))).toBe(2)
  expect(family.hops.get(get('独孤信'))).toBe(3)
  expect(describeRoute(origin, family.routes.get(family.example!)!)).toBe(
    '李世民 → 婚配 杨妃 → 父亲 杨广（隋）',
  )
  expect(
    kinship(get('元善见')).paths.has(links.find((e) => e.from.name === '元善见' && e.to.name === '高洋')!),
  ).toBe(false)
  for (const person of persons) {
    const { paths, hops } = kinship(person)
    expect([...paths.keys()].some(political)).toBe(false)
    expect(Math.max(...hops.values())).toBeLessThanOrEqual(3)
  }
})

it('同一朝代的国势决定高度，亲属避让不改变相对高低', () => {
  for (const house of houses) {
    const { members } = house
    if (members.length === 1 || house.name === '夏') {
      expect(members.every((s) => !s.fortune)).toBe(true)
      continue
    }
    for (const s of members) {
      expect(s.fortune!.event).toBeTruthy()
      expect(s.fortune!.level).toBeGreaterThanOrEqual(1)
      expect(s.fortune!.level).toBeLessThanOrEqual(5)
      for (const t of members) {
        expect(Math.sign(t.y - s.y)).toBe(Math.sign(s.fortune!.level - t.fortune!.level))
      }
    }
  }
  expect(stars.filter((s) => !s.ruler).every((s) => !s.fortune)).toBe(true)
  const star = (name: string) => point.get(index.get(name)!)!
  expect(star('周平王').y).toBeLessThan(star('周桓王').y)
  expect(star('李隆基').y).toBeLessThan(star('李亨').y)
  expect(star('李纯').y).toBeLessThan(star('李亨').y)
  expect(star('周庄王').fortune).toMatchObject({ transition: true, label: '过渡示意' })
})

it('同年同级的君主保持同一高度且可以分别点选', () => {
  const first = get('刘辩'),
    second = get('刘协')
  const { coords } = layout({ w: 1280, h: 500 }, frame(point.get(first)!.x, 12))
  const a = coords.get(first)!,
    b = coords.get(second)!
  expect(a.py).toBe(b.py)
  expect(b.px - a.px).toBeGreaterThan(15)
})

it('全景串起各朝，三国分三支再汇合，装饰星带不生成亲缘关系', () => {
  expect(streams.flatMap((s) => s.courts).sort()).toEqual(houses.map((h) => h.name).sort())
  const branches = ['曹魏', '蜀汉', '孙吴'].map((name) => streams.find((s) => s.courts.includes(name))!)
  expect(
    branches.every((b) => b.path[0] === branches[0].path[0] && b.path.at(-1) === branches[0].path.at(-1)),
  ).toBe(true)
  expect(new Set(branches.map((b) => b.plane)).size).toBe(3)
  for (const branch of branches) {
    expect(ridge({ ...branch, plane: 0 }, 39.5)).toBe(ridge(branch, 39.5))
    for (const knot of [branch.path[0], branch.path.at(-1)!]) {
      expect(ridge(branch, knot[0])).toBeCloseTo(ridge(branches[0], knot[0]))
    }
  }
  const far = layout({ w: 1360, h: 530 }, home)
  const xia = far.visible.filter((s) => s.person.house === '夏')
  expect(xia.every((s) => !s.fortune)).toBe(true)
  expect(new Set(xia.map((s) => s.py)).size).toBeGreaterThan(10)
  expect(far.names).toHaveLength(0)
  expect(far.portrait).toBe(0)
  expect(far.labels.some((l) => l.name === '三国')).toBe(true)
})

it('全景的开元高于北朝与安史之乱，人物近景保留各自的本朝高峰', () => {
  for (const { path } of streams) {
    for (let i = 1; i < path.length; i++) expect(path[i][0]).toBeGreaterThan(path[i - 1][0])
  }
  const size = { w: 1360, h: 530 }
  const overview = layout(size, home)
  const kaiyuan = overview.coords.get(get('李隆基'))!
  const north = overview.visible.filter(
    (s) => s.ruler && ['北魏', '东魏', '西魏', '北齐', '北周'].includes(s.person.house),
  )
  expect(north.length).toBeGreaterThan(0)
  expect(kaiyuan.py).toBeLessThan(Math.min(...north.map((s) => s.py)))
  expect(kaiyuan.py).toBeLessThan(overview.coords.get(get('李亨'))!.py)
  const close = layout(size, frame(57, 5))
  expect(close.coords.get(get('元宏'))!.py).toBe(close.coords.get(get('李隆基'))!.py)
})

it('中景突出转折，近景恢复原始国势坐标和亲属', () => {
  const size = { w: 1360, h: 530 }
  const middle = layout(size, frame(50, 2.89))
  expect(middle.names.some((n) => n.event)).toBe(true)
  expect(middle.names.every((n) => n.s.ruler)).toBe(true)
  const close = layout(size, frame(61, 12))
  const { y } = geometry(size, frame(61, 12))
  expect(close.portrait).toBe(1)
  expect(close.labels).toHaveLength(0)
  expect(close.names.some((n) => n.s.person.name === '杨妃')).toBe(true)
  for (const p of close.visible) expect(p.py).toBeCloseTo(y(p.y))
})

it('正视保留原坐标，旋转相机后人物、空间曲线与命中坐标仍严格重合', () => {
  const size = { w: 1360, h: 530 }
  const normal = layout(size, frame(60, 12))
  const turned = layout(size, frame(60, 12, oblique))
  const a = get('杨妃'),
    b = get('李世民')
  const source = turned.coords.get(a)!,
    dest = turned.coords.get(b)!
  expect(source.position.equals(normal.coords.get(a)!.position)).toBe(true)
  expect(source.position.z).not.toBe(dest.position.z)
  expect(source.px).not.toBeCloseTo(normal.coords.get(a)!.px)
  expect(source.py).not.toBeCloseTo(normal.coords.get(a)!.py)
  const edge = links.find((e) => e.kind === 'marriage' && e.from === a && e.to === b)!
  const { curve } = relationArc(turned, edge)!
  expect(turned.space.project(curve.getPoint(0)).px).toBeCloseTo(source.px)
  expect(turned.space.project(curve.getPoint(1)).py).toBeCloseTo(dest.py)
  expect(curve.v1.z).toBeGreaterThan((curve.v0.z + curve.v2.z) / 2)
  expect(readingAngle(size, frame(60, 12), a)).toMatchObject({ yaw: 0, tilt: 0 })
})
it('三国沿纵深分支，在同一个空间节点合流，旋转不改变分期', () => {
  const branches = streams.filter((s) => ['曹魏', '蜀汉', '孙吴'].includes(s.courts[0]))
  for (const t of [branches[0].path[0][0], branches[0].path.at(-1)![0]]) {
    expect(new Set(branches.map((s) => streamDepth(s, t))).size).toBe(1)
  }
  expect(new Set(branches.map((s) => streamDepth(s, 39.5))).size).toBe(3)
  for (const size of [
    { w: 320, h: 410 },
    { w: 1360, h: 580 },
  ]) {
    const graph = layout(size, frame(50, 1, oblique))
    expect(graph.visible).toHaveLength(persons.length)
    expect(graph.labels.find((l) => l.name === '三国')?.anchor).toBeDefined()
  }
})

it('前后任单独高亮，亲缘路径不从帝位更替跨过去', () => {
  const origin = get('刘义隆'),
    before = get('刘义符'),
    son = get('刘劭')
  const lights = spotlight(origin)
  expect(lights.hops.get(before)).toBe(1)
  expect(lights.routes.has(before)).toBe(false)
  expect(lights.hops.get(son)).toBe(1)
  expect([...lights.paths.keys()].filter(political)).toHaveLength(2)
  expect(lights.routes.get(son)?.map((e) => e.kind)).toEqual(['birth'])
  const selected = spotlight(origin, allVisible, son, true)
  expect(selected.hops.get(get('刘骏'))).toBe(1)
  expect([...selected.paths.keys()].filter(political)).toHaveLength(2)
  // 刘义符 still connects 刘义隆 to 司马茂英 through their father 刘裕.
  const family = spotlight(origin, new Set(['throne']))
  expect(family.hops.get(before)).toBe(2)
  expect([...family.paths.keys()].some(political)).toBe(false)
  expect(spotlight(origin, new Set(['birth'])).routes.has(son)).toBe(false)
  expect(
    spotlight(get('李世民'), new Set(['marriage']))
      .routes.get(get('杨广'))
      ?.some((e) => e.kind === 'marriage'),
  ).not.toBe(true)
})

it('五组开关同步控制 GPU 和画布的弧线、人物高亮和缩略图', () => {
  const origin = get('刘义隆')
  const hidden = new Set(Object.keys(categories) as Category[])
  const graph = layout({ w: 1360, h: 530 }, frame(point.get(origin)!.x, 12), origin, hidden)
  expect(graph.visible.filter((s) => s.lit).map((s) => s.person)).toEqual([origin])
  expect(links.every((e) => !relationArc(graph, e, true) && !relationArc(graph, e))).toBe(true)
  expect(spotlight(origin, hidden).paths.size).toBe(0)
  expect(relationSides(origin, hidden).groups.size).toBe(0)
  for (const name of ['刘义隆', '李世民', '朱祁镇']) {
    const person = get(name)
    const { left, right, groups } = relationSides(person, allVisible)
    expect(new Set([...left, ...right]).size).toBe(left.length + right.length)
    expect(groups.size).toBe(left.length + right.length)
  }
  expect(
    directRelations(origin, allVisible)
      .get(get('刘劭'))!
      .map((e) => category(e)),
  ).toEqual(['birth', 'throne'])
  const ming = get('朱祁镇')
  expect(
    directRelations(ming, allVisible)
      .get(get('朱祁钰'))!
      .map((e) => relation(e, ming))
      .sort(),
  ).toEqual(['前任', '后任'])
})

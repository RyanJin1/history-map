import { expect, it } from 'vitest'
import { validYear } from '../domain/calendar'
import { emblems } from '../domain/emblems'
import { people, get, political, matchesPerson, edges } from './imperial'
import { stories, paths, reignAt } from './lineageChecks'
import { families } from './lineageData'

it('谱系成员唯一、亲属有据、在位时间有序', () => {
  for (const f of families) {
    expect(emblems[f.emblem]).toBeDefined()
    expect(f.byName.size).toBe(f.people.length)
    for (const p of f.people) {
      for (const parent of [p.parent, p.mother]) if (parent) expect(f.byName.has(parent), p.name).toBe(true)
    }
    for (const [i, t] of f.terms.entries()) {
      expect(validYear(t.start) && validYear(t.end) && t.start <= t.end).toBe(true)
      if (i) expect(t.start).toBeGreaterThanOrEqual(f.terms[i - 1].start)
    }
  }
})
it('所有已核查的跨朝亲缘都能从图中追溯', () => {
  for (const a of people) expect(emblems[a.crest], a.name).toBeDefined()
  for (const [a, b] of stories) {
    const routes = paths(get(a), get(b))
    expect(routes.length).toBeGreaterThan(0)
    for (const { links } of routes) expect(links.some(political)).toBe(false)
  }
})
it('独孤氏家族跨三朝，姻亲、血缘、入继分别查找', () => {
  const find = (a: string, b: string) =>
    paths(get(a), get(b)).map((r) => [r.label, ...r.nodes.map((n) => n.name)])
  expect(find('李世民', '杨广')).toEqual([
    ['血缘', '李世民', '李渊', '独孤氏（四女）', '独孤信', '独孤伽罗', '杨广'],
    ['姻亲', '李世民', '杨妃', '杨广'],
  ])
  expect(find('宇文毓', '杨坚')[0]).toContain('独孤信')
  expect(find('赵构', '赵昚')).toContainEqual(['收养', '赵构', '赵昚'])
  expect(find('刘协', '曹丕')).toEqual([['姻亲', '刘协', '曹节', '曹操', '曹丕']])
  expect(find('嬴政', '李渊')).toEqual([])
  expect(find('朱允炆', '朱棣')).toEqual([['血缘', '朱允炆', '朱标', '朱元璋', '朱棣']])
})
it('同年交接、复位、并立和公元前后可定位，未收录时明确标识', () => {
  expect(get('朱祁镇').terms.map((t) => t.start)).toEqual([1435, 1457])
  expect(reignAt(700).current.p.name).toBe('武则天')
  expect(reignAt(706).current.term.start).toBe(705)
  expect(reignAt(710).current.p.name).toBe('李旦')
  expect(reignAt(240).current.term.person.adopted).toBe(true)
  expect(reignAt(240, '蜀汉').current.p.name).toBe('刘禅')
  expect(reignAt(240, '孙吴').current.p.name).toBe('孙权')
  expect(reignAt(240, '唐').gap).toBe(true)
  for (const y of [-1, 1]) expect(reignAt(y).current.p.name).toBe('刘衎')
  expect(reignAt(500, '北魏').current.p.name).toBe('元恪')
  expect(reignAt(500, '南齐').current.p.name).toBe('萧宝卷')
  for (const y of [-2070, -560, 1949]) expect(reignAt(y).gap).toBe(true)
})
it('新录世系可穿过朝代边界，且不把婚配、养亲当作血缘', () => {
  const find = (a: string, b: string) =>
    paths(get(a), get(b)).map((r) => [r.label, ...r.nodes.map((n) => n.name)])
  expect(find('嬴罃', '重耳')[0]).toEqual(['血缘', '嬴罃', '穆姬', '姬诡诸', '重耳'])
  expect(find('刘备', '孙权')).toEqual([['姻亲', '刘备', '孙夫人', '孙坚', '孙权']])
  expect(find('司马衷', '刘曜')).toEqual([['姻亲', '司马衷', '羊献容', '刘曜']])
  expect(find('元善见', '元宝炬')[0]).toContain('元宏')
  expect(find('宇文泰', '李世民')[0]).toEqual(['血缘', '宇文泰', '襄阳长公主', '窦氏', '李世民'])
  expect(find('郭威', '柴荣')).toEqual([
    ['姻亲', '郭威', '柴皇后', '柴守礼', '柴荣'],
    ['收养', '郭威', '柴荣'],
  ])
  expect(find('石重贵', '石敬瑭')).toEqual([
    ['血缘', '石重贵', '石敬儒', '石敬瑭'],
    ['收养', '石重贵', '石敬瑭'],
  ])
  expect(find('柴荣', '赵炅')[0]).toEqual(['姻亲', '柴荣', '宣懿符皇后', '符彦卿', '懿德符皇后', '赵炅'])
  expect(find('铁木真', '完颜永济')[0]).toContain('岐国公主')
  expect(find('忽必烈', '铁木真')[0]).toEqual(['血缘', '忽必烈', '拖雷', '铁木真'])
  expect(find('福临', '顺治废后').map((p) => p[0])).toEqual(['血缘', '姻亲'])
  expect(find('李元昊', '耶律宗真')).toEqual([])
  for (const p of people)
    expect(edges.filter((e) => e.kind === 'birth' && e.to === p).length, p.name).toBeLessThanOrEqual(2)
})
it('并立政权按在位年代区分，别名可查找', () => {
  for (const [y, key, name] of [
    [-636, '晋国', '重耳'],
    [-636, '秦国', '任好'],
    [540, '东魏', '元善见'],
    [540, '西魏', '元宝炬'],
    [540, '南梁', '萧衍'],
    [943, '后晋', '石重贵'],
    [943, '南唐', '李璟'],
    [943, '契丹', '耶律德光'],
    [1209, '南宋', '赵扩'],
    [1209, '金', '完颜永济'],
    [1209, '大蒙古国', '铁木真'],
  ] as const) {
    const hit = reignAt(y, key)
    expect(hit.gap, key).toBe(false)
    expect(hit.current.p.name).toBe(name)
  }
  expect(matchesPerson(get('赵炅'), '赵光义')).toBe(true)
})

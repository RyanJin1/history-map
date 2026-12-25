import { polityColors } from '../domain/colors'
import type { Edge, Person } from './imperial'

// Traditional sequence in Shiji 2–4. No synthetic reign dates. A bare name
// follows its parent. Explicit relations cover collateral branches and gaps.
const orders = [
  ['夏', '大禹 启 太康 中康~太康 相 少康 予 槐 芒 泄 不降 扃~不降 廑 孔甲:不降 皋 发 桀'],
  [
    '商',
    '成汤 太丁:成汤 外丙~太丁 中壬~外丙 太甲:太丁 沃丁 太庚~沃丁 小甲 雍己~小甲 太戊~雍己 中丁 外壬~中丁 河亶甲~外壬 祖乙 祖辛 沃甲~祖辛 祖丁:祖辛 南庚:沃甲 阳甲:祖丁 盘庚~阳甲 小辛~盘庚 小乙~小辛 武丁 祖庚 祖甲~祖庚 廪辛 庚丁~廪辛 武乙 文丁 帝乙 帝辛',
  ],
  [
    '西周',
    '周武王 周成王 周康王 周昭王 周穆王 周共王 周懿王 周孝王~周共王 周夷王:周懿王 周厉王 周宣王 周幽王',
  ],
  [
    '东周',
    '周平王:周幽王 泄父 周桓王 周庄王 周釐王 周惠王 周襄王 周顷王 周匡王 周定王~周匡王 周简王 周灵王 周景王 周悼王 周敬王:周景王 周元王 周贞定王 周哀王 周思王:周贞定王 周考王:周贞定王 周威烈王 周安王 周烈王 周显王~周烈王 周慎靓王 周赧王',
  ],
] as const

const titles: Record<string, string> = {
  大禹: '禹',
  启: '夏启',
  桀: '履癸',
  成汤: '商汤',
  太丁: '太子',
  文丁: '太丁',
  帝辛: '商纣王',
  周武王: '姬发',
  周平王: '宜臼',
  泄父: '太子',
}
export const ancient: Person[] = []
export const ancientEdges: Edge[] = []
const byName = new Map<string, Person>()
for (const [house, order] of orders) {
  const crest = house === '东周' ? '西周' : house
  let ruler: Person | undefined
  for (const [i, token] of order.split(' ').entries()) {
    const [name, kin] = token.split(/[:~]/)
    const title = titles[name] ?? (house === '夏' ? '夏后氏' : house === '商' ? '商王' : '周王')
    const p: Person = {
      name,
      title,
      house,
      crest,
      color: polityColors[crest],
      terms: [],
      female: false,
      note:
        house === '夏'
          ? '传说世系，依《史记·夏本纪》排列。'
          : house === '商'
            ? '王序依《史记·殷本纪》排列。'
            : '世次依《史记·周本纪》。',
    }
    const relative = kin ? byName.get(kin) : i ? ancient.at(-1) : undefined
    if (kin && !relative) throw new Error('缺少早期王室成员 ' + kin)
    if (relative)
      ancientEdges.push({ from: relative, to: p, kind: token.includes('~') ? 'sibling' : 'birth' })
    if (title !== '太子') {
      if (ruler) ancientEdges.push({ from: ruler, to: p, kind: 'throne' })
      ruler = p
    }
    byName.set(name, p)
    ancient.push(p)
  }
}

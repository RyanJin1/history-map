import styles from './Panels.module.css'
import { useState } from 'react'
import { periodAt, eras, pretty, range, validYear, yearName, type Era } from '../domain/calendar'
import { modernPlace, type Atlas } from '../domain/types'
import { emblems, periodEmblem, emblemSrc } from '../domain/emblems'
import { polityColors } from '../domain/colors'
import { css, Dialog, Emblem } from './ui'
import type { AtlasStore, Detail } from '../state/atlas'

type Go = (year: number, detail?: Detail) => void
function Search({ atlas, go }: { atlas: Atlas; go: Go }) {
  const [input, setInput] = useState('')
  const q = input
    .trim()
    .replace(/公元|年|\s/g, '')
    .replace(/^前/, '-')
  const results: { name: string; label: string; run: () => void }[] = []
  function add(name: string, label: string, run: () => void) {
    results.push({ name, label, run })
  }
  if (/^-?\d+$/.test(q) && validYear(+q)) add(yearName(+q), periodAt(+q).name, () => go(+q))
  if (q === '新朝' || q === '新') add('新朝', '9—23年', () => go(9))
  if (q === '楚汉之争') add('楚汉之争', '前206—前202年', () => go(-206))
  for (const e of eras.filter((e) =>
    q
      ? e.name.includes(q.replace(/朝$/, '')) || (q === '中华人民共和国' && e.i === 21)
      : [0, 4, 8, 13, 18, 21].includes(e.i),
  ))
    add(e.name, range(e), () => go(e.focus))
  if (q) {
    const found = new Set<string>()
    for (const p of atlas.phases) {
      if (found.size >= 6 || p.year === 1949) break
      for (const [id, role] of p.areas) {
        const name = atlas.polys[id].name
        const alias = p.key === 'sanguo' && (name === '魏' ? '曹魏' : name === '吴' ? '孙吴' : '')
        if (
          role === 'protectorate' ||
          (!name.includes(q) && alias !== q) ||
          found.has(name) ||
          found.size >= 6
        )
          continue
        found.add(name)
        add(name, periodAt(p.year).name + ' · ' + pretty(p.year), () => go(p.year, { id }))
      }
    }
    for (const c of atlas.cities.filter((c) => c.name.includes(q) || c.now?.includes(q)).slice(0, 25)) {
      const p = atlas.phases.find((p) => p.key === c.key && (!c.stage || p.year === c.stage))
      if (!p) continue
      const y = Math.max(c.start || -2070, p.year)
      add([c.name, modernPlace(c)].filter(Boolean).join(' · '), periodAt(y).name, () =>
        go(y, { title: c.name, xy: c.xy, lines: [modernPlace(c), c.info].filter(Boolean), center: true }),
      )
    }
  }
  return (
    <>
      <input
        aria-label="朝代、年份或城邑"
        placeholder="朝代、年份（如前221）、城邑"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && e.key === 'Enter') {
            e.preventDefault()
            results[0]?.run()
          }
        }}
      />
      <div>
        {results.length
          ? results.map((r, i) => (
              <button key={i} className={styles.result} onClick={r.run}>
                <span>{r.name}</span>
                <small>{r.label}</small>
              </button>
            ))
          : /^-?\d+$/.test(q)
            ? '可选年份为前2070年至1949年，无公元0年。'
            : '无匹配结果'}
      </div>
    </>
  )
}
function Gallery({ year }: { year: number }) {
  const [mark, setMark] = useState(periodEmblem(year))
  return (
    <>
      <div className={styles.showcase} aria-live="polite" style={css({ '--accent': polityColors[mark] })}>
        <Emblem name={mark} size={112} />
        <strong>
          {mark} · {emblems[mark].motif}
        </strong>
        <a href={emblemSrc(mark)} download={'山河纪-' + mark + '.svg'}>
          下载 SVG
        </a>
      </div>
      <div className={styles.emblemGrid}>
        {Object.keys(emblems).map((name) => (
          <button
            key={name}
            data-name={name}
            style={css({ '--accent': polityColors[name] })}
            aria-pressed={name === mark}
            title={name + ' · ' + emblems[name].motif}
            onClick={() => setMark(name)}
          >
            <Emblem name={name} size={34} />
            {name === '中华人民共和国' ? '新中国' : name}
          </button>
        ))}
      </div>
    </>
  )
}
export type Panel = { title: string; choices?: Era[] }
export function Panels({
  panel,
  store,
  atlas,
  close,
}: {
  panel: Panel
  store: AtlasStore
  atlas: Atlas
  close: () => void
}) {
  const year = store.getState().year,
    era = periodAt(year),
    { title, choices } = panel
  const go: Go = (year, detail) => {
    close()
    store.go(year, false, detail)
  }
  const events = atlas.events.filter(([y]) => periodAt(y) === era).sort((a, b) => a[0] - b[0])
  const current = events.findLastIndex(([y]) => y <= year)
  return (
    <Dialog title={title} close={close}>
      {title === '搜索' ? (
        <Search atlas={atlas} go={go} />
      ) : title === '历代徽记' ? (
        <Gallery year={year} />
      ) : title === '地图说明' ? (
        <Help />
      ) : title.endsWith('大事记') ? (
        events.map(([y, t, site, x, ypos], i) => (
          <button
            key={i}
            className={styles.result + (i === current ? ' ' + styles.active : '')}
            onClick={() => go(y, { title: pretty(y) + ' ' + site, lines: [t], xy: [x, ypos], center: true })}
          >
            <b>{pretty(y)}</b>
            <span>{t}</span>
            <small />
          </button>
        ))
      ) : (
        choices?.map((e) => (
          <button
            key={e.i}
            style={css({ '--accent': polityColors[periodEmblem(e.focus)] })}
            className={styles.result + ' ' + styles.eraResult + (e === era ? ' ' + styles.active : '')}
            onClick={() => go(e.focus)}
          >
            <Emblem name={periodEmblem(e.focus)} size={30} />
            <span>{e.name}</span>
            <small>{range(e)}</small>
          </button>
        ))
      )}
    </Dialog>
  )
}
function Help() {
  return (
    <>
      <h3>操作</h3>
      <p>
        拖动时间轴预览疆域阶段，点年份标签按阶段跳转。点击政权查看详情。点地图右侧的图层按钮可开启都城、城邑和地形。滚轮或双指缩放。
      </p>
      <p>从顶部进入“世系”，沿年代查看历代君主与亲缘。</p>
      <p>← → 逐年切换　聚焦时间轴后用 Page Up / Page Down 切换阶段　空格播放或暂停　Home / End 跳至首尾</p>
      <h3>跨朝代对比</h3>
      <p>
        在时间轴旁点“对比”固定当前选中的政权。未选中时默认固定列表首项。拖动或播放时间轴改变当前年份，蓝色菱形标出参照年。点击左上角的政权可更改年份与政权，选择叠加查看金色重合区域，或切换分屏拖动中线。按
        Esc 结束对比，保留当前年份。
      </p>
      <h3>立体疆域</h3>
      <p>点击疆域后可拖动旋转，点选柱子查看原数、户数和出处。按 Esc 返回。</p>
      <p>
        人口和兵力各取该政权最接近地图年份的记录，柱下标明年代。登记人口可能有漏计，兵力可能只涵盖特定军种或战役。柱高按人数平方根缩放。
      </p>
      <p>
        地势采用现代高程，山地起伏经过夸张处理。点选地表可查看近似海拔。代表城市优先标注当时的都城和重要城市，点选名称可查看详情。
      </p>
      <h3>年代与疆界</h3>
      <p>时间轴按时期分段，宽度不代表时长。疆域按阶段更新。前841年以前为推定年代。</p>
      <p>
        前403年以前的虚线表示推测范围，之后可表示都护府等区域。1949年沿用上一阶段轮廓，不表示当日实控范围。
      </p>
      <h3>来源</h3>
      <p>
        改编自{' '}
        <a href="https://github.com/DeanChensj/jiangshan-map" target="_blank">
          江山时序
        </a>{' '}
        © 2026 DeanChensj（<a href="assets/LICENSE">GPL-3.0</a>）。底图来自{' '}
        <a href="https://www.naturalearthdata.com/" target="_blank">
          Natural Earth
        </a>
        。
        <a href="SOURCES.md" target="_blank">
          数据说明
        </a>
      </p>
    </>
  )
}

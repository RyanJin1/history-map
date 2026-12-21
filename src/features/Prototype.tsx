import { useLayoutEffect, useState, type RefObject } from 'react'
import { periodAt, eras, pretty } from '../domain/calendar'
import type { Atlas } from '../domain/types'
import type { AtlasStore } from '../state/atlas'
import type { Engine } from '../engine/types'
import styles from './Prototype.module.css'
export function Prototype({
  atlas,
  store,
  year,
  engine,
}: {
  atlas: Atlas
  store: AtlasStore
  year: number
  engine: RefObject<Engine | null>
}) {
  const [i, set] = useState(() => 'ABC'.indexOf(new URLSearchParams(location.search).get('variant')!))
  const era = periodAt(year)
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return
      e.stopImmediatePropagation()
      e.preventDefault()
      set((i + (e.key === 'ArrowRight' ? 1 : 2)) % 3)
    }
    const variant = 'ABC'[i],
      url = new URL(location.href)
    url.searchParams.set('variant', variant)
    url.searchParams.set('year', String(store.getState().year))
    history.replaceState(null, '', url)
    const layout = styles['variant' + variant]
    if (layout) document.body.classList.add(layout)
    window.addEventListener('keydown', key, true)
    engine.current?.resize()
    engine.current?.home()
    return () => {
      if (layout) document.body.classList.remove(layout)
      window.removeEventListener('keydown', key, true)
    }
  }, [i, store, engine])
  return (
    <>
      <div id="prototypeBar" className={styles.bar}>
        <button onClick={() => set((i + 2) % 3)}>←</button>
        {'ABC'[i]} · {['地图', '大事记侧栏', '纵向索引'][i]}
        <button onClick={() => set((i + 1) % 3)}>→</button>
      </div>
      <div id="alternate" className={styles.alternate}>
        {i === 1 ? (
          <>
            <h2>{era.name} · 大事记</h2>
            {atlas.events
              .filter((e) => periodAt(e[0]) === era)
              .map(([y, t], j) => (
                <button key={j} onClick={() => store.go(y)}>
                  <b>{pretty(y)}</b>
                  {t}
                </button>
              ))}
          </>
        ) : (
          i === 2 &&
          eras.map((e) => (
            <button key={e.i} className={e === era ? styles.active : ''} onClick={() => store.go(e.focus)}>
              {e.name}
            </button>
          ))
        )}
      </div>
    </>
  )
}

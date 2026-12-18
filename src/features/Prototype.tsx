import { useLayoutEffect, useState, type RefObject } from 'react'
import { periodAt, eras, pretty } from '../domain/calendar'
import type { Atlas } from '../domain/types'
import type { AtlasStore } from '../state/atlas'
import type { Engine } from '../engine/types'
const styles = `
#prototypeBar{position:fixed;display:flex;align-items:center;bottom:2px;left:50%;transform:translateX(-50%);background:var(--paper);border:1px solid var(--rim);color:var(--ink);border-radius:18px;z-index:8;font-size:12px;box-shadow:0 2px 6px #0003;white-space:nowrap}
#prototypeBar button{color:#fff;width:34px;height:26px;font-size:19px}
#alternate{display:none}
@media(min-width:1000px){
  .variantB #alternate,.variantC #alternate{display:flex;position:absolute;top:var(--head);bottom:0;flex-direction:column;background:var(--paper);padding:16px;overflow:auto;width:278px;right:0;box-shadow:0 1px 8px #0002}
  .variantB #card,.variantC #card{display:none}
  .variantB main{right:278px}
  .variantB footer{right:calc(278px + var(--gap))}
  .variantB #alternate h2{font:30px Brush;margin:8px}
  .variantB #alternate button{justify-content:start;margin-top:10px;text-align:left;line-height:1.7}
  .variantB #alternate b{color:var(--red);flex:none}
  .variantC #alternate{width:185px;left:0;right:auto}
  .variantC #alternate button{font:16px var(--serif);padding:10px 0}
  .variantC #alternate button.active{color:var(--red);box-shadow:inset 0 0 0 1px var(--line);background:var(--wash)}
  .variantC main{left:185px;top:calc(var(--head) + 95px)}
  .variantC #bands{display:none}
  .variantC footer{left:185px;right:0;top:var(--head);bottom:auto;height:95px;border-radius:0}
  .variantC .tools{bottom:68px}
  .variantC #legend,.variantC .credit{bottom:24px}
}`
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
    document.body.classList.add('variant' + variant)
    window.addEventListener('keydown', key, true)
    engine.current?.resize()
    engine.current?.home()
    return () => {
      document.body.classList.remove('variant' + variant)
      window.removeEventListener('keydown', key, true)
    }
  }, [i, store, engine])
  return (
    <>
      <style>{styles}</style>
      <div id="prototypeBar">
        <button onClick={() => set((i + 2) % 3)}>←</button>
        {'ABC'[i]} · {['地图', '大事记侧栏', '纵向索引'][i]}
        <button onClick={() => set((i + 1) % 3)}>→</button>
      </div>
      <div id="alternate">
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
            <button key={e.i} className={e === era ? 'active' : ''} onClick={() => store.go(e.focus)}>
              {e.name}
            </button>
          ))
        )}
      </div>
    </>
  )
}

'use client'
import styles from './AtlasClient.module.css'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { loadAtlas, type MapData } from '../data/loader'
import { createAtlasStore, syncLocation } from '../state/atlas'
import { periodAt, yearIndex, fromIndex } from '../domain/calendar'
import { phaseAt, areasAt, currentCities } from '../domain/history'
import { MapDetail } from './MapDetail'
import type { Engine, MapControls, Focus } from '../engine/types'
import { MapCanvas } from './MapCanvas'
import { Comparison, useComparison } from './Comparison'
import { Timeline } from './Timeline'
import { PeriodCard } from './PeriodCard'
import { Compass } from './Compass'
import { Panels, type Panel } from './Panels'
import { Menu, type MenuName } from './Menu'
import { Prototype } from './Prototype'
import { Icon } from './ui'
import { StellarLink } from './StellarLink'
import { Insights } from '../insights/Insights'

export default function AtlasClient() {
  const [data, setData] = useState<MapData>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    loadAtlas().then(
      (d) => {
        if (live) setData(d)
      },
      () => {
        if (live) setError(true)
      },
    )
    return () => {
      live = false
    }
  }, [])
  if (error) return <button onClick={() => location.reload()}>地图加载失败，点击重试</button>
  return data ? <Atlas data={data} /> : <main aria-label="山河纪 · 中国历代疆域图" aria-busy="true" />
}

const compact = () => innerWidth <= 760 || innerHeight <= 630
function Atlas({ data }: { data: MapData }) {
  const { atlas } = data
  const [store] = useState(() => createAtlasStore(atlas, new URLSearchParams(location.search)))
  const { year, layers, comparing, detail } = useStore(store)
  const comparison = useComparison(atlas, store)
  const engine = useRef<Engine | null>(null)
  const [controls, onControls] = useState<MapControls>({
    zoom: 1,
    kilometres: 0,
    scaleWidth: 0,
    dividerHeight: 0,
    handle: 0,
  })
  const [focus, onFocus] = useState<Focus | null>(null)
  const [folded, setFolded] = useState(compact)
  const [hovered, onHover] = useState<number | null>(null)
  const [menu, setMenu] = useState<MenuName | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [insights, setInsights] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const era = periodAt(year),
    phase = phaseAt(atlas, year)
  const areas = useMemo(() => areasAt(atlas, year, phase, era), [atlas, phase, era, year])
  const cities = useMemo(() => currentCities(atlas, phase, year), [atlas, phase, year])
  const picking = !!comparison?.picking
  const mapLayers = useMemo(
    () => (comparing && !layers.政权疆域 ? { ...layers, 政权疆域: true } : layers),
    [layers, comparing],
  )
  const scene = useMemo(
    () => ({
      year,
      era,
      phase,
      areas,
      cities,
      layers: mapLayers,
      folded,
      detail,
      picking,
      comparison: picking ? null : comparison,
    }),
    [year, era, phase, areas, cities, mapLayers, folded, detail, comparison, picking],
  )
  const selected = detail && 'id' in detail ? detail.id : undefined
  const variant =
    ['localhost', '127.0.0.1'].includes(location.hostname) &&
    /^[ABC]$/.test(new URLSearchParams(location.search).get('variant') ?? '')
  function open(title: string, choices?: Panel['choices']) {
    store.setState({ detail: null, playing: false })
    setMenu(null)
    setPanel({ title, choices })
  }
  function toggle(name: MenuName) {
    setMenu((cur) => (cur === name ? null : name))
  }
  function changeMode(on: boolean) {
    setMenu(null)
    if (on) store.startComparison()
    else store.endComparison()
  }
  useEffect(() => syncLocation(store, atlas), [store, atlas])
  const previous = useRef(false)
  useLayoutEffect(() => {
    if (previous.current || comparing)
      document.getElementById(comparing ? 'scrub' : 'compare')?.focus({ preventScroll: true })
    previous.current = comparing
  }, [comparing, store])
  useEffect(() => {
    const events = new AbortController(),
      options = { signal: events.signal }
    let small = compact()
    window.addEventListener(
      'resize',
      () => {
        if (small !== compact()) {
          small = compact()
          setFolded(small)
        }
        setMenu(null)
        store.setState({ detail: null })
      },
      options,
    )
    document.addEventListener(
      'pointerdown',
      (e) => {
        const el = e.target as Element
        if (!el.closest('#menu,#layers,#speed')) setMenu(null)
        if (store.getState().detail && !el.closest('#popup,#map,#list button,#compare'))
          store.setState({ detail: null })
      },
      options,
    )
    document.addEventListener('fullscreenchange', () => setFullscreen(!!document.fullscreenElement), options)
    window.addEventListener(
      'keydown',
      (e) => {
        if (document.querySelector('dialog[open]') || (e.target as Element)?.closest?.('dialog')) return
        if ((e.target as Element)?.closest('input,select,textarea')) return
        const { year, comparing } = store.getState()
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault()
          open('搜索')
          return
        }
        if (e.defaultPrevented) return
        if (comparing && e.key === 'Escape' && !document.getElementById('menu')) {
          changeMode(false)
          return
        }
        if (e.key === 'Escape') {
          store.setState({ detail: null })
          const owner = document.getElementById('menu')?.dataset.owner
          if (owner) document.getElementById(owner)?.focus()
          setMenu(null)
          document.body.classList.remove('expanded')
          setFullscreen(!!document.fullscreenElement)
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          store.go(fromIndex(yearIndex(year) + (e.key === 'ArrowLeft' ? -1 : 1)))
        }
        if (e.key === 'Home') store.go(-2070)
        if (e.key === 'End') store.go(1949)
        if (
          e.code === 'Space' &&
          (!(e.target as Element).closest('button') || (e.target as Element).closest('#play'))
        ) {
          e.preventDefault()
          store.play()
        }
      },
      options,
    )
    return () => {
      events.abort()
      document.body.classList.remove('expanded')
    }
  }, [store])
  async function toggleFull() {
    if (document.fullscreenElement) return document.exitFullscreen()
    if (document.fullscreenEnabled && !fullscreen) {
      try {
        await document.documentElement.requestFullscreen()
        return
      } catch {
        /* Browser may only permit in-page expansion. */
      }
    }
    setFullscreen(document.body.classList.toggle('expanded'))
  }
  const fullTitle = fullscreen ? '退出全屏' : '全屏',
    homeTitle = comparing ? '回到对比全图' : '回到本时期全图'
  const showLegend = layers.都城 || layers.城邑
  return (
    <div className={comparing ? styles.comparing : ''}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <img src="seal.svg" width="40" height="40" alt="" />
          山河纪
        </div>
        <nav className={styles.nav}>
          <button
            id="search"
            className={styles.search}
            title="搜索朝代、年份或城邑"
            aria-label="搜索朝代、年份或城邑"
            onClick={() => open('搜索')}
          >
            <Icon name="search" />
            <span>搜索</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            id="insights"
            title="山河洞察"
            aria-label="山河洞察"
            aria-haspopup="dialog"
            onClick={() => {
              store.setState({ playing: false, detail: null })
              setMenu(null)
              setInsights(true)
            }}
          >
            <Icon name="insights" />
            <span>洞察</span>
          </button>
          <StellarLink store={store} />
          <i />
          <button
            id="help"
            className={styles.help}
            title="地图说明"
            aria-label="地图说明"
            onClick={() => open('地图说明')}
          >
            <Icon name="help" />
          </button>
          <button
            id="fullscreen"
            className={styles.fullscreen}
            title={fullTitle}
            aria-label={fullTitle}
            onClick={toggleFull}
          >
            <Icon name={fullscreen ? 'exit' : 'full'} />
          </button>
        </nav>
      </header>
      <main className={styles.main + (selected != null ? ' ' + styles.inspecting : '')}>
        <MapCanvas
          data={data}
          store={store}
          engine={engine}
          scene={scene}
          onControls={onControls}
          onFocus={onFocus}
          onHover={onHover}
        />
        <PeriodCard
          year={year}
          phase={phase}
          areas={areas}
          cities={cities}
          hovered={hovered}
          active={selected}
          folded={folded}
          toggle={() => setFolded(!folded)}
          preview={(id) => engine.current?.preview(id)}
          open={open}
          select={(id) => {
            engine.current?.home()
            if (innerWidth <= 760) setFolded(true)
            store.setState({ playing: false, detail: { id } })
          }}
        />
        <Compass />
        <div id="tools" className={styles.tools} role="group" aria-label="地图工具">
          <button
            id="layers"
            className="paper"
            aria-controls="menu"
            aria-expanded={menu === 'layers'}
            title="图层"
            aria-label="图层"
            onClick={() => toggle('layers')}
          >
            <Icon name="layers" />
          </button>
          <div className="paper">
            <button
              id="plus"
              disabled={controls.zoom >= 10}
              title="放大"
              aria-label="放大"
              onClick={() => engine.current?.zoom(1.32)}
            >
              <Icon name="plus" />
            </button>
            <button
              id="minus"
              className={styles.minus}
              disabled={controls.zoom <= 0.65}
              title="缩小"
              aria-label="缩小"
              onClick={() => engine.current?.zoom(1 / 1.32)}
            >
              <Icon name="minus" />
            </button>
          </div>
          <button
            className="paper"
            id="home"
            title={homeTitle}
            aria-label={homeTitle}
            onClick={() => {
              store.setState({ detail: null })
              engine.current?.home()
            }}
          >
            <Icon name="home" />
          </button>
        </div>
        <div id="legend" className={styles.legend + (showLegend ? '' : ' ' + styles.scaleOnly)}>
          <span id="capitalKey" className={styles.capitalKey} hidden={!layers.都城}>
            <b>
              <Icon name="capital" size={16} />
            </b>
            都城
          </span>
          <span id="cityKey" className={styles.cityKey} hidden={!layers.城邑}>
            <em />
            城邑
          </span>
          <i hidden={!showLegend} />
          <span id="scale" className={styles.scale} style={{ width: controls.scaleWidth }}>
            {controls.kilometres} 公里
          </span>
        </div>
        <div id="credit" className={styles.credit}>
          <span>{year < -403 ? '推测范围' : year === 1949 ? '沿用1948年轮廓' : '疆域示意'}</span> ·{' '}
          <a
            href="https://github.com/DeanChensj/jiangshan-map"
            title="数据来源：江山时序"
            target="_blank"
            rel="noopener"
          >
            江山时序
          </a>
        </div>
        {scene.detail && focus && (
          <MapDetail
            focus={focus}
            scene={scene}
            atlas={atlas}
            close={() => store.setState({ detail: null })}
          />
        )}
        {comparison && (
          <Comparison
            controls={controls}
            previewSplit={(value) => engine.current?.previewSplit(value)}
            scene={comparison}
            atlas={atlas}
            store={store}
          />
        )}
      </main>
      <Timeline
        atlas={atlas}
        toggleCompare={() => changeMode(!comparing)}
        store={store}
        menu={menu === 'speed'}
        toggleSpeed={() => toggle('speed')}
        pick={open}
        onScrub={(v) => engine.current?.setScrubbing(v)}
      />
      {menu && <Menu name={menu} store={store} close={() => setMenu(null)} />}
      {panel && <Panels panel={panel} store={store} atlas={atlas} close={() => setPanel(null)} />}
      {insights && (
        <Insights
          data={data}
          year={year}
          close={() => setInsights(false)}
          jump={(y) => {
            store.go(y)
            setInsights(false)
          }}
        />
      )}
      {variant && <Prototype store={store} year={year} engine={engine} atlas={atlas} />}
    </div>
  )
}

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createEngine } from '../engine/map'
import type { MapData } from '../data/loader'
import type { AtlasStore } from '../state/atlas'
import { modernPlace, type City } from '../domain/types'
import type { Engine, Scene } from '../engine/types'

export function MapCanvas({
  data,
  store,
  engine,
  scene,
  onHover,
}: {
  data: MapData
  store: AtlasStore
  engine: RefObject<Engine | null>
  scene: Scene
  onHover: (id: number | null) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const instance = createEngine(canvas.current!, data, {
      onSelect: (id: number) => store.setState({ playing: false, detail: { id } }),
      onCity: (c: City) =>
        store.setState({
          playing: false,
          detail: { title: c.name, lines: [modernPlace(c), c.info].filter(Boolean), xy: c.xy },
        }),
      clearPopup: () => {
        if (store.getState().detail) store.setState({ detail: null })
      },
      onHover,
    })
    engine.current = instance
    const resize = () => instance.resize()
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      instance.destroy()
      engine.current = null
    }
  }, [data, engine, store, onHover])
  useLayoutEffect(() => {
    engine.current!.update(scene)
  }, [scene, engine])
  return (
    <>
      <canvas
        ref={canvas}
        id="map"
        aria-label={
          scene.comparison
            ? '疆域对比地图，拖动平移，滚轮缩放'
            : '中国历代疆域图，可拖动平移、滚动缩放，点选政权或城邑'
        }
      />
      <canvas id="borderLight" aria-hidden hidden />
      <canvas id="areaPreview" aria-hidden />
      <canvas id="aura" aria-hidden hidden />
    </>
  )
}

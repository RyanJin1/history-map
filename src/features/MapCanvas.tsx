import styles from './MapCanvas.module.css'
import { mapHost } from './mapHost'
import { bindGestures } from './mapGestures'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createEngine } from '../engine/map'
import type { MapData } from '../data/loader'
import type { AtlasStore } from '../state/atlas'
import { modernPlace, type City } from '../domain/types'
import type { Engine, Scene, MapHost } from '../engine/types'

export function MapCanvas({
  data,
  store,
  engine,
  scene,
  onControls,
  onFocus,
  onHover,
}: {
  data: MapData
  store: AtlasStore
  engine: RefObject<Engine | null>
  scene: Scene
  onControls: MapHost['onControls']
  onFocus: MapHost['onFocus']
  onHover: (id: number | null) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const glow = useRef<HTMLCanvasElement>(null),
    preview = useRef<HTMLCanvasElement>(null),
    aura = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const surfaces = {
      canvas: canvas.current!,
      glow: glow.current!,
      preview: preview.current!,
      aura: aura.current!,
    }
    const instance = createEngine(surfaces, data, mapHost(surfaces, onControls, onFocus), {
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
    const unbind = bindGestures(surfaces.canvas, instance.gestures)
    engine.current = instance
    const resize = () => instance.resize()
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      unbind()
      instance.destroy()
      engine.current = null
    }
  }, [data, engine, store, onHover, onFocus, onControls])
  useLayoutEffect(() => {
    engine.current!.update(scene)
  }, [scene, engine])
  return (
    <>
      <canvas
        ref={canvas}
        id="map"
        className={styles.map}
        aria-label={
          scene.comparison
            ? '疆域对比地图，拖动平移，滚轮缩放'
            : '中国历代疆域图，可拖动平移、滚动缩放，点选政权或城邑'
        }
      />
      <canvas ref={glow} id="borderLight" className={styles.borderLight} aria-hidden hidden />
      <canvas ref={preview} id="areaPreview" className={styles.areaPreview} aria-hidden />
      <canvas ref={aura} id="aura" className={styles.aura} aria-hidden hidden />
    </>
  )
}

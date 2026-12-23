import { useLayoutEffect, useRef } from 'react'
import { clamp } from '../domain/types'
import { bindGestures } from '../features/mapGestures'
import { Icon } from '../features/ui'
import { advanceScroll, settleMs, type LayerScroll } from './layerScroll'
import { hitLayer, initialOrbit, createStack } from './strata'
import type { Layer, Site } from './model'
import styles from './Insights.module.css'

type Props = {
  layers: Layer[]
  active: number
  site: Site
  slices: boolean
  choose: (i: number) => void
}

export function Stack({ layers, active, site, slices, choose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const goal = useRef({ ...initialOrbit })
  const target = useRef(active)
  const redraw = useRef(() => {})
  useLayoutEffect(() => {
    target.current = active
    redraw.current()
  }, [active])
  useLayoutEffect(() => {
    const node = canvas.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const start = performance.now()
    const render = createStack(node, layers, site.xy, slices)
    const orbit = { ...goal.current }
    let targets: ReturnType<typeof render> = [],
      frame = 0,
      last = start,
      focus = target.current,
      hover = -1
    let scroll: LayerScroll | undefined
    let settle: number | undefined
    function stopScroll() {
      window.clearTimeout(settle)
      scroll = undefined
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function draw(now: number) {
      frame = 0
      const t = motion.matches ? 1 : clamp((now - start) / 780, 0, 1)
      const blend = motion.matches ? 1 : 1 - Math.exp(-clamp(now - last, 1, 50) / 92)
      last = now
      function ease(a: number, b: number, weight = blend) {
        if (Math.abs(a - b) < 0.001 || weight === 1) return b
        schedule()
        return a + (b - a) * weight
      }
      focus =
        scroll && !motion.matches
          ? ease(focus, scroll.position, 1 - (1 - blend) ** 2)
          : ease(focus, target.current)
      orbit.yaw = ease(orbit.yaw, goal.current.yaw)
      orbit.tilt = ease(orbit.tilt, goal.current.tilt)
      orbit.zoom = ease(orbit.zoom, goal.current.zoom)
      targets = render(target.current, focus, hover, orbit, 1 - (1 - t) ** 3)
      if (t < 1) schedule()
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(node)
    redraw.current = () => {
      if (scroll?.index !== target.current) stopScroll()
      hover = -1
      schedule()
    }
    schedule()
    function highlight(index: number) {
      if (index === hover) return
      hover = index
      schedule()
    }
    const unbind = bindGestures(
      node,
      {
        pan(dx, dy) {
          stopScroll()
          goal.current.yaw += dx * 0.006
          goal.current.tilt = clamp(goal.current.tilt + dy * 0.003, 0.155, 0.86)
          schedule()
        },
        zoom(f) {
          stopScroll()
          goal.current.zoom = clamp(goal.current.zoom * f, 0.6, 2.4)
          schedule()
        },
        select(x, y) {
          stopScroll()
          const hit = hitLayer(node, targets, x, y)
          if (hit != null) choose(hit)
          schedule()
        },
        hover(x, y) {
          const hit = hitLayer(node, targets, x, y)
          node.style.cursor = hit != null ? 'pointer' : 'grab'
          highlight(hit ?? -1)
        },
        leave() {
          highlight(-1)
        },
      },
      (e) => {
        if (!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
        scroll = advanceScroll(scroll, e, target.current, layers.length - 1)
        hover = -1
        if (scroll.index !== target.current) {
          // Several wheel events can arrive before React commits the selection.
          target.current = scroll.index
          choose(scroll.index)
        }
        window.clearTimeout(settle)
        settle = window.setTimeout(() => {
          scroll = undefined
          schedule()
        }, settleMs)
        schedule()
      },
    )
    return () => {
      stopScroll()
      observer.disconnect()
      unbind()
      cancelAnimationFrame(frame)
    }
  }, [layers, site, slices, choose])
  return (
    <>
      <canvas
        ref={canvas}
        className={styles.canvas}
        aria-label="历史地层，左右旋转，上下换层，加减缩放"
        tabIndex={0}
        onDoubleClick={() => {
          goal.current.zoom = goal.current.zoom > 1.1 ? 1 : 1.65
          redraw.current()
        }}
        onKeyDown={(e) => {
          const v = goal.current
          switch (e.key) {
            case 'ArrowRight':
              v.yaw += 0.15
              break
            case 'ArrowLeft':
              v.yaw -= 0.15
              break
            case 'ArrowUp':
              choose(Math.min(layers.length - 1, active + 1))
              break
            case 'ArrowDown':
              choose(Math.max(0, active - 1))
              break
            case '+':
            case '=':
              v.zoom = Math.min(2.4, v.zoom * 1.2)
              break
            case '-':
              v.zoom = Math.max(0.6, v.zoom / 1.2)
              break
            default:
              return
          }
          e.preventDefault()
          redraw.current()
        }}
      />
      <button
        className={styles.reset}
        aria-label="地层复位"
        title="地层复位"
        onClick={() => {
          goal.current = { ...initialOrbit }
          redraw.current()
        }}
      >
        <Icon name="home" />
      </button>
    </>
  )
}

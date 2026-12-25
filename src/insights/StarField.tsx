import { useLayoutEffect, useRef, useState } from 'react'
import type { Size, Layout } from './stellarLayout'
import { links } from './chronicle'
import { relationArc, starStyle } from './stellarObjects'
import { fade } from './galaxy'
import type { createScene } from './stellarScene'
import { marks, type trace } from './starMeaning'
import { galaxyDust } from './galaxyDust'
import { nebula } from './nebula'
import styles from './Stellar.module.css'

function surface(canvas: HTMLCanvasElement, { w, h }: Size) {
  const dpi = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * dpi) || canvas.height !== Math.round(h * dpi)) {
    canvas.width = Math.round(w * dpi)
    canvas.height = Math.round(h * dpi)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpi, 0, 0, dpi, 0, 0)
  return ctx
}

function backdrop(canvas: HTMLCanvasElement, size: Size) {
  const ctx = surface(canvas, size)
  const { w, h } = size
  let seed = 977
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  ctx.fillStyle = '#060709'
  ctx.fillRect(0, 0, w, h)
  function fog(x: number, y: number, radius: number, color: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    ctx.fillStyle = g
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  fog(w * 0.25, h * 0.55, w * 0.45, '#75312522')
  fog(w * 0.78, h * 0.5, w * 0.39, '#21485424')
  for (let i = 0; i < (w * h) / 95; i++) {
    const x = w * random(),
      y = h * random()
    const power = random() ** 10,
      r = 0.4 + power * 1.1
    ctx.fillStyle = i % 3 ? '#f6dfc5' : '#bbd6e5'
    ctx.globalAlpha = 0.11 + power * 0.57
    ctx.fillRect(x, y, r, r)
    if (power > 0.96) fog(x, y, 4, '#ffc98f6c')
  }
  ctx.globalAlpha = 1
}

type Family = ReturnType<typeof trace>

function paint(
  ctx: CanvasRenderingContext2D,
  size: Size,
  layout: Layout,
  family?: Family,
  elapsed = Infinity,
  gpu = false,
) {
  const { w, h } = size
  const { visible, detail, expansion } = layout
  ctx.clearRect(0, 0, w, h)
  // The 3D volume supplies its own mist. Only add the detailed court
  // texture when zooming in, or when rendering the software fallback.
  if (!family && (!gpu || expansion > 0 || layout.space.angle < 0.16)) nebula(ctx, size, layout)
  const reveal = (hop: number) => Math.max(0, Math.min(1, (elapsed - (hop - 1) * 175) / 230))
  ctx.lineCap = 'round'
  const edges = family ? family.paths.keys() : gpu ? [] : links
  for (const e of edges) {
    const arc = relationArc(layout, e, !!family)
    if (!arc) continue
    const { curve, color, opacity } = arc
    const a = layout.space.project(curve.v0),
      control = layout.space.project(curve.v1),
      b = layout.space.project(curve.v2)
    ctx.strokeStyle = color
    ctx.setLineDash(arc.dash)
    ctx.beginPath()
    ctx.moveTo(a.px, a.py)
    ctx.quadraticCurveTo(control.px, control.py, b.px, b.py)
    const hop = family?.paths.get(e)
    if (hop) {
      ctx.globalAlpha = reveal(hop) * (arc.crown ? 0.26 : 0.15)
      ctx.lineWidth = 5
      ctx.stroke()
    }
    ctx.globalAlpha = hop ? reveal(hop) * (1.12 - hop * 0.12) : opacity
    ctx.lineWidth = arc.crown ? (hop ? 2.45 : 1.45) : hop ? 1.9 - hop * 0.22 : detail ? 1.05 : 0.8
    ctx.stroke()
    if (arc.crown && hop && Math.hypot(b.px - a.px, b.py - a.py) > 18) {
      const tip = layout.space.project(curve.getPoint(0.59))
      const back = layout.space.project(curve.getPoint(0.54))
      ctx.save()
      ctx.translate(tip.px, tip.py)
      ctx.rotate(Math.atan2(tip.py - back.py, tip.px - back.px))
      ctx.fillStyle = '#ffda77'
      ctx.beginPath()
      ctx.moveTo(6, 0)
      ctx.lineTo(-5, -5)
      ctx.lineTo(-3, 0)
      ctx.lineTo(-5, 5)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.setLineDash([])
  if (!family)
    for (const { anchor, left, top, width, height, color } of layout.labels) {
      if (!anchor) continue
      const x = left + width / 2,
        y = anchor.py > top + height ? top + height : top
      ctx.globalAlpha = 0.46 * fade(0, 0.28, layout.space.angle)
      ctx.strokeStyle = color
      ctx.lineWidth = 0.75
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(anchor.px, anchor.py)
      ctx.stroke()
    }
  // A fine leader keeps displaced labels anchored in dense families.
  for (const { s, left, top, width, height } of layout.names) {
    const hop = family?.hops.get(s.person)
    if (family && hop === undefined) continue
    const x = Math.max(left, Math.min(s.px, left + width)),
      y = Math.max(top, Math.min(s.py, top + height))
    if (Math.hypot(s.px - x, s.py - y) < 15) continue
    ctx.strokeStyle = s.person.color
    ctx.globalAlpha = reveal(hop ?? 0) * 0.65
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(s.px, s.py)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  for (const s of visible) {
    const { person, px, py, ruler } = s
    const hop = family?.hops.get(person)
    if (family && hop === undefined) continue
    const { radius: r, alpha: brightness } = starStyle(layout, s, !!family)
    const alpha = brightness * reveal(hop ?? 0)
    if (!alpha) continue
    const selected = hop === 0
    const { founder, restored, coup } = marks.get(person)!
    const symbol = family ? 1 : layout.spread
    const glow = (radius: number, color: string, intensity: number) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, radius)
      g.addColorStop(0, color)
      g.addColorStop(0.32, color + '63')
      g.addColorStop(1, color + '00')
      ctx.fillStyle = g
      ctx.globalAlpha = alpha * intensity
      ctx.fillRect(px - radius, py - radius, 2 * radius, 2 * radius)
    }
    const circle = (radius: number) => {
      ctx.beginPath()
      ctx.arc(px, py, radius, 0, 2 * Math.PI)
    }
    if (!family && expansion < 1 && ruler && (founder || (marks.get(person)!.years ?? 0) >= 45)) {
      glow(r * 7, person.color, 0.54 * (1 - expansion))
      ctx.globalAlpha = 0.7 * (1 - expansion)
      const size = r * 4.6
      const g = ctx.createRadialGradient(px, py, 0, px, py, size)
      g.addColorStop(0, '#fffbea')
      g.addColorStop(1, person.color + '00')
      ctx.fillStyle = g
      ctx.fillRect(px - 0.45, py - size, 0.9, size * 2)
      ctx.fillRect(px - size, py - 0.45, size * 2, 0.9)
    }
    if (coup && symbol) {
      glow(r * 6, '#b42c41', 0.93 * symbol)
      ctx.strokeStyle = '#cb5660'
      ctx.globalAlpha = alpha * symbol
      ctx.lineWidth = 1.3
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const dx = Math.cos((i * Math.PI) / 4),
          dy = Math.sin((i * Math.PI) / 4)
        const radius = r + (i % 2 ? 5 : 9)
        ctx.moveTo(px + dx * r, py + dy * r)
        ctx.lineTo(px + dx * radius, py + dy * radius)
      }
      ctx.stroke()
    }
    if (!gpu) {
      glow(r * (selected ? 7 : 4.8), person.color, family ? 1 : 0.69)
      glow(r * 2, person.color, 1)
      ctx.globalAlpha = alpha
      ctx.fillStyle = ruler ? '#fffaf0' : '#151015'
      circle(r * (ruler ? 0.72 : 0.92))
      ctx.fill()
      if (!ruler) {
        ctx.strokeStyle = selected ? '#fff4db' : person.color
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    if ((founder || restored) && symbol) {
      ctx.strokeStyle = '#ffdfaa'
      ctx.globalAlpha = alpha * 0.93 * symbol
      ctx.lineWidth = 0.9
      circle(r + 2.5)
      ctx.stroke()
      if (restored) {
        circle(r + 5.5)
        ctx.stroke()
      }
    }
    if (selected) {
      ctx.strokeStyle = '#fff4db'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      for (const [x, y] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        ctx.moveTo(px + x * 14, py + y * 14)
        ctx.lineTo(px + x * 19, py + y * 19)
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

export function StarField({ size, layout, family }: { size: Size; layout: Layout; family?: Family }) {
  const volume = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<ReturnType<typeof createScene>>()
  useLayoutEffect(() => {
    const canvas = volume.current!
    let live = true
    let active: ReturnType<typeof createScene> | undefined
    const start = async () => {
      const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
      if (!context) return
      const { createScene } = await import('./stellarScene')
      if (!live || context.isContextLost()) return
      active = createScene(canvas, context)
      setScene(active)
    }
    function lost(e: Event) {
      e.preventDefault()
      setScene(undefined)
      active?.dispose()
      active = undefined
    }
    // Canvas rendering also keeps the projected positions and paths usable
    // while the WebGL bundle loads, or on devices without WebGL2.
    function init() {
      void start().catch(() => {
        if (live) setScene(undefined)
      })
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', init)
    init()
    return () => {
      live = false
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', init)
      active?.dispose()
    }
  }, [])
  const sky = useRef<HTMLCanvasElement>(null)
  const far = useRef<HTMLCanvasElement>(null)
  const river = useRef<HTMLCanvasElement>(null)
  const near = useRef<HTMLCanvasElement>(null)
  const graph = useRef<HTMLCanvasElement>(null)
  const trail = useRef<HTMLCanvasElement>(null)
  const start = useRef(0)
  useLayoutEffect(() => {
    if (size.w && size.h) backdrop(sky.current!, size)
  }, [size])
  useLayoutEffect(() => {
    if (!size.w || !size.h) return
    const haze = (1 - layout.spread) * (1 - fade(0, 0.16, layout.space.angle))
    for (const [layer, plane] of [
      [far, -1],
      [river, 0],
      [near, 1],
    ] as const) {
      const canvas = layer.current!
      if (!haze) {
        if (canvas.width) canvas.width = 0
        continue
      }
      const ctx = surface(canvas, size)
      ctx.clearRect(0, 0, size.w, size.h)
      galaxyDust(ctx, layout.left, layout.scale, layout.top, layout.span, haze, plane)
    }
    scene?.render(size, layout)
    paint(surface(graph.current!, size), size, layout, undefined, Infinity, !!scene)
  }, [size, layout, scene])
  useLayoutEffect(() => {
    start.current = performance.now()
  }, [family])
  useLayoutEffect(() => {
    if (!size.w || !size.h || !family) return
    const ctx = surface(trail.current!, size)
    const motion = matchMedia('(prefers-reduced-motion: no-preference)').matches
    let frame = 0
    const draw = () => {
      const elapsed = motion ? performance.now() - start.current : Infinity
      paint(ctx, size, layout, family, elapsed)
      if (elapsed < 580) frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [size, layout, family])
  return (
    <>
      <canvas className={styles.space + ' ' + styles.sky} ref={sky} aria-hidden />
      {[far, river, near].map((layer, i) => (
        <canvas
          key={i}
          className={styles.space + ' ' + styles.river}
          ref={layer}
          data-plane={i - 1}
          data-dim={!!family}
          aria-hidden
        />
      ))}
      <canvas
        className={styles.space + ' ' + styles.volume}
        ref={volume}
        data-renderer={scene ? 'webgl' : 'canvas'}
        data-dim={!!family}
        aria-hidden
      />
      <canvas className={styles.space} ref={graph} aria-hidden data-dim={!!family} />
      {family && <canvas className={styles.space + ' ' + styles.trail} ref={trail} aria-hidden />}
    </>
  )
}

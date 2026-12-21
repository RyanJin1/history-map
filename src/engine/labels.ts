import { clamp, type Point, type City, type Atlas } from '../domain/types'
import type { MapLayout, Projection, Scene, Region } from './types'
const serif = '"Songti SC","Noto Serif CJK SC",serif'
export type CityHit = { city: City; x: number; y: number; tx: number; ty: number; w: number }
export function drawLabels(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  { view, X, Y }: Projection,
  { width, height, ratio, cardRight, cardBottom }: MapLayout,
  { year, era, phase, layers, cities }: Scene,
  areas: Region[],
) {
  const occupied: number[][] = [],
    hits: CityHit[] = []
  function reserve(x: number, y: number, w: number, h: number, pad = 4) {
    if (x < w / 2 || y < h / 2 || x > width - w / 2 || y > height - h / 2) return false
    if (
      occupied.some(
        (b) => Math.abs(b[0] - x) < (b[2] + w) * 0.5 + pad && Math.abs(b[1] - y) < (b[3] + h) * 0.5 + pad,
      )
    )
      return false
    occupied.push([x, y, w, h])
    return true
  }
  function label(
    str: string,
    x: number,
    y: number,
    font: string,
    color: string,
    halo = '#09080b',
    stroke = 3,
    angle = 0,
  ) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((angle * Math.PI) / 180)
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = stroke
    ctx.strokeStyle = halo
    ctx.fillStyle = color
    if (stroke) ctx.strokeText(str, 0, 0)
    ctx.fillText(str, 0, 0)
    ctx.restore()
  }
  function drawCity(city: City) {
    const x = X(city.xy[0]),
      y = Y(city.xy[1]),
      cap = city.capital
    if (x < -20 || x > width + 20 || y < -20 || y > height + 20) return
    const size = cap ? clamp(view.sx * 0.8, 14, 19) : clamp(view.sx * 0.62, 12, 15)
    const name = city.name,
      w = size * name.length,
      p = cap ? 11 : 7
    let at: Point | undefined
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const tx = x + dx * (p + w / 2),
        ty = y + dy * (p + size / 2)
      if (
        reserve(
          (x + tx + (dx * w) / 2) / 2,
          (y + ty + (dy * size) / 2) / 2,
          w + (dx ? p + 6 : 0),
          size + (dy ? p + 6 : 0),
          cap ? 2 : 6,
        )
      ) {
        at = [tx, ty]
        break
      }
    }
    if (!at) return
    label(
      name,
      ...at,
      (cap ? '600 ' : '500 ') + size + 'px "PingFang SC","Microsoft YaHei",sans-serif',
      cap ? '#ffe5e4' : '#e1d8db',
      '#0b090dda',
      cap ? 3 : 2.6,
    )
    ctx.save()
    if (cap) {
      ctx.shadowBlur = 9 * ratio
      ctx.shadowColor = '#d26571b3'
    }
    ctx.beginPath()
    ctx.arc(x, y, cap ? 8 : 2.8, 0, Math.PI * 2)
    ctx.fillStyle = cap ? '#642630' : '#e2d5d7'
    ctx.fill()
    ctx.strokeStyle = cap ? '#eca2a9' : '#372228'
    ctx.lineWidth = 1.15
    ctx.stroke()
    ctx.restore()
    if (cap) {
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 0.2,
          r = i % 2 ? 2.5 : 6
        ctx.lineTo(x + r * Math.sin(a), y - r * Math.cos(a))
      }
      ctx.fillStyle = '#ffe4e5'
      ctx.fill()
    }
    hits.push({ city, x, y, tx: at[0], ty: at[1], w })
  }
  const s = view.sx
  const big = areas.filter((a) => a.role !== 'protectorate')
  const tri = era.name === '三国'
  const centered = tri && !layers.都城 && !layers.城邑
  function areaLabel(a: Region) {
    const name = (tri ? { 曹魏: '魏', 蜀汉: '蜀', 孙吴: '吴' }[a.name] : null) || a.name.split(/[（ ·]/)[0]
    const latitude = centered ? { 魏: 36.55, 蜀: 29.25, 吴: 26.65 }[name] : null
    const x = X(a.center[0]),
      y = Y(latitude ?? a.center[1])
    const scope = Math.sqrt(a.poly.area) * s
    let size = clamp(
      (scope * 0.26) / Math.sqrt(name.length),
      16,
      name.length === 1 ? 54 : name.length <= 3 ? 38 : 26,
    )
    if (tri && name.length === 1) size = clamp(s * 2.2, 29, 57)
    if (phase.year < -475 && big.length === 1) size = clamp(s * 0.65, 26, 42)
    if (a.role === 'protectorate') {
      size = 16
      if (x < cardRight + name.length * 8 && y < cardBottom + 12) return
    }
    if (scope < 14 && big.length > 3) return
    const w = name.length * size
    if (!reserve(x, y, w, size, 3)) return
    label(name, x, y, size + 'px Brush,' + serif, a.ink, '#090b0dcc', 3)
  }
  if (layers.政权疆域)
    big
      .slice()
      .sort((a, b) => b.poly.area - a.poly.area)
      .forEach(areaLabel)
  if (layers.都城) cities.filter((c) => c.capital).forEach(drawCity)
  if (layers.政权疆域) areas.filter((a) => a.role === 'protectorate').forEach(areaLabel)
  if (layers.城邑)
    cities
      .filter(
        (c) =>
          !c.capital &&
          (c.tier !== 2 || s > 30 || ['蓟', '晋阳', '姑臧', '长沙', '建宁', '彭城', '吴郡'].includes(c.name)),
      )
      .forEach(drawCity)
  if (layers.周边标注) {
    for (let [name, x, y] of phase.neighbors) {
      if (name === '鲜卑' && tri) {
        y = 42
        x = 110
      }
      if (name === '西羌' && tri) {
        x = 97.5
        y = 35.8
      }
      name = name.split('（')[0]
      const size = name.length <= 3 ? 19 : 14
      if (X(x) < cardRight + 50 && Y(y) < cardBottom + 15) continue
      const str = name.split('').join(' ')
      if (reserve(X(x), Y(y), size * str.length * 0.8, size, 16))
        label(str, X(x), Y(y), '600 ' + size + 'px ' + serif, '#aca3a8', '#100d11c9', 3)
    }
    for (const [t, x, y] of [
      ['黄　海', 123.7, 34.8],
      ['东　海', 125.6, 28.7],
      ['南　海', 114.8, 17.9],
      ['渤海', 119.9, 38.65],
      ['日本海', 135, 40],
    ] as const) {
      if (reserve(X(x), Y(y), 70, 28, 5)) label(t, X(x), Y(y), '600 18px ' + serif, '#898994', '#060608c2', 2)
    }
  }
  if (layers.河流湖泊) {
    for (const [t, x, y, rot, kind, from, to] of atlas.labels) {
      if (!['trunk', 'river', 'lake'].includes(kind)) continue
      if ((from && year < from) || (to && year >= to) || (kind !== 'trunk' && s < 32)) continue
      if (reserve(X(x), Y(y), t.length * 13, 16, 6))
        label(t, X(x), Y(y), 'italic 600 13px ' + serif, '#b9b6c0', '#16141ad9', 2.5, rot)
    }
  }

  return hits
}

import { houses } from './chronicle'
import type { Layout, Size } from './stellarLayout'

// Build one translucent, filamented dust texture per page. Tint once per
// court colour so that zooming only needs scaled drawImage calls.
function cloudMask() {
  const canvas = document.createElement('canvas')
  const n = 192
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(n, n)
  let seed = 917
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const field = Float32Array.from({ length: 256 * 256 }, random)
  const smooth = (t: number) => t * t * (3 - 2 * t)
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y)
    const u = smooth(x - i),
      v = smooth(y - j)
    const row = (r: number) => field[r * 256 + i] * (1 - u) + field[r * 256 + i + 1] * u
    return row(j) * (1 - v) + row(j + 1) * v
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const warp = 25 * noise(x / 47, y / 47)
      const f =
        noise(x / 27, (y + warp) / 21) * 0.45 +
        noise(x / 12, (y + warp) / 9) * 0.29 +
        noise(x / 5, y / 4) * 0.16 +
        noise(x / 2, y / 2) * 0.1
      const d = Math.hypot(x - n / 2, y - n / 2) / (n / 2)
      const edge = Math.max(0, 1 - d)
      pixels.data[(y * n + x) * 4 + 3] =
        255 * edge ** 1.7 * Math.max(0, (f - 0.23) * 2.6 + (random() - 0.5) * 0.3)
    }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

let mask: HTMLCanvasElement | undefined
const clouds = new Map<string, HTMLCanvasElement>()
function dust(color: string) {
  if (!clouds.has(color)) {
    mask ??= cloudMask()
    const tint = document.createElement('canvas')
    tint.width = tint.height = mask.width
    const ctx = tint.getContext('2d')!
    ctx.drawImage(mask, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, tint.width, tint.height)
    clouds.set(color, tint)
  }
  return clouds.get(color)!
}

export function nebula(
  ctx: CanvasRenderingContext2D,
  { w, h }: Size,
  { coords, scale, expansion, spread }: Layout,
) {
  const wide = Math.min(scale / 90, 1)
  const radius = Math.min(54 + wide * 105, h * 0.3, w * 0.09 + wide * 115)
  const density = Math.min(1, 0.48 + scale / 55) * (0.17 + 0.83 * expansion)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const { name, members } of houses) {
    // A diffuse stroke keeps the court's profile continuous when family
    // lines skip reigns, or when the view is too wide to resolve the stars.
    if (spread && members[0].fortune) {
      const first = coords.get(members[0].person)!
      const last = coords.get(members[members.length - 1].person)!
      if (first.px > w + radius || last.px < -radius) continue
      ctx.beginPath()
      ctx.moveTo(first.px, first.py)
      for (let i = 1; i < members.length; i++) {
        const a = coords.get(members[i - 1].person)!
        const b = coords.get(members[i].person)!
        const mid = (a.px + b.px) / 2
        ctx.bezierCurveTo(mid, a.py, mid, b.py, b.px, b.py)
      }
      const tint = ctx.createLinearGradient(first.px, 0, last.px, 0)
      for (const member of members)
        tint.addColorStop((member.x - members[0].x) / (members.at(-1)!.x - members[0].x), member.person.color)
      ctx.strokeStyle = tint
      ctx.lineCap = 'round'
      for (const stroke of [18, 9, 4]) {
        ctx.globalAlpha = 0.052 * density * spread
        ctx.lineWidth = stroke * (0.55 + wide)
        ctx.stroke()
      }
    }
    for (const [i, star] of members.entries()) {
      const { px, py, person, depth, strength } = coords.get(star.person)!
      const t = i / Math.max(1, members.length - 1)
      const widthFactor = name === '清' ? 1.45 - t : name === '元' ? 0.6 + t : name === '唐 · 武周' ? 1.28 : 1
      const r = radius * widthFactor * (1 + strength * 0.12)
      if (px < -r * 2 || px > w + r * 2) continue
      const next = coords.get(members[i + 1]?.person ?? person)!
      const dx = next.px - px,
        dy = next.py - py
      const join = Math.hypot(dx, dy) < r * 1.9 && next.person.crest === person.crest
      const color = dust(person.color)
      ctx.save()
      ctx.translate(px, py)
      ctx.globalAlpha = (name === '秦' ? 0.24 : 0.095) * density * (1 + strength * 0.12)
      ctx.drawImage(color, -r, -r, r * 2, r * 2)
      ctx.rotate(join ? Math.atan2(dy, dx) : depth * 0.72)
      const length = join ? Math.hypot(dx, dy) / 2 : 0
      ctx.globalAlpha = 0.105 * density
      ctx.drawImage(color, -r, -r * 0.43, 2 * (r + length), r * 0.86)
      ctx.restore()
    }
  }
  ctx.restore()
}

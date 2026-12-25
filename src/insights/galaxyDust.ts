import { clamp } from '../domain/types'
import { stars } from './chronicle'
import { fade, ridge, streams, type Plane } from './galaxy'

// Cache one texture per depth plane, with overscan for horizontal parallax.
const width = 2376,
  height = 760,
  margin = 4
const cache = new Map<Plane, HTMLCanvasElement>()
function makeTexture(plane: Plane) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  let seed = 17171 + plane * 239
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const field = Float32Array.from({ length: 256 * 256 }, () => random() - 0.5)
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y)
    const a = i & 255,
      b = (i + 1) & 255,
      c = (j & 255) << 8,
      d = ((j + 1) & 255) << 8
    let u = x - i,
      v = y - j
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    return (
      (field[c + a] * (1 - u) + field[c + b] * u) * (1 - v) + (field[d + a] * (1 - u) + field[d + b] * u) * v
    )
  }
  const img = ctx.createImageData(width, height)
  const density = new Float32Array(width * height)
  for (const stream of streams) {
    if (stream.plane !== plane) continue
    const samples = stars
      .filter((s) => s.ruler && stream.courts.includes(s.person.house))
      .map((s) => {
        const color = parseInt(s.person.color.slice(1), 16)
        return { x: s.x, r: color >> 16, g: (color >> 8) & 255, b: color & 255 }
      })
    const start = stream.path[0][0],
      end = stream.path.at(-1)![0]
    for (let x = 0; x < width; x++) {
      const time = (x / width) * (100 + 2 * margin) - margin
      if (time < start - 1 || time > end + 1) continue
      // Blend nearby samples, including simultaneous accessions, to avoid
      // coloured seams between adjacent reigns at high pixel densities.
      let r = 0,
        g = 0,
        blue = 0,
        total = 0
      for (const sample of samples) {
        const weight = 1 / (1 + ((time - sample.x) / 0.78) ** 4)
        total += weight
        r += sample.r * weight
        g += sample.g * weight
        blue += sample.b * weight
      }
      r /= total
      g /= total
      blue /= total
      const y = ridge(stream, time)
      const v = (50 - y) / 18
      const middle = (height * y) / 100
      const opacity =
        (0.82 + v * 0.115) *
        fade(-1, 1.25, Math.min(time - start, end - time)) *
        fade(-2, 1, time) *
        (1 - fade(98, 103, time))
      const slope = (ridge(stream, time + 0.12) - ridge(stream, time - 0.12)) / 0.24
      const radius =
        (57 + v * 8) *
        (1 + 0.22 * plane) *
        (1 + 0.03 * Math.min(Math.abs(slope), 20)) *
        (1 + noise(x / 86, 5) * 0.6)
      for (
        let y = Math.max(0, Math.floor(middle - radius * 3.3));
        y < Math.min(height, middle + radius * 3.3);
        y++
      ) {
        const i = y * width + x
        const j = i * 4
        const delta = (y - middle) / radius
        const u = x + noise(x / 99, y / 80) * 49
        const warp = noise(x / 82, y / 67) + 0.4 * noise(x / 34, y / 26)
        const z = y - middle + warp * radius * 0.74
        const f =
          noise(u / 98, z / 28) +
          0.61 * noise(u / 42, z / 15) +
          0.37 * noise(u / 16, z / 9) +
          0.23 * noise(u / 6, z / 4) +
          (random() - 0.5) * 0.24
        const dist = Math.abs(delta + warp * 0.76 + f * 0.29)
        const core = 1 / (1 + dist * dist * 14)
        const mist = Math.max(0, 1 - dist * 0.31) ** 3
        const light =
          opacity * (0.215 * mist + 0.15 * core + Math.max(0, 0.56 + f) ** 2 * (0.31 * mist + 0.42 * core))
        density[i] += light
        const pearl = light * light * 62
        img.data[j] += light * r * 0.82 + pearl
        img.data[j + 1] += light * g * 0.82 + pearl
        img.data[j + 2] += light * blue * 0.88 + pearl + mist * opacity * 8
        img.data[j + 3] = 255
      }
    }
  }
  ctx.putImageData(img, 0, 0)
  for (let i = 0; i < width * height * 0.24; i++) {
    const p = Math.floor(random() * density.length)
    if (random() > density[p] * 0.94) continue
    const x = p % width,
      y = Math.floor(p / width),
      power = random() ** 7
    ctx.fillStyle = i % 4 === 0 ? '#bae1ff' : '#ffe6cb'
    ctx.globalAlpha = 0.14 + 0.78 * random()
    const size = (0.55 + power * 1.15) * (1 + plane * 0.22)
    ctx.fillRect(x, y, size, size)
  }
  return canvas
}

export function galaxyDust(
  ctx: CanvasRenderingContext2D,
  left: number,
  scale: number,
  top: number,
  span: number,
  alpha: number,
  plane: Plane,
) {
  if (alpha <= 0 || scale <= 0) return
  if (!cache.has(plane)) cache.set(plane, makeTexture(plane))
  const texture = cache.get(plane)!
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = clamp(alpha, 0, 1)
  ctx.drawImage(texture, left - scale * margin, top, scale * (100 + 2 * margin), span)
  ctx.restore()
}

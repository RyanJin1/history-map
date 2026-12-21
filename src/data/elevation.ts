import { loadAsset } from './loader'
// The grid is packaged as a data URL so the atlas also works from file://.
export type ElevationGrid = { width: number; height: number; metres: Int16Array; smooth: Int16Array }
let gridRequest: Promise<ElevationGrid> | null = null
function loadElevationGrid(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().then(() => {
    const canvas = document.createElement('canvas')
    const { width, height } = img
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')!
    c.drawImage(img, 0, 0)
    const { data } = c.getImageData(0, 0, width, height)
    const metres = new Int16Array(width * height)
    for (let i = 0; i < metres.length; i++) metres[i] = Math.round((data[i * 4] / 255) ** 2 * 8500 - 200)
    const smooth = metres.slice(),
      temp = new Int16Array(metres.length)
    // Blur only the vertical displacement at atlas scale. Sampling still
    // uses the original grid, including narrow valleys and steep ridges.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < smooth.length; i++) {
        const x = i % width
        temp[i] =
          x < 2 || x >= width - 2
            ? smooth[i]
            : (smooth[i - 2] + smooth[i - 1] + smooth[i] + smooth[i + 1] + smooth[i + 2]) / 5
      }
      for (let i = width * 2; i < smooth.length - width * 2; i++) {
        smooth[i] =
          (temp[i - 2 * width] + temp[i - width] + temp[i] + temp[i + width] + temp[i + 2 * width]) / 5
      }
    }
    return { metres, smooth, width, height }
  })
}
export function requestElevation() {
  return (gridRequest ??= loadAsset<string>('assets/height-grid.js')
    .then(loadElevationGrid)
    .catch((error) => {
      gridRequest = null
      throw error
    }))
}

let texture: Promise<HTMLImageElement> | undefined
export function loadTexture() {
  // file:// images need a data URL before canvas pixels can be sampled.
  return (texture ??= (async () => {
    const img = new Image()
    img.src =
      location.protocol === 'file:' ? await loadAsset<string>('offline/texture.js') : 'assets/relief.webp'
    await img.decode()
    return img
  })().catch((error) => {
    texture = undefined
    throw error
  }))
}

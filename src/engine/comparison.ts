import { mapPalette } from '../domain/colors'
import type { Polygon } from '../domain/types'
import type { Side } from '../domain/history'
import type { Projection, MapLayout, PairScene } from './types'
import { fitPair } from './camera'
import type { createTerritories } from './territories'
const comparisonColors = ['#669fe1', '#d46c74', '#e2bb6b']
type DrawSide = Side & { path: Path2D }
export function createComparison(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  { view, X, Y }: Projection,
  drawBase: ReturnType<typeof createTerritories>['drawBase'],
  redraw: () => void,
  pathFor: (p: Polygon) => Path2D,
  size: () => MapLayout,
) {
  // Expand the framing only when a moving border needs more space.
  // Otherwise the fixed reference would jump at every phase change.
  let extent: Polygon['bounds'] | undefined
  const comparison: {
    sides: DrawSide[]
    sheets: HTMLCanvasElement[]
    split: number
    overlay: boolean
    camera: string | null
  } = {
    sides: [],
    sheets: [],
    split: 50,
    overlay: false,
    camera: null,
  }
  function update({ sides, overlay, split }: PairScene) {
    const previous = comparison.sides
    const changed = !previous.length || previous.some((s, i) => s.poly !== sides[i].poly)
    const swapped = previous[0]?.poly === sides[1].poly && previous[1]?.poly === sides[0].poly
    comparison.overlay = overlay
    comparison.split = split
    comparison.sides = sides.map((s) => ({ ...s, path: pathFor(s.poly) }))
    if (changed) comparison.camera = null
    if (changed && !swapped && previous[0]?.poly !== sides[0].poly) centerComparison()
    else if (changed && !swapped && view.z === 1) {
      extent = fitPair(view, comparison.sides, size(), true, extent)
      redraw()
    } else {
      fitComparison()
      redraw()
    }
  }
  function fitComparison() {
    fitPair(view, comparison.sides, size(), false, extent)
  }
  function centerComparison() {
    extent = fitPair(view, comparison.sides, size(), true)
    redraw()
  }
  function comparisonScene(sides: DrawSide[], index: number) {
    const { ratio } = size()
    const sheet = (comparison.sheets[index] ||= document.createElement('canvas'))
    if (sheet.width !== canvas.width) sheet.width = canvas.width
    if (sheet.height !== canvas.height) sheet.height = canvas.height
    const c = sheet.getContext('2d')!
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = 'round'
    const latest = sides.reduce((a, b) => (a.y > b.y ? a : b))
    drawBase(c, sides, latest.stage)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(view.sx, -view.sy)
    function shape({ path, poly, stage }: DrawSide, color: string) {
      const [west, south, east, north] = poly.bounds
      const shade = c.createLinearGradient(west, north, east, south)
      shade.addColorStop(0, color + '55')
      shade.addColorStop(0.54, color + '29')
      shade.addColorStop(1, color + '44')
      c.fillStyle = shade
      c.fill(path, 'evenodd')
      c.save()
      if (stage.year < -403) c.setLineDash([5 / view.sx, 3 / view.sx])
      c.strokeStyle = color + '89'
      c.lineWidth = 3.2 / view.sx
      c.shadowColor = color
      c.shadowBlur = 10 * ratio
      c.stroke(path)
      c.shadowBlur = 0
      c.lineWidth = 1.55 / view.sx
      c.strokeStyle = mapPalette(color).ink
      c.stroke(path)
      c.restore()
    }
    for (const side of sides) shape(side, comparisonColors[comparison.sides.indexOf(side)])
    if (sides.length === 2) {
      const [left, right] = sides
      c.save()
      c.clip(left.path, 'evenodd')
      c.clip(right.path, 'evenodd')
      c.fillStyle = '#48371e'
      c.fillRect(0, 0, 180, 90)
      shape(left, comparisonColors[2])
      shape(right, comparisonColors[2])
      c.restore()
    }
    c.restore()
  }
  function drawComparison() {
    const { width, height, ratio } = size()
    const { sides, overlay } = comparison
    const camera = [
      width,
      height,
      view.x,
      view.y,
      view.sx,
      view.oy,
      ratio,
      overlay,
      ...sides.map((s) => s.stage.year),
    ].join(',')
    if (camera !== comparison.camera) {
      comparison.camera = camera
      if (overlay) comparisonScene(sides, 0)
      else sides.forEach((s, i) => comparisonScene([s], i))
    }
    ctx.resetTransform()
    const [left, right] = comparison.sheets
    ctx.drawImage(left, 0, 0)
    if (!overlay) {
      const x = Math.round((canvas.width * comparison.split) / 100)
      if (x < canvas.width)
        ctx.drawImage(right, x, 0, canvas.width - x, canvas.height, x, 0, canvas.width - x, canvas.height)
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  return {
    update,
    fit: fitComparison,
    center: centerComparison,
    draw: drawComparison,
    previewSplit(value: number) {
      if (comparison.sides.length) {
        comparison.split = value
        redraw()
      }
    },
    invalidate() {
      comparison.camera = null
    },
    clear() {
      extent = undefined
      comparison.sheets = []
      comparison.camera = null
      comparison.sides = []
    },
  }
}

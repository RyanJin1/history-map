import { mapPalette } from '../domain/colors'
const comparisonColors = ['#669fe1', '#d46c74', '#e2bb6b']

export function createComparison({ $, view, canvas, ctx, X, Y, drawBase, redraw, pathFor, size }) {
  let comparison
  function update(next) {
    const { sides, overlay, split } = next
    const previous = comparison?.sides
    const changed = !previous || previous.some((s, i) => s.poly !== sides[i].poly)
    const swapped = previous && previous[0].poly === sides[1].poly && previous[1].poly === sides[0].poly
    if (!comparison) comparison = { sheets: [] }
    comparison.overlay = overlay
    comparison.split = split
    comparison.sides = sides.map((s) => ({ ...s, path: pathFor(s.poly) }))
    if (changed) comparison.camera = null
    if (changed && !swapped) centerComparison()
    else {
      fitComparison()
      redraw()
    }
  }
  function fitComparison() {
    const { width } = size()
    const divider = $('#divider')
    const [a, b] = comparison.sides
    const [aw, as, ae, an] = a.poly.bounds,
      [bw, bs, be, bn] = b.poly.bounds
    const top = $('#compareSides').offsetHeight + parseFloat(getComputedStyle($('#compareSides')).top) + 6
    const bottom = $('#comparisonData').offsetTop - 44
    const room = Math.max(60, bottom - top)
    view.ox = width / 2
    view.oy = top + room / 2
    view.sy =
      view.z *
      Math.min(
        Math.max(100, width - (width < 680 ? 56 : 168)) / (0.876 * (Math.max(ae, be) - Math.min(aw, bw))),
        room / (Math.max(an, bn) - Math.min(as, bs)),
      )
    view.sx = view.sy * 0.876
    $('#plus').disabled = view.z >= 10
    $('#minus').disabled = view.z <= 0.65
    divider.style.setProperty('--handle', view.oy + 'px')
    divider.style.height = $('#comparisonData').offsetTop - 8 + 'px'
  }
  function centerComparison() {
    const [a, b] = comparison.sides.map((s) => s.poly.bounds)
    view.x = (Math.min(a[0], b[0]) + Math.max(a[2], b[2])) / 2
    view.y = (Math.min(a[1], b[1]) + Math.max(a[3], b[3])) / 2
    view.z = 1
    fitComparison()
    redraw()
  }
  function comparisonScene(sides, index) {
    const { ratio } = size()
    const sheet = (comparison.sheets[index] ||= document.createElement('canvas'))
    if (sheet.width !== canvas.width) sheet.width = canvas.width
    if (sheet.height !== canvas.height) sheet.height = canvas.height
    const c = sheet.getContext('2d')
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = 'round'
    const latest = sides.reduce((a, b) => (a.y > b.y ? a : b))
    drawBase(c, sides, latest.stage)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(view.sx, -view.sy)
    function shape({ path, poly, stage }, color) {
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
    previewSplit(value) {
      if (comparison) {
        comparison.split = value
        redraw()
      }
    },
    invalidate() {
      if (comparison) comparison.camera = null
    },
    clear() {
      comparison = null
    },
  }
}

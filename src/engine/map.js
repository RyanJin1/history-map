import { bindGestures } from './gestures'
import { createCoast, pathOf } from './coast'
import { clamp } from '../domain/types'
import { createComparison } from './comparison'
import { createRelief } from './relief'
import { showInfo, description } from './details'

/**
 * @param {HTMLCanvasElement} canvas
 * @param {import('../data/loader').MapData} data
 * @param {import('./types').MapEvents} events
 * @returns {import('./types').Engine}
 */
export function createEngine(canvas, { atlas, coastlines }, { onSelect, onCity, onHover, clearPopup }) {
  const root = canvas.closest('main').parentElement
  const $ = (selector) => root.querySelector(selector)
  const ctx = canvas.getContext('2d'),
    card = $('#card'),
    popup = $('#popup')
  const paths = new WeakMap()
  function pathFor(poly) {
    if (!paths.has(poly)) paths.set(poly, pathOf(poly.rings))
    return paths.get(poly)
  }
  let destroyed = false,
    scrubbing = false,
    layers
  let year,
    era,
    phase,
    areas = [],
    cities = [],
    width,
    height,
    ratio,
    frame
  let view = { x: 110, y: 32, z: 1, ox: 0, oy: 0 },
    hits = [],
    active = null
  const backdrop = new Image(),
    relief = new Image()
  for (const img of [backdrop, relief])
    img.onload = () => {
      compare.invalidate()
      redraw()
    }
  function loadTerrain() {
    if (relief.src) return
    backdrop.src = 'assets/outer.webp'
    relief.src = 'assets/relief.webp'
  }
  document.fonts.load('40px Brush').then(redraw)
  const serif = '"Songti SC","Noto Serif CJK SC",serif'
  // A year can change a city, a capital or a river without changing the borders.
  const waterYears = [
    ...new Set(
      [
        ...atlas.water.flatMap(([, , from, to]) => [from, to]),
        ...atlas.labels.flatMap((row) => row.slice(5)),
      ].filter(Number.isFinite),
    ),
  ].sort((a, b) => a - b)
  let usable = 0,
    comparison = null
  function fit() {
    if (comparison) return compare.fit()
    const narrow = width <= 760
    view.oy = usable * 0.5 + (narrow && height > 520 ? 18 : 0)
    const span = era.name === '三国' ? 35.8 : era.h * 1.24
    const scale = Math.min(usable / era.h, (width - 20) / (0.876 * span))
    // Offset the map for the side card only while both edges still fit.
    view.ox = width / 2 + (narrow ? 0 : Math.min(61, width * 0.045, (width - 0.876 * scale * span) / 2))
    view.sy = scale * view.z
    view.sx = view.sy * 0.876
    $('#plus').disabled = view.z >= 10
    $('#minus').disabled = view.z <= 0.65
  }
  function home() {
    if (comparison) return compare.center()
    view.x = era.name === '三国' ? 109 : era.x
    view.y = era.y
    view.z = 1
    fit()
    redraw()
  }
  const X = (x) => view.ox + (x - view.x) * view.sx,
    Y = (y) => view.oy + (view.y - y) * view.sy
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(2.5, Math.max(window.devicePixelRatio, 1.5))
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    const bottom = $('footer').getBoundingClientRect().top - canvas.getBoundingClientRect().top
    usable = Math.max(1, (bottom > 0 ? bottom : height) - 10)
    fit()
    redraw()
  }
  function redraw() {
    if (destroyed) return
    // Don't composite a stale transition in the same frame as a new drag target.
    cancelAnimationFrame(transitionFrame)
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const { waterways, shore, atlasShore } = createCoast(atlas, coastlines)
  const glow = $('#borderLight')
  function drawBase(c, visible, stage) {
    const historical = atlasShore(stage.year)
    // Draw the shore first, then let the actual territory outline take its
    // place wherever the source uses slightly different simplification.
    c.clearRect(0, 0, width, height)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(view.sx, -view.sy)
    c.lineWidth = 0.85 / view.sx
    c.strokeStyle = layers.地形晕渲 ? '#51444988' : '#383437'
    for (const segments of [shore, historical.segments]) {
      for (const { west, east, south, north, path } of segments) {
        if (X(east) >= -1 && X(west) <= width + 1 && Y(north) <= height + 1 && Y(south) >= -1) c.stroke(path)
      }
    }
    c.globalCompositeOperation = 'destination-out'
    c.lineWidth = 0.4
    c.strokeStyle = '#000'
    for (const a of visible) {
      c.fill(a.path, 'evenodd')
      c.stroke(a.path)
    }
    c.globalCompositeOperation = 'destination-over'
    if (layers.地形晕渲) {
      c.save()
      c.clip(historical.land, 'evenodd')
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (relief.naturalWidth) c.drawImage(relief, X(58), Y(65), 100 * view.sx, 62 * view.sy)
      if (backdrop.naturalWidth) c.drawImage(backdrop, X(0), Y(84), 180 * view.sx, 102 * view.sy)
      c.restore()
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.fillStyle = '#030304'
    c.fillRect(0, 0, width, height)
    c.restore()
  }
  function fillArea(c, a) {
    const [west, south, east, north] = a.poly.bounds
    const gradient = c.createLinearGradient(west, north, east, south)
    gradient.addColorStop(0, a.fill + 'b5')
    gradient.addColorStop(0.54, a.fill + '65')
    gradient.addColorStop(1, a.fill + '94')
    c.globalAlpha = a.role === 'protectorate' ? 0.32 : active && a !== active ? 0.34 : 1
    c.fillStyle = gradient
    c.fill(a.path, 'evenodd')
    if (active === a) {
      c.fillStyle = a.fill + '88'
      c.fill(a.path, 'evenodd')
    }
  }
  function strokeArea(c, a, stage, halo = false) {
    const minor = a.role === 'protectorate'
    const s = view.sx,
      focus = active === a
    c.save()
    if (stage.year < -403 || minor) c.setLineDash([5 / s, 3 / s])
    c.globalAlpha = active && !focus ? 0.32 : minor ? 0.57 : 1
    if (halo) {
      c.strokeStyle = a.edge + 'aa'
      c.shadowColor = a.edge
      c.shadowBlur = focus ? 12 : 7
      c.lineWidth = (focus ? 5 : 3.2) / s
      c.stroke(a.path)
      c.shadowBlur = 2
      c.strokeStyle = a.edge
      c.lineWidth = (focus ? 2.8 : 1.8) / s
      c.stroke(a.path)
    } else {
      c.lineWidth = (focus ? 1.85 : 1.12) / s
      c.strokeStyle = focus ? '#fff' : a.ink
      c.stroke(a.path)
    }
    c.restore()
  }
  function renderScene(surface, regions, stage) {
    if (surface.width !== canvas.width) surface.width = canvas.width
    if (surface.height !== canvas.height) surface.height = canvas.height
    const c = surface.getContext('2d'),
      s = view.sx
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const visible = layers.政权疆域
      ? regions.filter(
          ({
            poly: {
              bounds: [west, south, east, north],
            },
          }) => X(east) >= -24 && X(west) <= width + 24 && Y(north) <= height + 24 && Y(south) >= -24,
        )
      : []
    drawBase(c, visible, stage)
    c.save()
    c.translate(X(0), Y(0))
    c.scale(s, -view.sy)
    for (const a of visible) fillArea(c, a)
    c.globalAlpha = 1
    if (layers.河流湖泊) {
      for (const { lake, rank, from, to, path } of waterways) {
        if ((year < from && from != null) || (to && year >= to) || rank > Math.max(3, s / 7)) continue
        if (lake) {
          c.fillStyle = '#5c626e'
          c.fill(path, 'evenodd')
        } else {
          c.lineWidth = ((rank === 1 ? 1.25 : rank === 2 ? 0.84 : 0.6) * clamp(s / 21, 0.75, 1.6)) / s
          c.strokeStyle = rank === 1 ? '#a8a6ae99' : rank === 2 ? '#a29da876' : '#9a94a15b'
          c.stroke(path)
        }
      }
    }
    if (visible.length) {
      // Blur only at half CSS resolution. The core stays sharp on retina screens.
      const g = glow.getContext('2d')
      const w = Math.ceil(width / 2),
        h = Math.ceil(height / 2)
      if (glow.width !== w || glow.height !== h) {
        glow.width = w
        glow.height = h
      }
      g.resetTransform()
      g.clearRect(0, 0, w, h)
      g.lineJoin = 'round'
      g.lineCap = 'round'
      // Use the actual CSS-to-bitmap ratios, including odd viewport sizes.
      g.setTransform((s * w) / width, 0, 0, (-view.sy * h) / height, (X(0) * w) / width, (Y(0) * h) / height)
      for (const a of visible) strokeArea(g, a, stage, true)
      c.save()
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (!reducedMotion.matches) c.globalAlpha = 0.68
      c.drawImage(glow, 0, 0, width, height)
      c.restore()
      for (const a of visible) strokeArea(c, a, stage)
    }
    c.restore()
    return visible
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.addEventListener('change', redraw)
  let scene = document.createElement('canvas'),
    outgoing
  let lastScene, transitionFrame
  function draw() {
    frame = 0
    if (!era || !width) return
    if (comparison) return compare.draw()
    const camera = [width, height, view.x, view.y, view.sx, view.ox, view.oy].join(',')
    const animate =
      lastScene &&
      lastScene.phase !== phase &&
      lastScene.borders &&
      layers.政权疆域 &&
      !active &&
      !reducedMotion.matches
    if (animate) {
      const spare = outgoing || document.createElement('canvas')
      outgoing = scene
      scene = spare
      // Reproject old borders when switching between different period views.
      if (lastScene.camera !== camera) renderScene(outgoing, lastScene.areas, lastScene.phase)
    }
    const visible = renderScene(scene, areas, phase)
    const previous = lastScene
    lastScene = { phase, areas, camera, visible, borders: layers.政权疆域 }
    // A stationary pointer can cover a different polity after zoom or playback.
    if (mapPointer) previewAt(mapPointer, true)
    else if (hovered) previewArea(visible.includes(hovered) ? hovered : null, true)
    // Don't fade a stale footprint across a new camera or year.
    if (!hovered && preview.width) preview.width = 0
    const km = (111.2 * Math.cos((view.y * Math.PI) / 180)) / view.sx
    const value = [1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 1000, 2000].find((x) => x / km >= 46) || 2000
    $('#scale').style.width = value / km + 'px'
    if ($('#scale').textContent !== value + ' 公里') $('#scale').textContent = value + ' 公里'
    if (animate) reveal(phase.year > previous.phase.year)
    else paint(1)
  }
  function paint(progress) {
    ctx.resetTransform()
    ctx.drawImage(scene, 0, 0)
    if (progress < 1) {
      ctx.globalAlpha = 1 - progress
      ctx.drawImage(outgoing, 0, 0)
      ctx.globalAlpha = 1
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.lineJoin = 'round'
    if (!active) drawLabels()
    else hits = []
    glow.hidden = progress < 1 || !lastScene.visible.length || reducedMotion.matches
  }
  // Feather the outgoing raster in the direction of travel. Labels and hit
  // testing always belong to the selected year. Only two scenes are retained.
  function reveal(forward) {
    const start = performance.now()
    const duration = scrubbing ? 210 : 460
    const initial = scrubbing ? 0.58 : 0.12
    const c = outgoing.getContext('2d')
    function step(now) {
      const t = reducedMotion.matches ? 1 : clamp((now - start) / duration, 0, 1)
      if (t < 1) {
        const x = width * (t * 1.55 - 0.25)
        c.save()
        if (!forward) {
          c.translate(width, 0)
          c.scale(-1, 1)
        }
        c.globalCompositeOperation = 'destination-out'
        const mask = c.createLinearGradient(x - width * 0.35, 0, x + width * 0.35, 0)
        mask.addColorStop(0, '#000')
        mask.addColorStop(1, '#0000')
        c.fillStyle = mask
        c.fillRect(0, 0, width, height)
        c.restore()
        transitionFrame = requestAnimationFrame(step)
      }
      paint(initial + (1 - initial) * t)
    }
    step(start)
  }
  let occupied = []
  function reserve(x, y, w, h, pad = 4) {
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
  function label(str, x, y, font, color, halo = '#09080b', stroke = 3, angle = 0) {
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
  function drawCity(city) {
    const x = X(city.xy[0]),
      y = Y(city.xy[1]),
      cap = city.capital
    if (x < -20 || x > width + 20 || y < -20 || y > height + 20) return
    const size = cap ? clamp(view.sx * 0.8, 14, 19) : clamp(view.sx * 0.62, 12, 15)
    const name = city.name,
      w = size * name.length,
      p = cap ? 11 : 7
    let at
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
  function drawLabels() {
    occupied = []
    hits = []
    const cardRight = card.offsetLeft + card.offsetWidth,
      cardBottom = card.offsetTop + card.offsetHeight
    const s = view.sx
    const big = areas.filter((a) => a.role !== 'protectorate')
    const tri = era.name === '三国'
    const centered = tri && !layers.都城 && !layers.城邑
    function areaLabel(a) {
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
            (c.tier !== 2 ||
              s > 30 ||
              ['蓟', '晋阳', '姑臧', '长沙', '建宁', '彭城', '吴郡'].includes(c.name)),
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
      ]) {
        if (reserve(X(x), Y(y), 70, 28, 5))
          label(t, X(x), Y(y), '600 18px ' + serif, '#898994', '#060608c2', 2)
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
  }
  function zoom(f, x = view.ox, y = view.oy) {
    const z = clamp(view.z * f, 0.65, 10)
    view.x += ((x - view.ox) / view.sx) * (1 - view.z / z)
    view.y -= ((y - view.oy) / view.sy) * (1 - view.z / z)
    view.z = z
    fit()
    bound()
  }
  function bound() {
    view.x = clamp(view.x, 64, 149)
    view.y = clamp(view.y, 10, 62)
    clearPopup()
    redraw()
  }
  function cityAt(x, y) {
    return hits.find(
      (h) => Math.hypot(h.x - x, h.y - y) < 11 || (Math.abs(h.tx - x) < h.w / 2 && Math.abs(h.ty - y) < 10),
    )?.city
  }
  function areaAt(x, y) {
    if (!layers.政权疆域) return
    ctx.save()
    ctx.resetTransform()
    const lon = view.x + (x - view.ox) / view.sx,
      lat = view.y - (y - view.oy) / view.sy
    const a = areas.findLast((a) => {
      const [w, s, e, n] = a.poly.bounds
      return (
        a.path &&
        lon >= w &&
        lon <= e &&
        lat >= s &&
        lat <= n &&
        ctx.isPointInPath(a.path, lon, lat, 'evenodd')
      )
    })
    ctx.restore()
    return a
  }
  // Keep transient preview separate from the pinned selection and the breathing
  // border. Rasterize only the hovered bounds, once per region or view change.
  const preview = $('#areaPreview'),
    previewCtx = preview.getContext('2d')
  let hovered = null,
    mapPointer = null,
    lightFrame,
    spot
  // A single pulse originates at the point of entry. Only the soft pool of
  // light follows subsequent movements, and the loop sleeps once it settles.
  const aura = $('#aura'),
    light = aura.getContext('2d')
  function castLight(now) {
    lightFrame = 0
    const { outline, x0, y0, start, r } = spot
    const target = mapPointer || spot
    const lag = 1 - Math.exp(-Math.max(1, now - spot.last) / 44)
    spot.last = now
    spot.cx += (target.x - spot.cx) * lag
    spot.cy += (target.y - spot.cy) * lag
    const t = clamp((now - start) / 720, 0, 1)
    const x = Math.round(spot.cx - r),
      y = Math.round(spot.cy - r)
    aura.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    light.clearRect(0, 0, aura.width, aura.height)
    light.save()
    light.scale(aura.width / (r * 2), aura.height / (r * 2))
    light.translate(-x, -y)
    light.clip(outline, 'evenodd')
    const g = light.createRadialGradient(spot.cx, spot.cy, 0, spot.cx, spot.cy, r)
    g.addColorStop(0, hovered.ink + '98')
    g.addColorStop(0.16, hovered.edge + '81')
    g.addColorStop(0.55, hovered.edge + '32')
    g.addColorStop(1, hovered.edge + '00')
    light.fillStyle = g
    light.fillRect(x, y, r * 2, r * 2)
    if (t < 1) {
      const radius = r * (1 - (1 - t) ** 2) * 0.88 + 2
      const wave = light.createRadialGradient(x0, y0, 0, x0, y0, radius)
      wave.addColorStop(0.25, hovered.edge + '00')
      wave.addColorStop(0.91, hovered.edge + '44')
      wave.addColorStop(0.99, hovered.ink + 'aa')
      wave.addColorStop(1, hovered.edge + '00')
      light.globalAlpha = (1 - t) ** 1.4
      light.fillStyle = wave
      light.fillRect(x, y, r * 2, r * 2)
    }
    light.restore()
    if (t < 1 || Math.hypot(target.x - spot.cx, target.y - spot.cy) > 0.35)
      lightFrame = requestAnimationFrame(castLight)
  }
  function previewArea(a, refresh = false) {
    if (!layers.政权疆域 || !a?.path || active) a = null
    if (a === hovered && !refresh) {
      if (spot && !lightFrame) lightFrame = requestAnimationFrame(castLight)
      return
    }
    cancelAnimationFrame(lightFrame)
    lightFrame = 0
    spot = null
    aura.hidden = true
    if (hovered !== a) onHover(a?.id ?? null)
    hovered = a
    preview.classList.toggle('lit', !!a)
    if (!a) return

    const [west, south, east, north] = a.poly.bounds
    const x = Math.max(0, Math.floor(X(west) - 18)),
      y = Math.max(0, Math.floor(Y(north) - 18))
    const w = Math.min(width, Math.ceil(X(east) + 18)) - x,
      h = Math.min(height, Math.ceil(Y(south) + 18)) - y
    if (w <= 0 || h <= 0) {
      preview.classList.remove('lit')
      return
    }
    preview.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    preview.style.width = w + 'px'
    preview.style.height = h + 'px'
    preview.width = Math.round(w * ratio)
    preview.height = Math.round(h * ratio)
    const c = previewCtx
    c.save()
    c.scale(preview.width / w, preview.height / h)
    c.translate(-x, -y)
    const outline = new Path2D()
    outline.addPath(a.path, new DOMMatrix([view.sx, 0, 0, -view.sy, X(0), Y(0)]))
    c.lineJoin = 'round'
    if (a.role === 'protectorate' || phase.year < -403) c.setLineDash([5, 3])
    c.save()
    c.clip(outline, 'evenodd')
    const tint = c.createLinearGradient(x, y, x + w * 0.32, y + h)
    tint.addColorStop(0, a.edge + '52')
    tint.addColorStop(1, a.edge + '1e')
    c.fillStyle = tint
    c.fillRect(x, y, w, h)
    c.strokeStyle = a.edge
    c.shadowColor = a.edge
    c.shadowBlur = 17 * ratio
    c.lineWidth = 5
    c.stroke(outline)
    c.restore()
    c.strokeStyle = '#fff'
    c.lineWidth = 1.6
    c.shadowBlur = 6 * ratio
    c.shadowColor = a.edge
    c.stroke(outline)
    c.restore()
    if (reducedMotion.matches) return
    const { x: cx, y: cy } = mapPointer || { x: X(a.center[0]), y: Y(a.center[1]) }
    const r = Math.round(clamp(Math.sqrt(w * h) * 0.52, 95, 225))
    aura.width = aura.height = Math.round(2 * r * Math.min(1.5, ratio))
    aura.style.width = aura.style.height = r * 2 + 'px'
    const start = performance.now()
    spot = { outline, x0: cx, y0: cy, cx, cy, x: cx, y: cy, r, start, last: start }
    aura.hidden = false
    castLight(start)
  }
  function previewAt(point, refresh = false) {
    const { x, y } = point,
      a = areaAt(x, y)
    canvas.style.cursor = cityAt(x, y) || a ? 'pointer' : 'grab'
    previewArea(a, refresh)
  }
  function leaveMap() {
    mapPointer = null
    previewArea(null)
  }
  const unbind = bindGestures(canvas, {
    leave: leaveMap,
    zoom,
    hover(x, y) {
      if (comparison) return
      mapPointer = { x, y }
      previewAt(mapPointer)
    },
    pan(dx, dy) {
      view.x -= dx / view.sx
      view.y += dy / view.sy
      bound()
    },
    select(x, y) {
      if (comparison) return
      const city = cityAt(x, y),
        area = areaAt(x, y)
      if (city) onCity(city)
      else if (area) onSelect(area.id)
      else clearPopup()
    },
  })
  const compare = createComparison({
    $,
    view,
    canvas,
    ctx,
    X,
    Y,
    drawBase,
    redraw,
    pathFor,
    size: () => ({ width, height, ratio }),
  })
  const { openRelief, closeRelief } = createRelief({
    popup,
    card,
    canvas,
    ctx,
    atlas,
    view,
    X,
    Y,
    waterways,
    clearPopup,
    reducedMotion,
  })
  let saved, detail, folded
  function update(next) {
    const newEra = era !== next.era
    const changed = phase !== next.phase || newEra
    const waterChanged = next.layers.河流湖泊 && waterYears.some((t) => next.year < t !== year < t)
    const citiesChanged = (next.layers.都城 || next.layers.城邑) && next.year !== year
    const repaint =
      changed || waterChanged || citiesChanged || layers !== next.layers || folded !== next.folded
    if (changed) areas = next.areas.map((a) => ({ ...a, path: pathFor(a.poly) }))
    year = next.year
    era = next.era
    phase = next.phase
    cities = next.cities
    folded = next.folded
    layers = next.layers
    if (layers.地形晕渲) loadTerrain()
    if (!width) resize()
    if (newEra && !comparison) home()
    if (detail !== next.detail) {
      closeRelief()
      popup.hidden = true
      popup.replaceChildren()
      detail = next.detail
      active = null
      leaveMap()
      if (detail && 'id' in detail) {
        active = areas.find((a) => a.id === detail.id)
        if (active) openRelief(active, description(active, phase), { year, cities, phase, ratio })
      } else if (detail) {
        const [x, y] = detail.xy
        if (detail.center) {
          view.x = clamp(x, 64, 149)
          view.y = clamp(y, 10, 62)
        }
        showInfo(popup, detail, X(x), Y(y), clearPopup, $('footer'), canvas)
      }
      redraw()
    }
    if (next.comparison) {
      if (!comparison) {
        saved = { ...view }
        leaveMap()
      }
      comparison = next.comparison
      compare.update(comparison)
    } else if (comparison) {
      comparison = null
      compare.clear()
      Object.assign(view, saved)
      if (newEra) home()
      resize()
    } else if (repaint) redraw()
  }
  function destroy() {
    destroyed = true
    closeRelief()
    unbind()
    reducedMotion.removeEventListener('change', redraw)
    backdrop.onload = relief.onload = null
    cancelAnimationFrame(frame)
    cancelAnimationFrame(lightFrame)
    cancelAnimationFrame(transitionFrame)
  }
  return {
    update,
    destroy,
    resize,
    zoom,
    home,
    previewSplit: compare.previewSplit,
    preview(id) {
      previewArea(areas.find((a) => a.id === id))
    },
    setScrubbing(value) {
      scrubbing = value
    },
  }
}

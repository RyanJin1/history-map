import { loadAsset } from '../data/loader'
import { clamp, modernPlace } from '../domain/types'
import { pretty } from '../domain/calendar'
import { historicalStats } from '../domain/statistics'
import { icon } from '../features/icons'
import {
  terrainLegend,
  terrainSample,
  terrainSurface,
  elevationGrid,
  markTerrain,
  requestElevation,
} from './terrain'
import { representativeCities, drawRepresentativeCities } from './cities'

export function createRelief({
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
}) {
  const terrainSheet = new Image()
  let textureRequested = false
  function requestTexture() {
    if (textureRequested) return
    textureRequested = true
    // Pixel sampling requires a same-origin image even when opened from disk.
    if (location.protocol === 'file:') {
      loadAsset('offline/texture.js')
        .then((src) => {
          terrainSheet.src = src
        })
        .catch(() => {
          textureRequested = false
        })
    } else terrainSheet.src = 'assets/relief.webp'
  }
  let reliefView
  function closeRelief() {
    if (!reliefView) return
    cancelAnimationFrame(reliefView.frame)
    reliefView.observer.disconnect()
    terrainSheet.onload = null
    popup.hidden = true
    popup.classList.remove('relief')
    popup.style.cssText = ''
    popup.replaceChildren()
    reliefView = null
  }
  function openRelief(area, description, { year, phase, cities, ratio }) {
    const records = historicalStats(area.role === 'protectorate' ? null : area.key, year)
    const hasRecords = records.some((r) => r.source)
    popup.hidden = false

    popup.classList.add('relief')
    popup.style.cssText = ''
    popup.style.setProperty('--accent', area.edge)
    popup.style.setProperty('--rail', card.offsetWidth + card.offsetLeft + 'px')
    popup.innerHTML =
      '<button class="dismiss" aria-label="关闭立体地图">' +
      icon('close', 19) +
      '</button>' +
      '<div class="relief-head"><strong></strong><div class="relief-tabs"><button data-view="history" aria-pressed="true">人口与兵力</button><button data-view="terrain" aria-pressed="false">地势</button><button data-view="cities" aria-pressed="false">代表城市</button></div></div>' +
      '<div class="relief-figure"><canvas tabindex="0" aria-label="立体疆域，拖动旋转，左右方向键查看数据"></canvas></div>' +
      terrainLegend() +
      '<div class="relief-info" aria-live="polite"></div><p></p><div class="relief-sources"></div>'
    const plot = popup.querySelector('canvas')
    const buttons = popup.querySelectorAll('.relief-tabs button')
    const legend = popup.querySelector('.elevation-key')
    const sources = popup.querySelector('.relief-sources')
    records.forEach((r, i) => {
      if (!r.source) return
      const link = document.createElement('a')
      link.href = r.source.url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = (i ? '兵力' : '人口') + '出处 ↗'
      link.title = link.ariaLabel = link.textContent + ' ' + r.source.title
      sources.append(link)
    })
    popup.querySelector('strong').textContent = area.name
    popup.querySelector('.dismiss').onclick = clearPopup
    const limit = plot.clientHeight < 180 ? 4 : plot.clientWidth < 500 ? 6 : 8
    const places = representativeCities(area, { phase, cities, atlas, ctx }).slice(0, limit)
    const state = (reliefView = {
      area,
      year,
      terrainSheet,
      waterways,
      places,
      records,
      plot,
      mode: 'history',
      hot: -1,
      pin: -1,
      yaw: -0.23,
      pitch: 0.87,
      opened: performance.now(),
      switchTime: -Infinity,
      points: [],
      heights: [0, 0],
    })
    const instructions = {
      history: '拖动旋转 · 点选柱子查看详情',
      terrain: '拖动旋转 · 点选查看海拔',
      cities: '拖动旋转 · 点选城市查看详情',
    }
    function readout() {
      const info = popup.querySelector('.relief-info')
      const detail = popup.querySelector('p')
      sources.hidden = state.mode !== 'history' || !hasRecords
      const terrain = state.mode === 'terrain'
      legend.hidden = !terrain || !elevationGrid
      detail.hidden = terrain
      plot.title = instructions[state.mode]
      plot.setAttribute('aria-label', '立体疆域 · ' + plot.title)
      detail.scrollTop = 0
      if (state.mode === 'history') {
        const record = records[state.hot]
        const summary = (r) => (r.source ? [r.date, r.label, r.full].join(' · ') : r.label + '未收录')
        plot.setAttribute('aria-description', records.map(summary).join('，'))
        info.textContent = record
          ? summary(record)
          : hasRecords
            ? '地图 ' + pretty(year) + ' · 各项取最近的史料记录'
            : '本图暂未收录该政权的人口与兵力'
        if (record?.source) {
          const households = record.households
            ? ' 另记 ' + record.households.toLocaleString('zh-CN') + ' 户。'
            : ''
          detail.textContent = record.source.title + '　' + record.note + households
        } else {
          detail.textContent = hasRecords ? '柱高按人数平方根缩放 · 点选查看原数与统计范围' : description
        }
        return
      }
      if (terrain) {
        const sample = state.sample
        info.textContent = state.failed
          ? '高程数据加载失败'
          : !elevationGrid
            ? '加载地势…'
            : sample
              ? (sample.height <= -200
                  ? '低于或等于 −200 米'
                  : '海拔约 ' + Math.round(sample.height / 10) * 10 + ' 米') +
                '　' +
                sample.lon.toFixed(2) +
                '°E · ' +
                sample.lat.toFixed(2) +
                '°N'
              : '现代地势 · 高度夸张显示 · 点选查看海拔'
        plot.setAttribute('aria-description', '海拔单位为米。可拖动调整观察角度。')
        return
      }
      const city = places[state.hot]
      const names = places.map((p) => (p.capital ? '都城' : '') + p.name)
      plot.setAttribute('aria-description', names.join('，') || '暂无城市记录')
      if (city) {
        info.textContent = [city.capital ? '都城' : '', city.name, modernPlace(city)]
          .filter(Boolean)
          .join(' · ')
        detail.textContent = city.info || city.xy[0].toFixed(2) + '°E · ' + city.xy[1].toFixed(2) + '°N'
      } else {
        const date = (year < -841 ? '约' : '') + pretty(year)
        const capitals = places.filter((p) => p.capital).map((p) => p.name)
        const label = capitals.length
          ? '★ 都城 ' + capitals.join('、')
          : year < -1046
            ? '代表遗址'
            : '代表城市'
        info.textContent = names.length ? date + ' · ' + label : '本图暂未收录该区域的代表城市'
        detail.textContent = names.length ? '点选地名查看详情' : ''
      }
    }
    const schedule = () => {
      if (!state.frame && reliefView === state) state.frame = requestAnimationFrame(tick)
    }
    function tick(now) {
      state.frame = 0
      if (reliefView !== state) return
      const elapsed = reducedMotion.matches ? Infinity : now - state.opened
      const change = reducedMotion.matches ? 1 : clamp((now - state.switchTime) / 390, 0, 1)
      const rise = easeLift(elapsed / 580)
      const transition = easeLift(change)
      state.heights = records.map((r, i) => r.height * easeLift((elapsed - 295 - i * 68) / 490) * transition)
      drawRelief(state, rise, easeLift((elapsed - 380) / 340) * transition)
      if (elapsed < 930 || change < 1) schedule()
    }
    buttons.forEach(
      (btn) =>
        (btn.onclick = () => {
          const mode = btn.dataset.view
          if (state.mode === mode) return
          buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
          state.points = []
          state.terrain = state.sample = null
          state.failed = false
          state.mode = mode
          state.switchTime = performance.now()
          state.hot = state.pin = -1
          if (mode === 'terrain' && !elevationGrid) {
            requestElevation()
              .catch(() => {
                state.failed = true
              })
              .then(() => {
                if (reliefView === state && state.mode === 'terrain') {
                  readout()
                  schedule()
                }
              })
          }
          readout()
          schedule()
        }),
    )
    function highlight(i) {
      if (state.hot === i) return
      state.hot = i
      readout()
      schedule()
    }
    function pick(e) {
      const x = e.offsetX,
        y = e.offsetY
      if (state.mode === 'terrain') return terrainSample(state, x, y)
      if (state.mode === 'cities')
        return state.points.findIndex(
          (p) =>
            Math.hypot(p.x - x, p.y - y) < 11 ||
            (x >= p.left - 2 && x <= p.left + p.width + 2 && y >= p.top - 2 && y <= p.top + p.height + 2),
        )
      return state.points.findIndex(
        (p) => Math.abs(p.x - x) < state.hitRadius && y >= p.top - 44 && y < p.y + 65,
      )
    }
    function sampleAt(point) {
      if (!point && !state.sample) return
      state.sample = point
      readout()
      schedule()
    }
    let drag
    plot.onpointerdown = (e) => {
      if (e.button !== 0) return
      plot.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch }
    }
    plot.onpointermove = (e) => {
      if (!drag) {
        const i = pick(e)
        if (state.mode === 'terrain') {
          plot.style.cursor = i ? 'crosshair' : 'grab'
          if (state.pin < 0) sampleAt(i)
          return
        }
        plot.style.cursor = i < 0 ? 'grab' : 'pointer'
        if (state.pin < 0) highlight(i)
        return
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (Math.hypot(dx, dy) < 4 && !drag.moved) return
      drag.moved = state.dragging = true
      state.pin = -1
      state.terrain = null
      sampleAt(null)
      plot.style.cursor = 'grabbing'
      state.yaw = clamp(drag.yaw + dx * 0.004, -0.63, 0.63)
      state.pitch = clamp(drag.pitch + dy * 0.004, 0.42, 1.13)
      highlight(-1)
      schedule()
    }
    plot.onpointerup = (e) => {
      if (!drag) return
      const i = pick(e)
      if (drag.moved) {
        state.dragging = false
        state.terrain = null
        schedule()
      } else if (state.mode === 'terrain' && i) {
        const same =
          state.pin === 0 && state.sample && Math.hypot(i.x - state.sample.x, i.y - state.sample.y) < 6
        state.pin = same ? -1 : 0
        sampleAt(same ? null : i)
      } else if (state.mode !== 'terrain' && i >= 0) {
        state.pin = state.pin === i ? -1 : i
        highlight(state.pin)
      } else if (state.mode === 'history') clearPopup()
      else {
        state.pin = -1
        sampleAt(null)
        highlight(-1)
      }
      drag = null
      plot.style.cursor = 'grab'
    }
    plot.onpointercancel = () => {
      drag = null
      state.dragging = false
      state.terrain = null
      schedule()
    }
    plot.onpointerleave = (e) => {
      if (!drag && state.pin < 0 && e.pointerType !== 'touch') {
        sampleAt(null)
        highlight(-1)
      }
    }
    plot.onkeydown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        e.stopPropagation()
        state.pin = -1
        if (state.mode === 'terrain') {
          state.yaw = clamp(state.yaw + (e.key === 'ArrowRight' ? 0.08 : -0.08), -0.63, 0.63)
          state.terrain = null
          sampleAt(null)
          schedule()
          return
        }
        const count = state.points.length
        if (!count) return
        const first = e.key === 'ArrowRight' ? 0 : count - 1
        highlight(state.hot < 0 ? first : (state.hot + (e.key === 'ArrowRight' ? 1 : count - 1)) % count)
      }
    }
    plot.onblur = () => {
      if (state.pin < 0) highlight(-1)
    }
    terrainSheet.onload = () => {
      state.terrain = null
      schedule()
    }
    requestTexture()
    readout()
    const dpr = Math.min(2, ratio)
    state.dpr = dpr
    state.observer = new ResizeObserver(schedule)
    state.observer.observe(plot)
    schedule()
  }
  const easeLift = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3
  // Orthographic camera. Longitude and latitude span the local ground plane.
  // Both the side walls and the data prisms share its vertical axis.
  function drawRelief(state, rise, alpha) {
    if (state.w !== state.plot.clientWidth || state.h !== state.plot.clientHeight) {
      state.terrain = state.sample = null
      state.w = state.plot.clientWidth
      state.h = state.plot.clientHeight
      state.plot.width = Math.round(state.w * state.dpr)
      state.plot.height = Math.round(state.h * state.dpr)
    }
    const { area, w, h, dpr, plot, mode } = state
    if (!w || !h) return
    const c = plot.getContext('2d')
    const [west, south, east, north] = area.poly.bounds
    const mx = (west + east) / 2,
      my = (south + north) / 2
    const yaw = state.yaw * rise,
      pitch = state.pitch * rise
    const co = Math.cos(yaw),
      si = Math.sin(yaw),
      tilt = Math.cos(pitch)
    const compact = w < 530 || h < 280
    const heightCap = Math.min(compact ? 108 : 152, h * 0.245)
    const depth = Math.min(w * 0.05, h * 0.074, 34) * Math.sin(pitch)
    const pad = Math.min(h * 0.12, compact ? 32 : 42)
    const ranges = [Infinity, Infinity, -Infinity, -Infinity]
    for (const ring of area.poly.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i] - mx) * 0.876,
          y = my - ring[i + 1]
        const u = co * x - si * y,
          v = (si * x + co * y) * tilt
        ranges[0] = Math.min(ranges[0], u)
        ranges[2] = Math.max(ranges[2], u)
        ranges[1] = Math.min(ranges[1], v)
        ranges[3] = Math.max(ranges[3], v)
      }
    }
    const barHeight = (heightCap * Math.sin(pitch)) / Math.sin(0.87)
    const terrain = mode === 'terrain' && elevationGrid
    const lift = terrain ? Math.min(h * 0.17, w * 0.14, 86) * Math.sin(pitch) : 0
    const room = Math.max(12, h - 2 * pad - depth - lift)
    const scale = Math.min(
      Math.max(20, w - (compact ? 40 : 98)) / (ranges[2] - ranges[0]),
      room / (ranges[3] - ranges[1]),
    )
    const minY = scale * ranges[1] - lift
    const box = plot.getBoundingClientRect(),
      base = canvas.getBoundingClientRect()
    const k = view.sy * (1 - rise) + scale * rise
    const cx =
      (X(mx) + base.left - box.left) * (1 - rise) + (w - scale * (ranges[0] + ranges[2])) * 0.5 * rise
    const cy = (Y(my) + base.top - box.top) * (1 - rise) + (h - depth - minY - scale * ranges[3]) * 0.5 * rise
    const matrix = new DOMMatrix()
      .translate(cx, cy)
      .scale(k, k * tilt)
      .rotate((yaw * 180) / Math.PI)
      .scale(0.876, -1)
      .translate(-mx, -my)
    const project = (x, y) => [matrix.a * x + matrix.c * y + matrix.e, matrix.b * x + matrix.d * y + matrix.f]

    const face = (state.face = new Path2D())
    face.addPath(area.path, matrix)
    c.resetTransform()
    c.clearRect(0, 0, plot.width, plot.height)
    c.save()
    c.scale(dpr, dpr)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.globalAlpha = 0.18 + 0.82 * rise
    c.save()
    c.translate(0, depth)
    c.shadowBlur = 30 * dpr
    c.shadowColor = area.edge + '95'
    c.fillStyle = '#080a10'
    c.fill(face, 'evenodd')
    c.strokeStyle = area.edge + 'aa'
    c.lineWidth = 1.4
    c.stroke(face)
    c.restore()
    // Bucket adjacent wall faces by light direction. Draw the far sides first.
    const walls = []
    const wallLevels = 20
    for (const ring of area.poly.rings) {
      let [x, y] = project(...ring.slice(-2))
      for (let i = 0; i < ring.length; i += 2) {
        const [u, v] = project(ring[i], ring[i + 1])
        const len = Math.hypot(u - x, v - y)
        if (len > 0) {
          const band = Math.floor((9 * Math.abs((u - x) * 0.85 + (v - y) * 0.52)) / len)
          const row = Math.floor(
            clamp(((y + v) / 2 - cy - scale * ranges[1]) / (scale * (ranges[3] - ranges[1])), 0, 1) *
              wallLevels,
          )
          const p = (walls[row * 10 + band] ||= new Path2D())
          p.moveTo(x, y)
          p.lineTo(u, v)
          p.lineTo(u, v + depth)
          p.lineTo(x, y + depth)
          p.closePath()
        }
        x = u
        y = v
      }
    }
    for (let i = 0; i < walls.length; i++) {
      if (!walls[i]) continue
      const pct = 12 + (i % 10) * 3
      c.fillStyle = c.strokeStyle = 'color-mix(in srgb,' + area.edge + ' ' + pct + '%,#05070b)'
      c.lineWidth = 0.65
      c.fill(walls[i])
      c.stroke(walls[i])
    }
    const tint = c.createLinearGradient(0, cy - h * 0.32, 0, cy + h * 0.32)
    tint.addColorStop(0, 'color-mix(in srgb,' + area.edge + ' 56%,#080b10)')
    tint.addColorStop(0.58, 'color-mix(in srgb,' + area.fill + ' 78%,#070b12)')
    tint.addColorStop(1, 'color-mix(in srgb,' + area.edge + ' 49%,#080b10)')
    c.fillStyle = tint
    c.fill(face, 'evenodd')
    c.save()
    c.clip(face, 'evenodd')
    c.save()
    c.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
    if (terrainSheet.naturalWidth) {
      c.save()
      c.scale(1, -1)
      c.globalCompositeOperation = 'screen'
      c.globalAlpha = 0.72 * rise
      c.drawImage(terrainSheet, 58, -65, 100, 62)
      c.restore()
    }
    c.restore()
    c.shadowColor = area.edge
    c.shadowBlur = 18 * dpr
    c.lineWidth = 6
    c.strokeStyle = area.edge
    c.stroke(face)
    c.restore()
    c.save()
    c.shadowColor = area.edge
    c.shadowBlur = 7 * dpr
    c.strokeStyle = area.ink
    c.lineWidth = 1.65
    c.stroke(face)
    c.restore()
    const bw = Math.min(compact ? 18 : 29, w * 0.05, h * 0.09)
    if (mode === 'history') {
      drawHistoricalBars(c, state, alpha, barHeight, bw, co, si, tilt, compact)
    } else if (mode === 'cities') {
      drawRepresentativeCities(c, state, project, alpha, compact)
    } else if (terrain) {
      const model = state.terrain || terrainSurface(state, matrix, k, lift)
      c.globalAlpha = alpha
      c.drawImage(model.surface, 0, 0, model.surface.width / model.ratio, model.surface.height / model.ratio)
      markTerrain(c, state.sample)
      if (rise === 1) state.terrain = model
    }
    c.restore()
  }
  // These are polity-wide records. A common baseline keeps the prisms separate
  // from the longitude bands and does not assign either figure to a location.
  return { openRelief, closeRelief }
}
function drawHistoricalBars(c, state, alpha, barHeight, bw, co, si, tilt, compact) {
  const { w, h, area, records, hot, dpr } = state
  if (!records.some((r) => r.source)) {
    state.points = []
    return
  }
  const gap = Math.min(w * 0.47, compact ? 165 : 255)
  const short = h < 190
  const y = Math.min(h - (short ? 38 : compact ? 52 : 66), h * 0.62)
  const cap = Math.max(0, Math.min(y - (short ? 25 : 40), barHeight * 1.25))
  state.hitRadius = Math.min(gap * 0.47, 66)
  state.points = records.map((r, i) => ({
    x: w / 2 + (i - 0.5) * gap,
    y,
    top: y - (r.source ? state.heights[i] * cap : 0),
  }))
  c.globalAlpha = alpha
  c.strokeStyle = area.ink + '85'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(state.points[0].x, y)
  c.lineTo(state.points[1].x, y)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  state.points.forEach(({ x, top }, i) => {
    const r = records[i]
    if (r.source) drawPrism(c, area, x, y, top, bw, co, si, tilt, hot === i, dpr)
    function write(text, position, size, color) {
      c.font = '600 ' + size + 'px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif'
      c.lineWidth = 4
      c.strokeStyle = '#05070bda'
      c.fillStyle = color
      c.strokeText(text, x, position, gap - 5)
      c.fillText(text, x, position, gap - 5)
    }
    const base = y + bw * 0.5 + (short ? 6 : 11)
    write(r.text, top - (short ? 14 : compact ? 22 : 32), compact ? 16 : 22, r.source ? '#fff' : '#b9b8bf')
    write(r.label, base, compact ? 13 : 16, hot === i ? '#fff' : area.ink)
    if (r.date) write(r.date, base + (short ? 14 : compact ? 18 : 23), compact ? 12 : 14, '#e7e7eb')
  })
}
function drawPrism(c, area, x, y, top, w, co, si, tilt, hot, dpr) {
  c.save()
  const vertices = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => [((u * co - v * si) * w) / 2, ((u * si + v * co) * w * tilt) / 2])
  c.translate(x, y)
  const z = top - y
  function panel(points, fill, stroke) {
    c.beginPath()
    for (const [u, v] of points) c.lineTo(u, v)
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = stroke
    c.lineWidth = 0.85
    c.stroke()
  }
  c.shadowBlur = (hot ? 20 : 10) * dpr
  c.shadowColor = area.edge
  panel(
    vertices.map(([u, v]) => [u * 1.35, v * 1.35]),
    area.edge + '59',
    area.ink + '88',
  )
  c.shadowBlur = 0
  if (z < -0.01) {
    for (let i = 0; i < 4; i++) {
      const [a, b] = vertices[i],
        [u, v] = vertices[(i + 1) % 4]
      if (u >= a) continue
      const g = c.createLinearGradient(0, 0, 0, z)
      g.addColorStop(0, area.fill + 'cf')
      g.addColorStop(0.6, i === 2 ? area.edge : area.fill)
      g.addColorStop(1, i === 2 ? area.ink : area.edge)
      panel(
        [
          [a, b],
          [u, v],
          [u, v + z],
          [a, b + z],
        ],
        g,
        area.ink + 'ce',
      )
    }
    c.shadowBlur = (hot ? 23 : 12) * dpr
    c.shadowColor = area.edge
    panel(
      vertices.map(([u, v]) => [u, v + z]),
      hot ? '#fff' : area.ink,
      '#fff',
    )
  }
  c.restore()
}

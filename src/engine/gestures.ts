type Gestures = {
  leave: () => void
  hover: (x: number, y: number) => void
  select: (x: number, y: number) => void
  pan: (dx: number, dy: number) => void
  zoom: (factor: number, x: number, y: number) => void
}

export function bindGestures(canvas: HTMLCanvasElement, { leave, hover, select, pan, zoom }: Gestures) {
  const events = new AbortController(),
    options = { signal: events.signal }
  const touches = new Map<number, PointerEvent>()
  let moved = false,
    origin: PointerEvent,
    distance = 0
  function pinch() {
    const [a, b] = touches.values()
    return b ? Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) : 0
  }
  function cancel() {
    touches.clear()
    canvas.style.cursor = 'grab'
    leave()
  }
  window.addEventListener('blur', cancel, options)
  canvas.addEventListener('pointerleave', leave, options)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      leave()
      canvas.setPointerCapture(e.pointerId)
      touches.set(e.pointerId, e)
      moved = touches.size > 1
      origin = e
      canvas.style.cursor = 'grabbing'
      distance = pinch()
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = touches.get(e.pointerId)
      if (!p) {
        if (e.pointerType !== 'touch' && !touches.size) hover(e.offsetX, e.offsetY)
        return
      }
      if (Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 4) moved = true
      if (!moved) return
      touches.set(e.pointerId, e)
      if (touches.size > 1) {
        const [a, b] = touches.values(),
          d = pinch()
        if (distance) zoom(d / distance, (a.offsetX + b.offsetX) / 2, (a.offsetY + b.offsetY) / 2)
        distance = d
      } else pan(e.clientX - p.clientX, e.clientY - p.clientY)
    },
    options,
  )
  canvas.addEventListener('pointercancel', cancel, options)
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!touches.delete(e.pointerId)) return
      canvas.style.cursor = 'grab'
      if (!moved) select(e.offsetX, e.offsetY)
    },
    options,
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0018), e.offsetX, e.offsetY)
    },
    { ...options, passive: false },
  )
  return () => events.abort()
}

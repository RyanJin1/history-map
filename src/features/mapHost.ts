import type { Canvases, MapHost, OverlayBox } from '../engine/types'

// Move cropped light canvases without sending each animation frame through React.
function place(canvas: HTMLCanvasElement, bounds: OverlayBox) {
  canvas.style.transform = 'translate(' + bounds.x + 'px,' + bounds.y + 'px)'
  canvas.style.width = bounds.width + 'px'
  canvas.style.height = bounds.height + 'px'
}
export function mapHost(
  { canvas, glow, preview, aura }: Canvases,
  onControls: MapHost['onControls'],
  onFocus: MapHost['onFocus'],
): MapHost {
  const root = canvas.closest('main')!.parentElement!
  const card = root.querySelector<HTMLElement>('#card')!,
    footer = root.querySelector('footer')!
  return {
    onControls,
    onFocus,
    measure() {
      const sides = root.querySelector<HTMLElement>('#compareSides')
      const table = root.querySelector<HTMLElement>('#comparisonData')
      return {
        width: canvas.clientWidth,
        height: canvas.clientHeight,
        ratio: Math.min(2.5, Math.max(window.devicePixelRatio, 1.5)),
        bottom: footer.getBoundingClientRect().top - canvas.getBoundingClientRect().top,
        cardRight: card.offsetLeft + card.offsetWidth,
        cardBottom: card.offsetTop + card.offsetHeight,
        compareTop: sides ? sides.offsetHeight + parseFloat(getComputedStyle(sides).top) : 0,
        compareBottom: table?.offsetTop ?? 0,
      }
    },
    showGlow(on) {
      glow.hidden = !on
    },
    showPreview(bounds) {
      preview.classList.toggle('lit', !!bounds)
      if (bounds) place(preview, bounds)
    },
    showAura(bounds) {
      aura.hidden = !bounds
      if (bounds) place(aura, bounds)
    },
    cursor(pointer) {
      canvas.style.cursor = pointer ? 'pointer' : 'grab'
    },
  }
}

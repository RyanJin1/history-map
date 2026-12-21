import { clamp, type Phase } from '../domain/types'
import type { Region, Size } from './types'
import type { createTerritories } from './territories'
export function createTransition(
  ctx: CanvasRenderingContext2D,
  renderScene: ReturnType<typeof createTerritories>['renderScene'],
  reducedMotion: MediaQueryList,
  composite: (glow: boolean) => void,
  size: () => Size,
) {
  let scene = document.createElement('canvas'),
    outgoing: HTMLCanvasElement
  let lastScene:
      { phase: Phase; areas: Region[]; camera: string; visible: Region[]; borders: boolean } | undefined,
    transitionFrame = 0
  function render(
    camera: string,
    phase: Phase,
    areas: Region[],
    borders: boolean,
    allowMotion: boolean,
    scrubbing: boolean,
  ) {
    const animate =
      lastScene &&
      lastScene.phase !== phase &&
      lastScene.borders &&
      borders &&
      allowMotion &&
      !reducedMotion.matches
    if (animate && lastScene) {
      const spare = outgoing || document.createElement('canvas')
      outgoing = scene
      scene = spare
      // Reproject old borders when switching between different period views.
      if (lastScene.camera !== camera) renderScene(outgoing, lastScene.areas, lastScene.phase)
    }
    const visible = renderScene(scene, areas, phase)
    const previous = lastScene
    lastScene = { phase, areas, camera, visible, borders }
    if (animate && previous) reveal(phase.year > previous.phase.year, scrubbing)
    else paint(1)
    return visible
  }
  function paint(progress: number) {
    const { ratio } = size()
    ctx.resetTransform()
    ctx.drawImage(scene, 0, 0)
    if (progress < 1) {
      ctx.globalAlpha = 1 - progress
      ctx.drawImage(outgoing, 0, 0)
      ctx.globalAlpha = 1
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.lineJoin = 'round'
    composite(progress === 1 && !!lastScene?.visible.length && !reducedMotion.matches)
  }
  // Feather the outgoing raster in the direction of travel. Labels and hit
  // testing always belong to the selected year. Only two scenes are retained.
  function reveal(forward: boolean, scrubbing: boolean) {
    const { width, height } = size()
    const start = performance.now()
    const duration = scrubbing ? 210 : 460
    const initial = scrubbing ? 0.58 : 0.12
    const c = outgoing.getContext('2d')!
    function step(now: number) {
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
  return {
    render,
    cancel() {
      cancelAnimationFrame(transitionFrame)
    },
  }
}

import { OrthographicCamera, Vector3 } from 'three'
import { clamp } from '../domain/types'
import type { Size, View } from './stellarLayout'

export type Angle = { yaw: number; tilt: number }
export const front = { yaw: 0, tilt: 0 }
export const oblique = { yaw: -0.38, tilt: 0.66 }

export function orbit(yaw: number, tilt: number): Angle {
  // Keep the past on the left and never turn the text upside down.
  return { yaw: clamp(yaw, -1.18, 1.18), tilt: clamp(tilt, -1.05, 1.05) }
}

export function roll({ yaw, tilt }: Angle, { w, h }: Size) {
  return Math.sin(yaw) * Math.sin(tilt) * Math.min(0.44, (0.86 * h) / Math.max(w, 1))
}

// Orthographic projection keeps equal national fortunes level in the front view.
// The camera tracks the timeline. Compensate the vertical axis as we zoom so
// that even at a single reign the full range of fortune grades stays readable.
export function starCamera(size: Size, view: View, scale: number, span: number) {
  const w = Math.max(size.w, 1),
    h = Math.max(size.h, 1)
  const { yaw, tilt, zoom, center } = view
  const unit = scale / zoom
  const depth = Math.min(w * 0.21, h * 0.33) * (0.83 + 0.17 * Math.min(zoom, 3))
  const angle = Math.hypot(yaw, tilt)
  const camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 8 * Math.max(w, h))
  camera.zoom = zoom
  // Tilt about the timeline, then orbit about the vertical axis. A small
  // roll makes the direction of travel legible on wide screens.
  camera.rotation.set(tilt, yaw, roll(view, size), 'XYZ')
  camera.position.set(0, 0, 3 * Math.max(w, h)).applyQuaternion(camera.quaternion)
  camera.position.x += center * unit
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const place = (x: number, y: number, z: number) =>
    new Vector3(x * unit, ((50 - y) * span) / (100 * zoom), (z * depth) / zoom)
  const scratch = new Vector3()
  function project(position: Vector3) {
    scratch.copy(position).project(camera)
    return { px: ((1 + scratch.x) * w) / 2, py: ((1 - scratch.y) * h) / 2, distance: scratch.z }
  }
  return { camera, project, place, depth, unit, angle, zoom }
}

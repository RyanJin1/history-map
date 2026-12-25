import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  LineSegments,
  LineBasicMaterial,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { links, stars } from './chronicle'
import { fade, panorama, ridge, streams, streamDepth } from './galaxy'
import { relationArc, starStyle } from './stellarObjects'
import type { Layout, Size } from './stellarLayout'

// Star colours use the same display RGB as the canvas annotations.
function rgb(hex: string) {
  const value = parseInt(hex.slice(1), 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

// Sample the volume around the centre of each stream once. The dense core,
// loose outer dust, and individual particles all move through the camera.
function cloudGeometry(local = false) {
  let seed = 127961
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const normal = () => random() + random() + random() - 1.5
  const filaments: number[] = [],
    colors: number[] = []
  const positions: number[] = [],
    tints: number[] = [],
    grains: number[] = []
  // Near a person, expand each cluster into its own ellipsoid. Its centre
  // follows the same ruler as the overview, with scatter on all three axes.
  if (local) {
    for (const star of stars) {
      if (!star.ruler) continue
      const { detailZ, strength } = panorama.get(star)!
      const tint = rgb(star.person.color)
      for (let i = 0; i < 92; i++) {
        const gas = i < 9
        const radius = 0.35 + random() ** 2
        positions.push(
          star.x + normal() * 0.57 * radius,
          50 - star.y + normal() * 14 * radius,
          detailZ + normal() * 0.49 * radius,
        )
        tints.push(...tint)
        grains.push(
          gas ? 20 + random() * 37 : 0.7 + random() ** 6 * 1.8,
          (gas ? 0.046 : random() * 0.65) * (1 + 0.1 * strength),
          gas ? 1 : 0,
        )
      }
    }
  } else
    for (const stream of streams) {
      const start = Math.max(0, stream.path[0][0]),
        end = stream.path.at(-1)![0]
      const members = stars.filter((s) => s.ruler && stream.courts.includes(s.person.house))
      const previous: Vector3[] = []
      let n = 0
      for (let t = start; t <= end; t += 0.07) {
        while (n + 1 < members.length && members[n + 1].x < t) n++
        const a = members[n],
          b = members[n + 1] ?? a
        const c1 = rgb(a.person.color),
          c2 = rgb(b.person.color)
        const v = fade(a.x, Math.max(a.x + 0.01, b.x), t)
        const tint = c1.map((c, i) => c + (c2[i] - c) * v)
        const height = ridge(stream, t),
          z = streamDepth(stream, t)
        const strength = (80 - height) / 66
        const density = (0.83 + 0.15 * Math.sin(t * 5) + 0.1 * Math.cos(t * 13)) * (0.74 + 0.44 * strength)
        // Faint threads follow the stream across sparsely sampled portions,
        // with independent depth so that the braid survives an orbit.
        for (let strand = 0; strand < 4; strand++) {
          const phase = t * (0.85 + strand * 0.19) + strand * 2.4
          const p = new Vector3(
            t,
            50 - height + Math.sin(phase) * (strand + 0.4),
            z + Math.cos(phase) * (0.012 + strand * 0.018),
          )
          if (previous[strand]) {
            filaments.push(...previous[strand].toArray(), ...p.toArray())
            const c = tint.map((v) => v * density * (1 - strand * 0.18))
            colors.push(...c, ...c)
          }
          previous[strand] = p
        }
        const swirl = Math.sin(t * 2.6) * 0.035
        for (let i = 0; i < 22; i++) {
          const gas = i < 5
          const radius = 0.25 + 1.8 * random() ** 2
          const angle = random() * Math.PI * 2
          positions.push(
            t + normal() * 0.51 * radius,
            50 - height + radius * (normal() * 6 + Math.sin(angle) * 2.8),
            z + swirl + radius * (normal() * 0.093 + Math.cos(angle) * 0.03),
          )
          tints.push(...tint)
          grains.push(
            gas ? 14 + random() * 43 : 0.65 + random() ** 6 * 1.6,
            (gas ? 0.017 + random() * 0.024 : 0.14 + random() * 0.61) * density,
            gas ? 1 : 0,
          )
        }
      }
    }
  const g = new BufferGeometry()
  for (const [name, array] of Object.entries({ position: positions, tint: tints, grain: grains }))
    g.setAttribute(name, new BufferAttribute(new Float32Array(array), 3))
  // Put a spatially uniform preview first in the index buffer. Only the
  // decorative dust can be sampled sparsely, never people or relations.
  const sparse: number[] = [],
    extra: number[] = []
  for (let i = 0; i < positions.length / 3; i++) {
    const sample = local ? i % 92 : i % 22
    const keep = local ? sample % 4 === 0 : sample === 0 || (sample >= 5 && sample % 4 === 2)
    if (keep) sparse.push(i)
    else extra.push(i)
  }
  g.setIndex([...sparse, ...extra])
  const braid = new BufferGeometry()
  braid.setAttribute('position', new BufferAttribute(new Float32Array(filaments), 3))
  braid.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  return { g, braid, sparse: sparse.length }
}
const cloudShader = {
  vertexShader: `
    attribute vec3 tint, grain;
    uniform float pixel, opacity, magnification;
    varying vec4 color;
    varying float gas;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      float perspective=clamp(.75-gl_Position.z,.6,1.36);
      gas=grain.z;
      color=vec4(tint,opacity*grain.y*perspective);
      gl_PointSize=max(1.,grain.x*pixel*perspective*mix(1.,magnification,gas));
    }`,
  fragmentShader: `
    varying vec4 color;
    varying float gas;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r2=dot(p,p);
      if(r2>1.) discard;
      float alpha=mix(1.-smoothstep(.12,1.,r2),exp(-4.8*r2),gas);
      gl_FragColor=vec4(color.rgb,color.a*alpha);
    }`,
}
const starShader = {
  vertexShader: `
    attribute vec3 tint, style;
    varying vec4 color;
    varying float ruler;
    uniform float pixel;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=style.x*10.*pixel;
      color=vec4(tint,style.y);
      ruler=style.z;
    }`,
  fragmentShader: `
    varying vec4 color;
    varying float ruler;
    void main(){
      float d=length(gl_PointCoord-.5)*10.;
      if(d>5.)discard;
      float glow=.73*exp(-d*d*.26)+.22*exp(-d*d*.1);
      float core=1.-smoothstep(.57,.86,d);
      vec3 tint=mix(color.rgb,vec3(1.,.98,.92),core);
      if(ruler<.5){
        tint=mix(vec3(.08,.06,.07),color.rgb,smoothstep(.58,.84,d));
        glow*=.67;
        core=1.-smoothstep(.94,1.16,d);
      }
      gl_FragColor=vec4(tint,color.a*max(core,glow));
    }`,
}
const linkShader = {
  vertexShader: `
    attribute vec3 tint, style;
    varying vec3 ink, dash;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      ink=tint;
      dash=style;
    }`,
  fragmentShader: `
    varying vec3 ink, dash;
    void main(){
      if(dash.y>0. && mod(dash.x,dash.y)>=dash.z)discard;
      gl_FragColor=vec4(ink,1.);
    }`,
}

// Reuse GPU buffers throughout an orbit. One draw call per object class.
function batch(capacity: number) {
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(capacity * 3), 3)
  const tint = new BufferAttribute(new Float32Array(capacity * 3), 3)
  const style = new BufferAttribute(new Float32Array(capacity * 3), 3)
  geometry.setAttribute('position', position)
  geometry.setAttribute('tint', tint)
  geometry.setAttribute('style', style)
  let count = 0
  function push(p: Vector3, c: number[], a: number, b: number, d: number) {
    position.setXYZ(count, p.x, p.y, p.z)
    tint.setXYZ(count, c[0], c[1], c[2])
    style.setXYZ(count++, a, b, d)
  }
  function upload() {
    geometry.setDrawRange(0, count)
    for (const attr of [position, tint, style]) {
      attr.clearUpdateRanges()
      if (count) attr.addUpdateRange(0, count * 3)
      attr.needsUpdate = true
    }
    count = 0
  }
  return { geometry, push, upload }
}

export function createScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  const scene = new Scene()
  const pixel = { value: 1 },
    opacity = { value: 1 },
    magnification = { value: 1 }
  const common = { transparent: true, depthWrite: false, depthTest: false }
  const { g, braid, sparse } = cloudGeometry()
  const cluster = cloudGeometry(true)
  const strands = new LineSegments(
    braid,
    new LineBasicMaterial({ ...common, vertexColors: true, blending: AdditiveBlending }),
  )
  const cloud = new Points(
    g,
    new ShaderMaterial({
      ...common,
      ...cloudShader,
      blending: AdditiveBlending,
      uniforms: { pixel, opacity, magnification },
    }),
  )
  const localOpacity = { value: 0 }
  const local = new Points(
    cluster.g,
    new ShaderMaterial({
      ...common,
      ...cloudShader,
      blending: AdditiveBlending,
      uniforms: { pixel, opacity: localOpacity, magnification },
    }),
  )
  const nodes = batch(stars.length)
  const cores = new Points(
    nodes.geometry,
    new ShaderMaterial({ ...common, ...starShader, uniforms: { pixel } }),
  )
  const steps = 20
  const paths = batch(links.length * steps * 2)
  const threads = new LineSegments(
    paths.geometry,
    new ShaderMaterial({ ...common, ...linkShader, blending: AdditiveBlending }),
  )
  for (const [order, object] of [cloud, strands, local, threads, cores].entries()) {
    object.frustumCulled = false
    object.renderOrder = order
    scene.add(object)
  }
  const p = new Vector3(),
    q = new Vector3()
  function draw(size: Size, layout: Layout, moving: boolean) {
    const { camera, zoom, depth, unit, angle } = layout.space
    const previewScale = layout.detail ? 1 : Math.min(1, Math.max(0.6, 520 / Math.sqrt(size.w * size.h)))
    const dpi = Math.min(moving ? previewScale : 2, window.devicePixelRatio || 1)
    cloud.geometry.setDrawRange(0, moving ? sparse : Infinity)
    local.geometry.setDrawRange(0, moving ? cluster.sparse : Infinity)
    if (canvas.width !== Math.floor(size.w * dpi) || canvas.height !== Math.floor(size.h * dpi)) {
      renderer.setPixelRatio(dpi)
      renderer.setSize(size.w, size.h, false)
    }
    pixel.value = dpi
    magnification.value = Math.min(1.5, Math.max(0.48, size.w / 1420) * Math.sqrt(zoom))
    cloud.scale.set(unit, layout.span / (100 * zoom), depth / zoom)
    opacity.value = (0.085 + 0.56 * fade(0, 0.16, angle)) * (1 - layout.spread) * Math.min(1, size.w / 750)
    if (moving) opacity.value *= 3.8
    cloud.visible = opacity.value > 0
    strands.scale.copy(cloud.scale)
    strands.material.opacity = 0.19 * (1 - layout.spread) * fade(0.03, 0.22, angle)
    strands.visible = strands.material.opacity > 0
    local.scale.copy(cloud.scale)
    localOpacity.value = layout.spread ** 2 * (0.56 + 0.44 * fade(0, 0.3, angle)) * Math.min(1, size.w / 680)
    if (moving) localOpacity.value *= 2.8
    local.visible = localOpacity.value > 0
    for (const star of layout.visible) {
      const { radius, alpha } = starStyle(layout, star)
      if (alpha > 0) nodes.push(star.position, rgb(star.person.color), radius, alpha, Number(star.ruler))
    }
    nodes.upload()
    for (const e of links) {
      const arc = relationArc(layout, e)
      if (!arc) continue
      const { curve, color, opacity } = arc
      const tint = rgb(color).map((c) => c * opacity)
      const [on = 0, off = 0] = arc.dash
      let distance = 0
      curve.getPoint(0, p)
      for (let i = 1; i <= steps; i++) {
        curve.getPoint(i / steps, q)
        paths.push(p, tint, distance, on + off, on)
        distance += p.distanceTo(q) * zoom
        paths.push(q, tint, distance, on + off, on)
        p.copy(q)
      }
    }
    paths.upload()
    renderer.render(scene, camera)
  }
  let last = -Infinity,
    settle = 0
  function render(size: Size, layout: Layout) {
    const now = performance.now()
    const moving = now - last < 145
    last = now
    clearTimeout(settle)
    draw(size, layout, moving)
    if (moving) settle = window.setTimeout(() => draw(size, layout, false), 155)
  }
  return {
    render,
    dispose() {
      clearTimeout(settle)
      for (const object of [cloud, strands, local, cores, threads]) {
        object.geometry.dispose()
        object.material.dispose()
      }
      renderer.dispose()
    },
  }
}

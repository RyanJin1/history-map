import { addEarlyHistory } from './early'
import type { Atlas } from '../domain/types'

// A classic script can load local data from file://. Each script returns its
// payload on its own element, without installing a global variable or callback.
export function loadAsset<T>(src: string) {
  return new Promise<T>((resolve, reject) => {
    const script: HTMLScriptElement & { payload?: T } = document.createElement('script')
    script.src = src
    const finish = () => {
      script.remove()
      if (script.payload != null) resolve(script.payload)
      else reject(new Error('无法加载 ' + src))
    }
    script.onload = script.onerror = finish
    document.head.append(script)
  })
}
async function readAtlas() {
  const [atlas, coastlines] = await Promise.all([
    loadAsset<Atlas>('assets/atlas.js'),
    loadAsset<number[][]>('assets/coast.js'),
  ])
  if (!atlas.phases?.length || !atlas.polys?.length || !coastlines[7]) throw new Error('地图数据不完整')
  addEarlyHistory(atlas)
  return { atlas, coastlines }
}
export type MapData = Awaited<ReturnType<typeof readAtlas>>
let pending: Promise<MapData> | undefined
export function loadAtlas() {
  return (pending ??= readAtlas().catch((error) => {
    pending = undefined
    throw error
  }))
}

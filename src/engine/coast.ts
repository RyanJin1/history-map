import type { Atlas } from '../domain/types'
export function pathOf(rings: number[][], closed = true) {
  const path = new Path2D()
  for (const ring of rings) {
    path.moveTo(ring[0], ring[1])
    for (let i = 2; i < ring.length; i += 2) path.lineTo(ring[i], ring[i + 1])
    if (closed) path.closePath()
  }
  return path
}
export function createCoast(atlas: Atlas, coastlines: number[][]) {
  const waterways = atlas.water.map(([type, rank, from, to, rings]) => ({
    lake: type === 'lakes',
    rank,
    from,
    to,
    path: pathOf(rings, type === 'lakes'),
  }))
  // Split long coastlines so offscreen stretches can be skipped at high zoom.
  function shoreSegments(lines: number[][]) {
    const segments = []
    for (const line of lines) {
      for (let i = 0; i < line.length - 2; i += 256) {
        const part = line.slice(i, i + 258)
        const xs = part.filter((_, k) => k % 2 === 0),
          ys = part.filter((_, k) => k % 2)
        segments.push({
          west: Math.min(...xs),
          east: Math.max(...xs),
          south: Math.min(...ys),
          north: Math.max(...ys),
          path: pathOf([part], false),
        })
      }
    }
    return segments
  }
  // Replace the modern coast from the Yalu to the Gulf of Tonkin with the
  // actual coastal vertices used by the atlas. Keep all inland borders intact.
  const pointIndex = (line: number[], x: number, y: number) =>
    line.findIndex((v, i) => !(i % 2) && v === x && line[i + 1] === y)
  // The source clips the Eurasian/African landmass into five open arcs at
  // the edge of its extent. Reconnect them only for the terrain clipping path.
  const continent = [7, 2, 3, 4, 6].map((i) => coastlines[i])
  const mainland = continent[0]
  const northJoin = pointIndex(mainland, 124.118, 39.833)
  const southJoin = pointIndex(mainland, 107.991, 21.548)
  const northShore = mainland.slice(0, northJoin),
    southShore = mainland.slice(southJoin)
  // Hainan, Taiwan and delta islands are supplied by the atlas instead.
  const replacedIslands = new Set([
    '111.011,19.684',
    '121.906,24.95',
    '121.844,31.608',
    '119.881,32.125',
    '118.633,39.075',
  ])
  const offshore = coastlines.filter((l) => !continent.includes(l) && !replacedIslands.has(l[0] + ',' + l[1]))
  const shore = shoreSegments([...offshore, ...continent.slice(1), northShore, southShore])
  function referenceRings(year: number) {
    const stage = atlas.phases.find((s) => s.year === year)
    if (!stage) throw new Error('缺少海岸线参考阶段 ' + year)
    return atlas.polys[stage.areas[0][0]].rings
  }
  const shoreCache = new Map<number, { segments: ReturnType<typeof shoreSegments>; land: Path2D }>()
  function atlasShore(year: number) {
    // The 1898 snapshot uses a separate, simplified coastline.
    const ref = year < 220 ? 91 : year < 1127 ? 280 : year < 1853 ? 1759 : year === 1898 ? 1898 : 1946
    if (shoreCache.has(ref)) return shoreCache.get(ref)!
    const rings = referenceRings(ref)
    const line = rings.find((r) => pointIndex(r, 108.03, 21.55) >= 0)
    if (!line) throw new Error('海岸线缺少连接点 ' + ref)
    const coast = northShore.slice(-2)
    const end = pointIndex(line, 108.03, 21.55)
    for (let i = pointIndex(line, 124.11, 39.89); i >= end; i -= 2) coast.push(line[i], line[i + 1])
    coast.push(...southShore.slice(0, 2))
    const islands = rings.filter((r) => r !== line && r[1] < 36)
    // Some reference territories exclude Taiwan. Always keep the island
    // on the base layer regardless of the selected political boundaries.
    const taiwan = (r: number[]) => pointIndex(r, 120.44, 22.44) >= 0
    if (!islands.some(taiwan)) islands.push(referenceRings(1759).find(taiwan)!)
    let clip: Path2D | undefined
    const result = {
      segments: shoreSegments([coast, ...islands]),
      // The raster includes a modern shoreline halo. Show only the land
      // inside the same outline used by the vector layer for this period.
      get land() {
        if (!clip) {
          const outline = northShore.concat(coast, southShore, ...continent.slice(1))
          clip = pathOf([outline, ...offshore, ...islands])
        }
        return clip
      },
    }
    shoreCache.set(ref, result)
    return result
  }
  return { waterways, shore, atlasShore }
}

export type Waterways = ReturnType<typeof createCoast>['waterways']

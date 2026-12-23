import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

// Bundle the same projection and early phases used by the browser. Pack
// horizontal runs once per polygon rather than exporting one full raster per stage.
export async function prepareInsights(directory) {
  const bundle = async (entry) =>
    (await build({ entryPoints: [entry], bundle: true, write: false, minify: true, format: 'esm' }))
      .outputFiles[0].text
  const load = async (entry) =>
    import('data:text/javascript;base64,' + Buffer.from(await bundle(entry)).toString('base64'))
  const [{ addEarlyHistory }, { scan }, worker] = await Promise.all([
    load('src/data/early.ts'),
    load('src/insights/grid.ts'),
    bundle('src/insights/worker.ts'),
  ])
  const raw = readFileSync('assets/atlas.js', 'utf8')
  const atlas = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  addEarlyHistory(atlas)
  const runs = Uint32Array.from(
    atlas.polys.flatMap((poly) => {
      const ranges = scan(poly)
      return [ranges.length, ...ranges]
    }),
  )
  mkdirSync(directory, { recursive: true })
  const data = { worker, runs: Buffer.from(runs.buffer).toString('base64') }
  writeFileSync(directory + '/insights.js', 'document.currentScript.payload=' + JSON.stringify(data))
}

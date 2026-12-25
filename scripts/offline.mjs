import { prepareInsights } from './insights.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
await build({
  entryPoints: ['src/offline.tsx'],
  outfile: 'offline/app.js',
  platform: 'browser',
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_BASE_PATH': '""' },
})

// Keep the texture out of the startup bundle. file:// cannot read back
// pixels from a canvas that contains images loaded by filesystem path.
const image = readFileSync('assets/relief.webp').toString('base64')
writeFileSync('offline/texture.js', 'document.currentScript.payload="data:image/webp;base64,' + image + '"')
await prepareInsights('offline')

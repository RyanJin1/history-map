import { prepareInsights } from './insights.mjs'
import { cpSync, readFileSync } from 'node:fs'

// Keep the same relative URLs for HTTP and file://, including source notes.
const sources = readFileSync('SOURCES.md', 'utf8')
const references = Array.from(sources.matchAll(/\]\((src\/[\w./-]+)\)/g), (m) => m[1])
for (const file of ['assets', 'seal.svg', 'style.css', 'SOURCES.md', ...references]) {
  cpSync(file, 'public/' + file, { recursive: true })
}
await prepareInsights('public')

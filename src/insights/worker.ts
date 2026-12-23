import { aggregate } from './aggregate'
import type { Frame } from './grid'

let spans: Uint32Array[]
self.onmessage = ({ data }: MessageEvent<{ runs?: Uint32Array; stages?: Frame[]; id?: number }>) => {
  if (data.runs) {
    const runs = data.runs
    spans = []
    for (let i = 0; i < runs.length; i += runs[i] + 1) spans.push(runs.subarray(i + 1, i + 1 + runs[i]))
  }
  if (!data.stages) return
  const result = aggregate(data.stages, spans)
  self.postMessage(
    { result, id: data.id },
    {
      transfer: [
        result.border.buffer,
        result.changes.buffer,
        result.coverage.buffer,
        result.dominance.buffer,
        result.longest.buffer,
      ],
    },
  )
}

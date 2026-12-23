import { useEffect, useState } from 'react'
import { loadAsset } from '../data/loader'
import { frames, type Analysis } from './grid'
import type { Stage } from './model'

type Resource = { worker: string; runs: string }
type State = { stages: Stage[]; result?: Analysis; error?: boolean }
let resource: Promise<Resource> | undefined
function load() {
  const folder = location.protocol === 'file:' ? 'offline/' : ''
  return (resource ??= loadAsset<Resource>(folder + 'insights.js').catch((error) => {
    resource = undefined
    throw error
  }))
}
export function useAnalysis(stages: Stage[]) {
  const [state, setState] = useState<State>()
  const [retry, setRetry] = useState(0)
  const [worker, setWorker] = useState<Worker>()
  useEffect(() => {
    let disposed = false,
      thread: Worker | undefined,
      url: string | undefined
    load()
      .then(({ worker, runs }) => {
        if (disposed) return
        url = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }))
        thread = new Worker(url)
        const data = Uint8Array.from(atob(runs), (c) => c.charCodeAt(0))
        thread.postMessage({ runs: new Uint32Array(data.buffer) }, [data.buffer])
        setWorker(thread)
      })
      .catch(() => {
        if (!disposed) setState({ stages, error: true })
      })
    return () => {
      disposed = true
      thread?.terminate()
      if (url) URL.revokeObjectURL(url)
    }
  }, [retry])
  useEffect(() => {
    if (!worker) return
    const id = performance.now()
    worker.onmessage = ({ data }) => {
      if (data.id === id) setState({ stages, result: data.result })
    }
    worker.onerror = () => setState({ stages, error: true })
    const timer = window.setTimeout(() => worker.postMessage({ stages: frames(stages), id }), 110)
    return () => {
      clearTimeout(timer)
      worker.onmessage = worker.onerror = null
    }
  }, [worker, stages])
  return {
    result: state?.stages === stages ? state.result : undefined,
    error: state?.error,
    retry() {
      setState(undefined)
      setWorker(undefined)
      setRetry((r) => r + 1)
    },
  }
}

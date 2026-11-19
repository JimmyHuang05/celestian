export function prepareMapPlusData(data, signal) {
  if (typeof OffscreenCanvas !== 'function' || typeof Worker !== 'function') return null
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    let worker
    try { worker = new Worker(new URL('./paint-preparation-worker.js', import.meta.url), { type: 'module' }) }
    catch { resolve(null); return }
    const finish = (callback, value) => {
      signal.removeEventListener('abort', abort)
      worker.terminate()
      callback(value)
    }
    const abort = () => finish(reject, signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    worker.onmessage = ({ data: result }) => {
      if (result.error) finish(reject, Error(result.error))
      else finish(resolve, result)
    }
    worker.onerror = worker.onmessageerror = () => finish(resolve, null)
    try { worker.postMessage(data) }
    catch { finish(resolve, null) }
  })
}

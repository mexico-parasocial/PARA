import {type Worker} from 'node:cluster'
import {once} from 'node:events'
import {createServer} from 'node:http'

import {createHttpTerminator} from 'http-terminator'
import {AggregatorRegistry, type Registry} from 'prom-client'

type Snapshot = Awaited<ReturnType<Registry['getMetricsAsJSON']>>
type MetricMessage =
  | {kind: 'ogcard-metrics-request'; id: number}
  | {kind: 'ogcard-metrics-result'; id: number; snapshot?: Snapshot}

let requestId = 0

export function serveWorkerMetrics(registry: Registry) {
  function onMessage(message: MetricMessage) {
    if (message?.kind !== 'ogcard-metrics-request') return

    const reply = (snapshot?: Snapshot) => {
      if (process.connected) {
        process.send?.(
          {kind: 'ogcard-metrics-result', id: message.id, snapshot},
          () => {},
        )
      }
    }
    void registry.getMetricsAsJSON().then(reply, () => reply())
  }
  process.on('message', onMessage)
  return () => process.off('message', onMessage)
}

export async function collectWorkerMetrics(
  workers: Worker[],
  shutdown: AbortSignal,
) {
  const id = ++requestId
  const signal = AbortSignal.any([shutdown, AbortSignal.timeout(5000)])
  const collection = new AbortController()
  const snapshots = await Promise.all(
    workers.map(
      worker =>
        new Promise<Snapshot>((resolve, reject) => {
          function fail(err?: unknown) {
            reject(err ?? new Error('Metrics worker disconnected'))
          }

          function onMessage(message: MetricMessage) {
            if (message?.kind !== 'ogcard-metrics-result' || message.id !== id)
              return
            if (message.snapshot) resolve(message.snapshot)
            else fail(new Error('Worker could not collect metrics'))
          }

          const onAbort = () => fail(signal.reason)
          const cleanup = () => {
            worker.off('message', onMessage)
            worker.off('disconnect', fail)
            worker.off('exit', fail)
            signal.removeEventListener('abort', onAbort)
          }
          collection.signal.addEventListener('abort', cleanup, {once: true})

          if (signal.aborted || !worker.isConnected() || worker.isDead()) {
            fail(signal.reason)
            return
          }
          worker.on('message', onMessage)
          worker.once('disconnect', fail)
          worker.once('exit', fail)
          signal.addEventListener('abort', onAbort, {once: true})
          worker.send({kind: 'ogcard-metrics-request', id}, err => {
            if (err) fail(err)
          })
        }),
    ),
  ).finally(() => collection.abort())

  if (signal.aborted) throw signal.reason
  if (workers.some(worker => !worker.isConnected() || worker.isDead())) {
    throw new Error('Metrics worker disconnected during collection')
  }
  return AggregatorRegistry.aggregate(snapshots)
}

export async function startMetricsServer(
  port: number,
  contentType: string,
  collect: () => Promise<string>,
) {
  const server = createServer(async (req, res) => {
    if (req.method !== 'GET' || req.url?.split('?')[0] !== '/metrics') {
      res.writeHead(404).end()
      return
    }
    try {
      const metrics = await collect()
      res.writeHead(200, {'Content-Type': contentType}).end(metrics)
    } catch {
      res.writeHead(503).end('Worker metrics unavailable\n')
    }
  }).listen(port)
  await once(server, 'listening')
  const terminator = createHttpTerminator({
    server,
    gracefulTerminationTimeout: 2000,
  })
  return {server, stop: () => terminator.terminate()}
}

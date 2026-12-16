import {useLayoutEffect, useMemo, useRef, useState} from 'react'

const DEFAULT_HEIGHT = 180

type RowMeasurement = {height: number; text: string}
type RowWindow = {start: number; end: number; firstKey?: string}

// Keep measurements across web stack remounts, scoped to the viewer and list.
const MAX_CACHED_ROWS = 3000
const measurementCache = new Map<string, RowMeasurement>()

function saveMeasurement(key: string, measurement: RowMeasurement) {
  measurementCache.delete(key)
  measurementCache.set(key, measurement)
  if (measurementCache.size > MAX_CACHED_ROWS) {
    const oldest = measurementCache.keys().next().value
    if (oldest !== undefined) measurementCache.delete(oldest)
  }
}

function usesNativeAnchoring(marker: HTMLElement, root?: HTMLElement | null) {
  if (typeof CSS === 'undefined' || !CSS.supports('overflow-anchor', 'auto')) {
    return false
  }
  let node: HTMLElement | null = marker.parentElement
  while (node) {
    if (getComputedStyle(node).overflowAnchor === 'none') return false
    if (node === root) break
    node = node.parentElement
  }
  return true
}

export function useListVirtualizer({
  enabled,
  cacheScope,
  keys,
  initialNumToRender = 10,
  scrollRoot,
  rowNodes,
}: {
  enabled: boolean
  cacheScope?: string
  keys: string[]
  initialNumToRender?: number
  scrollRoot: React.RefObject<HTMLElement | null> | null
  rowNodes: React.RefObject<Map<number, HTMLElement>>
}) {
  const marker = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState<RowWindow>({
    start: 0,
    end: initialNumToRender,
  })
  const [measured, setMeasured] = useState<{
    scope?: string
    rows: Map<string, RowMeasurement>
  }>()
  const measurements = useMemo(() => {
    const rows = new Map<string, RowMeasurement>()
    if (!enabled) return rows
    for (const key of keys) {
      const row =
        (measured?.scope === cacheScope
          ? measured?.rows.get(key)
          : undefined) ??
        (cacheScope && measurementCache.get(JSON.stringify([cacheScope, key])))
      if (row) rows.set(key, row)
    }
    return rows
  }, [cacheScope, enabled, keys, measured])
  const pendingAdjustment = useRef(0)

  const anchorIndex = range.firstKey ? keys.indexOf(range.firstKey) : -1
  const shift = anchorIndex < 0 ? 0 : anchorIndex - range.start
  const start = enabled
    ? Math.max(0, Math.min(keys.length, range.start + shift))
    : 0
  const end = enabled
    ? Math.max(start, Math.min(keys.length, range.end + shift))
    : keys.length

  let measuredHeight = 0
  for (const entry of measurements.values()) measuredHeight += entry.height
  const estimate = measurements.size
    ? measuredHeight / measurements.size
    : DEFAULT_HEIGHT

  const offsets = useMemo(() => {
    const values = [0]
    for (const key of keys) {
      values.push(
        values[values.length - 1] + (measurements.get(key)?.height || estimate),
      )
    }
    return values
  }, [keys, measurements, estimate])

  useLayoutEffect(() => {
    const amount = pendingAdjustment.current
    pendingAdjustment.current = 0
    if (enabled && amount && marker.current?.getClientRects().length) {
      const scroller = scrollRoot?.current ?? window
      scroller.scrollBy({top: amount, behavior: 'instant'})
    }
  }, [enabled, measured, scrollRoot])

  useLayoutEffect(() => {
    const element = marker.current
    if (!enabled || !element || typeof ResizeObserver === 'undefined') return

    const root = scrollRoot?.current
    let frame = 0

    const measure = () => {
      frame = 0
      if (!element.getClientRects().length) return
      const rootRect = root?.getBoundingClientRect()
      const viewportHeight = root?.clientHeight ?? window.innerHeight
      const top =
        (rootRect?.top ?? 0) +
        (root?.clientTop ?? 0) -
        element.getBoundingClientRect().top

      let nextMeasurements: Map<string, RowMeasurement> | undefined
      let focusedRow: number | undefined
      let adjustment = 0
      for (const [index, node] of rowNodes.current) {
        const key = keys[index]
        if (key === undefined || !node.getClientRects().length) continue
        const height = node.getBoundingClientRect().height
        const text = node.textContent ?? ''
        const previous = measurements.get(key)
        if (height !== previous?.height || text !== previous.text) {
          if (height <= 0) continue
          const row = {height, text}
          nextMeasurements ??= new Map(measurements)
          nextMeasurements.set(key, row)
          if (cacheScope)
            saveMeasurement(JSON.stringify([cacheScope, key]), row)
          if (offsets[index + 1] <= top) {
            adjustment += height - (previous?.height ?? estimate)
          }
        }
        if (document.activeElement && node.contains(document.activeElement)) {
          focusedRow = index
        }
      }
      if (nextMeasurements) {
        if (adjustment && !usesNativeAnchoring(element, root)) {
          pendingAdjustment.current += adjustment
        }
        setMeasured({scope: cacheScope, rows: nextMeasurements})
      }

      // Keep extra rows around the viewport, and update the window in chunks.
      const bottom = top + viewportHeight
      if (
        (start === 0 || offsets[start] <= top - viewportHeight / 2) &&
        (end === keys.length || offsets[end] >= bottom + viewportHeight / 2)
      ) {
        return
      }
      const targetTop = top - viewportHeight * 1.5
      const targetBottom = bottom + viewportHeight * 1.5
      let nextStart = 0
      while (nextStart < keys.length && offsets[nextStart + 1] <= targetTop) {
        nextStart++
      }
      let nextEnd = nextStart
      while (nextEnd < keys.length && offsets[nextEnd] < targetBottom) {
        nextEnd++
      }
      if (focusedRow !== undefined) {
        nextStart = Math.min(focusedRow, nextStart)
        nextEnd = Math.max(focusedRow + 1, nextEnd)
      }
      const firstKey = keys[nextStart]
      setRange(previous =>
        previous.start === nextStart &&
        previous.end === nextEnd &&
        previous.firstKey === firstKey
          ? previous
          : {start: nextStart, end: nextEnd, firstKey},
      )
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const scroller = root ?? window
    scroller.addEventListener('scroll', schedule, {passive: true})
    window.addEventListener('resize', schedule)
    const observer = new ResizeObserver(schedule)
    if (element.parentElement) observer.observe(element.parentElement)
    for (const node of rowNodes.current.values()) observer.observe(node)
    schedule()
    return () => {
      observer.disconnect()
      scroller.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [
    cacheScope,
    enabled,
    estimate,
    keys,
    measurements,
    offsets,
    start,
    end,
    rowNodes,
    scrollRoot,
  ])

  function scrollOffsetForIndex(index: number) {
    const element = marker.current
    const offset = offsets[index]
    if (!element || offset === undefined || index >= keys.length) return
    const root = scrollRoot?.current
    return (
      offset +
      element.getBoundingClientRect().top +
      (root
        ? root.scrollTop - root.getBoundingClientRect().top - root.clientTop
        : window.scrollY)
    )
  }

  return {start, end, marker, offsets, measurements, scrollOffsetForIndex}
}

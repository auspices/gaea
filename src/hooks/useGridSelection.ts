import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
} from 'react'

type Point = { x: number; y: number }
type Box = { left: number; top: number; width: number; height: number }

function toggle(set: Set<number>, index: number) {
  if (set.has(index)) set.delete(index)
  else set.add(index)
}

function boxBetween(start: Point, end: Point): Box {
  return {
    left: Math.min(start.x, end.x),
    top: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

// A virtual row can unmount mid-drag. Derive all hit cells from one mounted tile.
function gridGeometry(list: HTMLElement) {
  const tile = list.querySelector<HTMLElement>('.grid-tile')
  if (!tile) return
  const style = getComputedStyle(list)
  const columns = style.gridTemplateColumns.split(' ').length
  const { width, height, left, top } = tile.getBoundingClientRect()
  const dx = width + parseFloat(style.columnGap)
  const dy = height + parseFloat(style.rowGap)
  const index = Number(tile.dataset.index)
  const x = left + scrollX - (index % columns) * dx
  const y = top + scrollY - Math.floor(index / columns) * dy
  return (box: Box, total: number, visit: (index: number) => void) => {
    const firstCol = Math.max(0, Math.ceil((box.left - x - width) / dx))
    const lastCol = Math.min(
      columns - 1,
      Math.floor((box.left + box.width - x) / dx)
    )
    const firstRow = Math.max(0, Math.ceil((box.top - y - height) / dy))
    const lastRow = Math.min(
      Math.ceil(total / columns) - 1,
      Math.floor((box.top + box.height - y) / dy)
    )
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const i = row * columns + col
        if (i < total) visit(i)
      }
    }
  }
}

export function useGridSelection(total: number) {
  const root = useRef<HTMLDivElement>(null)
  const anchor = useRef<number | undefined>(undefined)
  const [selected, setSelected] = useState(() => new Set<number>())
  const [box, setBox] = useState<Box>()
  const clear = useCallback(() => {
    anchor.current = undefined
    setSelected((current) => (current.size ? new Set<number>() : current))
  }, [])
  useEffect(() => {
    clear()
  }, [clear, total])

  const select = useCallback((index: number, event: MouseEvent) => {
    const additive = event.metaKey || event.ctrlKey
    const start = anchor.current
    if (event.shiftKey && start !== undefined) {
      setSelected((previous) => {
        const next = new Set(additive ? previous : [])
        for (let i = Math.min(index, start); i <= Math.max(index, start); i++)
          next.add(i)
        return next
      })
    } else {
      anchor.current = index
      const multiple =
        additive ||
        event.detail === 0 ||
        ('pointerType' in event.nativeEvent &&
          event.nativeEvent.pointerType === 'touch')
      setSelected((previous) => {
        const next = new Set(multiple ? previous : [])
        toggle(next, index)
        return next
      })
    }
  }, [])
  const currentSelection = useEffectEvent(() => selected)
  useEffect(() => {
    let stop: (() => void) | undefined
    function down(event: PointerEvent) {
      const node = root.current
      const target = event.target
      if (
        !node ||
        !(target instanceof Element) ||
        event.button !== 0 ||
        !event.isPrimary
      )
        return
      if (
        target.closest('[data-selection-controls]') ||
        document.querySelector('[role="dialog"]')
      )
        return
      stop?.()
      const file = target.closest('.iris-file')
      const inGrid =
        node.contains(target) || node.closest('.grid-section')?.contains(target)
      if (
        !inGrid ||
        (!file && target.closest('button,a,input,textarea,[contenteditable]'))
      ) {
        clear()
        return
      }
      const additive = event.metaKey || event.ctrlKey
      const base = currentSelection()
      if (!file && !additive && !event.shiftKey) clear()
      if (event.pointerType === 'touch') return
      const start = { x: event.pageX, y: event.pageY }
      const list = node.querySelector<HTMLElement>('.iris-files')
      if (!list) return
      const hitTest = gridGeometry(list)
      if (!hitTest) return
      let dragging = false
      let frame = 0
      let x = event.clientX,
        y = event.clientY
      function draw() {
        const rect = boxBetween(start, { x: x + scrollX, y: y + scrollY })
        setBox({ ...rect, left: rect.left - scrollX, top: rect.top - scrollY })
        const next = new Set(additive || event.shiftKey ? base : [])
        hitTest!(rect, total, (i) => (additive ? toggle(next, i) : next.add(i)))
        setSelected(next)
        anchor.current = next.values().next().value
      }
      function tick() {
        frame = 0
        const speed = Math.min(0, y - 40) + Math.max(0, y - innerHeight + 40)
        if (speed) {
          const before = scrollY
          window.scrollBy(
            0,
            Math.sign(speed) * Math.min(24, Math.ceil(Math.abs(speed) / 2))
          )
          if (scrollY !== before) schedule()
        }
        draw()
      }
      function schedule() {
        if (dragging && !frame) frame = requestAnimationFrame(tick)
      }
      const move = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return
        x = e.clientX
        y = e.clientY
        if (!dragging) {
          if (Math.hypot(e.pageX - start.x, e.pageY - start.y) < 5) return
          dragging = true
          // Keep the selection active when the starting tile scrolls out and unmounts.
          list.focus({ preventScroll: true })
          // Capture on the wrapper so releasing over a button cannot click it.
          node.setPointerCapture(e.pointerId)
        }
        schedule()
      }
      function finish(e: PointerEvent) {
        if (e.pointerId !== event.pointerId) return
        if (dragging) draw()
        stop?.()
      }
      const listeners = new AbortController()
      const options = { signal: listeners.signal }
      stop = () => {
        listeners.abort()
        cancelAnimationFrame(frame)
        if (node.hasPointerCapture(event.pointerId))
          node.releasePointerCapture(event.pointerId)
        setBox(undefined)
        stop = undefined
      }
      window.addEventListener('pointermove', move, options)
      window.addEventListener('scroll', schedule, options)
      window.addEventListener('pointerup', finish, options)
      window.addEventListener('pointercancel', stop, options)
      window.addEventListener('blur', stop, options)
    }
    function key(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        document.querySelector('[role="dialog"],[role="menu"]')
      )
        return
      if (event.key === 'Escape') {
        stop?.()
        clear()
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === 'a' &&
        event.target instanceof Element &&
        root.current?.contains(event.target)
      ) {
        event.preventDefault()
        anchor.current = 0
        setSelected(new Set(Array.from({ length: total }, (_, i) => i)))
      }
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', key)
    return () => {
      stop?.()
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('keydown', key)
    }
  }, [clear, total])
  return { selected, select, clear, root, box }
}

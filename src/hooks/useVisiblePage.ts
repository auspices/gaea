import { useCallback, useState } from 'react'
import { useLocation } from 'react-router-dom'

function positiveInt(value: string | string[] | undefined, fallback: number) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : fallback
}

// Three rows, with two columns on phones. Keep the page size stable on resize.
export function gridPageSize() {
  if (typeof window === 'undefined') return 12
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const width = document.documentElement.clientWidth / rem
  const inset = width >= 62 ? 1.5 : width >= 48 ? 0.5 : 0
  const columns = Math.floor((width - inset + 1) / 17)
  return Math.max(2, Math.min(9, columns)) * 3
}

export function useInitialIndex(total: number, defaultPer: number) {
  const { search, state } = useLocation()
  const params = new URLSearchParams(search)
  const page = positiveInt(params.get('page') ?? undefined, 1)
  const per = positiveInt(params.get('per') ?? undefined, defaultPer)
  const index = Number(state?.index ?? params.get('index') ?? NaN)
  const start =
    Number.isSafeInteger(index) && index >= 0 ? index : (page - 1) * per
  return Math.max(0, Math.min(total - 1, start))
}

// Virtuoso can mount measurement probes and partial rows outside the viewport.
// Read cached pages immediately. Let fast scrolls pass before requesting a page.
export function useVisiblePage(index: number, per: number) {
  const [visible, setVisible] = useState(false)
  const observe = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    let timer: number
    const observer = new IntersectionObserver((entries) => {
      window.clearTimeout(timer)
      if (entries[entries.length - 1].isIntersecting) {
        timer = window.setTimeout(() => setVisible(true), 70)
      } else setVisible(false)
    })
    observer.observe(node)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [])
  return {
    observe,
    offset: index % per,
    variables: { page: Math.floor(index / per) + 1, per },
    fetchPolicy: visible ? ('cache-first' as const) : ('cache-only' as const),
  }
}

import { createPortal } from 'react-dom'
import { useGridSelection } from '../hooks/useGridSelection'
import { GridActions } from './GridActions'
import type { GridSource } from './gridBatch'
import { useGridRefresh } from '../hooks/useGridRefresh'
import { useRefetch } from '../hooks/useRefetch'
import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
  type MouseEvent,
  type RefObject,
} from 'react'
import { useLocation } from 'react-router-dom'
import {
  VirtuosoGrid,
  type GridListProps,
  type GridStateSnapshot,
  type VirtuosoGridHandle,
} from 'react-virtuoso'
import { gridPageSize, useInitialIndex } from '../hooks/useVisiblePage'

const components = {
  List: ({ context, ...props }: GridListProps & { context: string }) => (
    <div {...props} role="group" aria-label={context} tabIndex={-1} />
  ),
}

// Keep recent Back/Forward positions without retaining any tile DOM.
const gridSnapshots = new Map<string, GridStateSnapshot>()
const MAX_SNAPSHOTS = 50

export type TileLocation = {
  index: number
  per: number
  selected: boolean
  select: (index: number, event: MouseEvent) => void
  focusRef?: (node: HTMLElement | null) => void
}
type Props = {
  source: GridSource
  total: number
  label: string
  legacyPer?: number
  gridRef?: RefObject<VirtuosoGridHandle | null>
  children: (location: TileLocation) => ReactNode
}
export function VirtualGrid({
  source,
  total,
  label,
  legacyPer,
  gridRef,
  children,
}: Props) {
  const refresh = useGridRefresh(source)
  useRefetch({ refetch: refresh })
  const { key: entry } = useLocation()
  const [per] = useState(gridPageSize)
  const { selected, select, clear, box, root } = useGridSelection(total)
  const start = useInitialIndex(total, legacyPer ?? per)
  const [restore] = useState(() => gridSnapshots.get(entry) ?? null)
  const localGrid = useRef<VirtuosoGridHandle>(null)
  const grid = gridRef ?? localGrid
  const firstVisible = useRef(0)
  const [focusIndex, setFocusIndex] = useState<number>()
  const focusTile = useCallback((node: HTMLElement | null) => {
    if (!node) return
    node.focus()
    setFocusIndex(undefined)
  }, [])

  // The same pixel offset can be thousands of items away after a column change.
  useEffect(() => {
    let width = window.innerWidth
    let timer: number
    let anchor: number | undefined
    const resize = () => {
      if (width === window.innerWidth) return
      width = window.innerWidth
      anchor ??= firstVisible.current
      window.clearTimeout(timer)
      // Let Virtuoso measure the new viewport and tile dimensions first.
      timer = window.setTimeout(() => {
        if (anchor) grid.current?.scrollToIndex(anchor)
        anchor = undefined
      }, 60)
    }
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      window.clearTimeout(timer)
    }
  }, [grid])

  return (
    <>
      <div
        ref={root}
        className="selectable-grid"
        onDragStart={(event) => event.preventDefault()}
      >
        <VirtuosoGrid
          ref={grid}
          useWindowScroll
          totalCount={total}
          initialTopMostItemIndex={restore ? 0 : start}
          restoreStateFrom={restore}
          stateChanged={(snapshot) => {
            gridSnapshots.delete(entry)
            gridSnapshots.set(entry, snapshot)
            if (gridSnapshots.size > MAX_SNAPSHOTS) {
              const oldest = gridSnapshots.keys().next().value
              if (oldest !== undefined) gridSnapshots.delete(oldest)
            }
          }}
          rangeChanged={({ startIndex }) => {
            firstVisible.current = startIndex
          }}
          onKeyDown={(event) => {
            const target = event.target
            if (
              !(target instanceof HTMLElement) ||
              !target.matches('.iris-file')
            )
              return
            const files = target.closest<HTMLElement>('.iris-files')
            const index = Number(
              target.closest<HTMLElement>('.grid-tile')?.dataset.index
            )
            if (!files || !Number.isInteger(index)) return
            const columns =
              getComputedStyle(files).gridTemplateColumns.split(' ').length
            const steps: Record<string, number> = {
              ArrowLeft: -1,
              ArrowRight: 1,
              ArrowUp: -columns,
              ArrowDown: columns,
            }
            if (!(event.key in steps)) return
            event.preventDefault()
            const next = index + steps[event.key]
            if (next < 0 || next >= total) return
            setFocusIndex(next)
            if (!files.querySelector('[data-index="' + next + '"]'))
              grid.current?.scrollToIndex({ index: next, align: 'center' })
          }}
          context={label}
          components={components}
          listClassName="content-grid iris-files"
          itemClassName="grid-item"
          itemContent={(index) =>
            children({
              index,
              per,
              selected: selected.has(index),
              select,
              focusRef: index === focusIndex ? focusTile : undefined,
            })
          }
        />
      </div>
      {/* Blend against the whole page, outside the focused grid's stacking context. */}
      {box &&
        createPortal(
          <div className="selection-box" style={box} />,
          document.body
        )}
      <GridActions
        source={source}
        total={total}
        per={per}
        selected={selected}
        clear={clear}
        refresh={refresh}
      />
    </>
  )
}

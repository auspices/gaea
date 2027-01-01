import { Button, Skeleton } from '@auspices/iris'
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useApolloClient, useQuery } from '@apollo/client'
import { useLocation } from 'react-router-dom'
import {
  VirtuosoGrid,
  type GridListProps,
  type GridStateSnapshot,
  type VirtuosoGridHandle,
} from 'react-virtuoso'
import {
  gridPageSize,
  useInitialIndex,
  useVisiblePage,
} from '../hooks/useVisiblePage'
import { gql } from 'graphql-tag'
import {
  COLLECTION_CONTENT_COLLECTION_FRAGMENT,
  COLLECTION_CONTENT_CONTENT_FRAGMENT,
  CollectionContent,
} from './CollectionContent'
import {
  CollectionContentsGridQuery,
  CollectionContentsGridQueryVariables,
  HomeContentsQuery,
  HomeContentsQueryVariables,
} from '../generated/graphql'
import { useRefetch } from '../hooks'

export const COLLECTION_CONTENTS_GRID_FRAGMENT = gql`
  fragment CollectionContentsGridFragment on Collection {
    id
    ...CollectionContentCollectionFragment
    contents(page: $page, per: $per) {
      id
      ...CollectionContentContentFragment
    }
  }
  ${COLLECTION_CONTENT_CONTENT_FRAGMENT}
  ${COLLECTION_CONTENT_COLLECTION_FRAGMENT}
`

export const COLLECTION_CONTENTS_GRID_QUERY = gql`
  query CollectionContentsGridQuery($id: ID!, $page: Int, $per: Int) {
    me {
      id
      collection(id: $id) {
        id
        ...CollectionContentsGridFragment
      }
    }
  }
  ${COLLECTION_CONTENTS_GRID_FRAGMENT}
`

const HOME_CONTENTS_QUERY = gql`
  query HomeContentsQuery($page: Int!, $per: Int!) {
    me {
      id
      contents(page: $page, per: $per, sortBy: CREATED_AT_DESC) {
        ...CollectionContentContentFragment
      }
    }
  }
  ${COLLECTION_CONTENT_CONTENT_FRAGMENT}
`

type GridProps = { total: number; collectionId?: string; owner: string }
const components = {
  List: ({
    context: _context,
    ...props
  }: GridListProps & { context?: unknown }) => (
    <div {...props} role="group" aria-label="Contents" />
  ),
}

// Keep recent Back/Forward positions without retaining any tile DOM.
const gridSnapshots = new Map<string, GridStateSnapshot>()
const MAX_SNAPSHOTS = 50

export function CollectionContentsGrid({
  collectionId,
  total,
  owner,
}: GridProps) {
  const { key: entry } = useLocation()
  const [per] = useState(gridPageSize)
  const start = useInitialIndex(total, per)
  const [restore] = useState(() => gridSnapshots.get(entry) ?? null)
  const [selected, setSelected] = useState(new Set<number>())
  const client = useApolloClient()
  // Discard stale offsets after inserts, moves and removals, including pages
  // with no mounted tiles. Only visible queries should hit the network again.
  const refresh = useCallback(
    () =>
      client.refetchQueries({
        updateCache(cache) {
          cache.evict({ id: owner, fieldName: 'contents' })
        },
        onQueryUpdated(query) {
          return query.options.fetchPolicy === 'cache-only'
            ? false
            : query.refetch()
        },
      }),
    [client, owner]
  )
  useRefetch({ refetch: refresh })
  useLayoutEffect(() => {
    client.cache.evict({ id: owner, fieldName: 'contents' })
  }, [client, owner])

  const toggle = useCallback((id: number) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const grid = useRef<VirtuosoGridHandle>(null)
  const firstVisible = useRef(0)
  const [focusIndex, setFocusIndex] = useState<number>()
  const focusTile = useCallback((node: HTMLButtonElement | null) => {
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
  }, [])

  return (
    <VirtuosoGrid
      ref={grid}
      useWindowScroll
      totalCount={total}
      initialTopMostItemIndex={restore ? 0 : Math.min(start, total - 1)}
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
          !(target instanceof HTMLButtonElement) ||
          !target.classList.contains('iris-file')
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
      components={components}
      listClassName="content-grid iris-files"
      itemClassName="grid-item"
      itemContent={(index) => (
        <GridTile
          index={index}
          per={per}
          collectionId={collectionId}
          focusRef={index === focusIndex ? focusTile : undefined}
          selected={selected}
          toggle={toggle}
        />
      )}
    />
  )
}

type TileProps = {
  index: number
  per: number
  collectionId?: string
  focusRef?: (node: HTMLButtonElement | null) => void
  selected: Set<number>
  toggle: (id: number) => void
}
const GridTile = memo(function GridTile({
  index,
  per,
  collectionId,
  selected,
  toggle,
  focusRef,
}: TileProps) {
  const { observe, offset, variables, fetchPolicy } = useVisiblePage(index, per)
  // Apollo coalesces queries for all mounted tiles on the same page.
  const { data, error, loading, refetch } = useQuery<
    CollectionContentsGridQuery | HomeContentsQuery,
    CollectionContentsGridQueryVariables | HomeContentsQueryVariables
  >(collectionId ? COLLECTION_CONTENTS_GRID_QUERY : HOME_CONTENTS_QUERY, {
    variables: collectionId ? { ...variables, id: collectionId } : variables,
    fetchPolicy,
  })
  const me = data?.me
  const collection = me && 'collection' in me ? me.collection : undefined
  const content =
    me && ('collection' in me ? me.collection.contents : me.contents)[offset]
  return (
    <div ref={observe} data-index={index} className="grid-tile">
      {content ? (
        <CollectionContent
          key={content.id}
          collection={collection}
          content={content}
          focusRef={focusRef}
          selected={selected.has(content.id)}
          toggle={() => toggle(content.id)}
        />
      ) : error && !loading ? (
        <Button onClick={() => refetch()}>try again</Button>
      ) : (
        <Skeleton className="tile-placeholder" />
      )}
    </div>
  )
})

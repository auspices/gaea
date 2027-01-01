import { Button, Skeleton } from '@auspices/iris'
import { useApolloClient, useQuery } from '@apollo/client'
import { gql } from 'graphql-tag'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router-dom'
import type { VirtuosoGridHandle } from 'react-virtuoso'
import { VirtualGrid, type TileLocation } from './VirtualGrid'
import type {
  CollectionTilesQuery,
  CollectionTilesQueryVariables,
} from '../generated/graphql'
import { HREFS, useContextualRef } from '../hooks'
import { useInitialIndex, useVisiblePage } from '../hooks/useVisiblePage'
import { COLLECTION_STUB_FRAGMENT } from './CollectionStub'
import {
  CollectionPreview,
  COLLECTION_PREVIEW_FRAGMENT,
} from './CollectionPreview'

const COLLECTION_TILES_QUERY = gql`
  query CollectionTilesQuery($page: Int!, $per: Int!) {
    me {
      id
      collections(page: $page, per: $per) {
        ...CollectionStubFragment
        ...CollectionPreviewFragment
      }
    }
  }
  ${COLLECTION_STUB_FRAGMENT}
  ${COLLECTION_PREVIEW_FRAGMENT}
`

const LEGACY_PER = 24

export function VirtualCollections({
  userId,
  total,
}: {
  userId: number
  total: number
}) {
  const initial = useInitialIndex(total, LEGACY_PER)
  const [highlight, setHighlight] = useState<number>()
  const grid = useRef<VirtuosoGridHandle>(null)
  const container = useRef<HTMLDivElement>(null)
  const { getContextualRef } = useContextualRef()
  const client = useApolloClient()
  useLayoutEffect(() => {
    client.cache.evict({ id: 'User:' + userId, fieldName: 'collections' })
  }, [client, userId])

  // The search input keeps focus while the highlighted tile moves across pages.
  const move = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.target !== getContextualRef('primaryInput').current ||
      (event.target instanceof HTMLInputElement && event.target.value !== '') ||
      event.defaultPrevented ||
      event.isComposing
    )
      return
    if (event.key === 'Enter' && highlight !== undefined) {
      const link = container.current?.querySelector<HTMLAnchorElement>(
        'a[data-highlighted]'
      )
      if (link) {
        event.preventDefault()
        link.click()
      }
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const next =
      highlight === undefined
        ? initial
        : Math.min(
            total - 1,
            Math.max(0, highlight + (event.key === 'ArrowDown' ? 1 : -1))
          )
    setHighlight(next)
    const tile = container.current?.querySelector<HTMLElement>(
      '.grid-tile[data-index="' + next + '"]'
    )
    if (tile) tile.scrollIntoView({ block: 'nearest' })
    else grid.current?.scrollToIndex({ index: next, align: 'center' })
  })
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      move(event)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  return (
    <div ref={container} className="grid-section">
      <VirtualGrid
        label="Collections"
        total={total}
        gridRef={grid}
        square
        legacyPer={LEGACY_PER}
      >
        {(location) => (
          <Channel {...location} highlighted={highlight === location.index} />
        )}
      </VirtualGrid>
    </div>
  )
}

function Channel({
  index,
  per,
  focusRef,
  highlighted,
}: TileLocation & { highlighted: boolean }) {
  const { observe, variables, offset, fetchPolicy } = useVisiblePage(index, per)
  const { data, error, loading, refetch } = useQuery<
    CollectionTilesQuery,
    CollectionTilesQueryVariables
  >(COLLECTION_TILES_QUERY, { variables, fetchPolicy })
  const collection = data?.me.collections[offset]
  return (
    <div className="grid-tile" ref={observe} data-index={index}>
      {collection ? (
        <Link
          ref={focusRef}
          to={HREFS.collection(collection.slug)}
          className="channel preview collection-preview"
          data-highlighted={highlighted || undefined}
          title={collection.updatedAt}
        >
          <span className="channel-title">{collection.title}</span>
          <span className="count">{collection.counts.contents || '∅'}</span>
          <CollectionPreview collection={collection} />
        </Link>
      ) : error && !loading ? (
        <Button onClick={() => refetch()}>try again</Button>
      ) : (
        <Skeleton className="tile-placeholder" />
      )}
    </div>
  )
}

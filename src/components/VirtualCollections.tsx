import { Button, Cell, Skeleton } from '@auspices/iris'
import { useApolloClient, useQuery } from '@apollo/client'
import { gql } from 'graphql-tag'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useLocation } from 'react-router-dom'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import type {
  CollectionRowsQuery,
  CollectionRowsQueryVariables,
} from '../generated/graphql'
import { useContextualRef } from '../hooks'
import { useInitialIndex, useVisiblePage } from '../hooks/useVisiblePage'
import { CollectionStub, COLLECTION_STUB_FRAGMENT } from './CollectionStub'

const COLLECTION_ROWS_QUERY = gql`
  query CollectionRowsQuery($page: Int!, $per: Int!) {
    me {
      id
      collections(page: $page, per: $per) {
        ...CollectionStubFragment
      }
    }
  }
  ${COLLECTION_STUB_FRAGMENT}
`

const PER = 24
const positions = new Map<string, number>()

export function VirtualCollections({
  userId,
  total,
}: {
  userId: number
  total: number
}) {
  const { key } = useLocation()
  const start = useInitialIndex(total, PER)
  const [initial] = useState(() =>
    Math.min(positions.get(key) ?? start, total - 1)
  )
  const [highlight, setHighlight] = useState<number>()
  const list = useRef<VirtuosoHandle>(null)
  const container = useRef<HTMLDivElement>(null)
  const { getContextualRef } = useContextualRef()
  const client = useApolloClient()
  useLayoutEffect(() => {
    client.cache.evict({ id: 'User:' + userId, fieldName: 'collections' })
  }, [client, userId])

  // The search input keeps focus while the highlighted row moves across pages.
  const move = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.target !== getContextualRef('primaryInput').current ||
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
    list.current?.scrollIntoView({ index: next })
  })
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      move(event)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  return (
    <div ref={container}>
      <Virtuoso
        ref={list}
        useWindowScroll
        totalCount={total}
        initialTopMostItemIndex={initial}
        rangeChanged={({ startIndex }) => {
          positions.delete(key)
          positions.set(key, startIndex)
          if (positions.size > 50) {
            const oldest = positions.keys().next().value
            if (oldest !== undefined) positions.delete(oldest)
          }
        }}
        itemContent={(index) => (
          <Row index={index} highlighted={highlight === index} />
        )}
      />
    </div>
  )
}

function Row({ index, highlighted }: { index: number; highlighted: boolean }) {
  const { observe, variables, offset, fetchPolicy } = useVisiblePage(index, PER)
  const { data, error, loading, refetch } = useQuery<
    CollectionRowsQuery,
    CollectionRowsQueryVariables
  >(COLLECTION_ROWS_QUERY, { variables, fetchPolicy })
  const collection = data?.me.collections[offset]
  return (
    <div className="virtual-row" ref={observe}>
      {collection ? (
        <CollectionStub collection={collection} highlighted={highlighted} />
      ) : error && !loading ? (
        <Button onClick={() => refetch()}>try again</Button>
      ) : (
        <Cell>
          <Skeleton className="row-placeholder" />
        </Cell>
      )}
    </div>
  )
}

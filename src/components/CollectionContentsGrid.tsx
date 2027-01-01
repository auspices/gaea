import { Button, Skeleton } from '@auspices/iris'
import { memo, useCallback, useLayoutEffect, useState } from 'react'
import { useApolloClient, useQuery } from '@apollo/client'
import { VirtualGrid, type TileLocation } from './VirtualGrid'
import { useVisiblePage } from '../hooks/useVisiblePage'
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

export function CollectionContentsGrid({
  collectionId,
  total,
  owner,
}: GridProps) {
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

  return (
    <VirtualGrid label="Contents" total={total}>
      {(location) => (
        <GridTile
          {...location}
          collectionId={collectionId}
          selected={selected}
          toggle={toggle}
        />
      )}
    </VirtualGrid>
  )
}
type TileProps = TileLocation & {
  collectionId?: string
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

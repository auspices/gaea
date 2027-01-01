import { Button, Skeleton } from '@auspices/iris'
import { memo } from 'react'
import { useQuery } from '@apollo/client'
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
  return (
    <VirtualGrid
      source={
        collectionId
          ? { kind: 'contents', owner, slug: collectionId }
          : { kind: 'home', owner }
      }
      label="Contents"
      total={total}
    >
      {(location) => <GridTile {...location} collectionId={collectionId} />}
    </VirtualGrid>
  )
}
type TileProps = TileLocation & {
  collectionId?: string
}
const GridTile = memo(function GridTile({
  index,
  per,
  collectionId,
  selected,
  select,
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
          item={content}
          focusRef={focusRef}
          selected={selected}
          onSelect={(event) => select(index, event)}
        />
      ) : error && !loading ? (
        <Button onClick={() => refetch()}>try again</Button>
      ) : (
        <Skeleton
          data-selected={selected || undefined}
          className="tile-placeholder"
        />
      )}
    </div>
  )
})

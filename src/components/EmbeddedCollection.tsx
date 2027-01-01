import { gql } from 'graphql-tag'
import { FC, useState } from 'react'
import { CollectionContentEntity } from './CollectionContentEntity'

import { gridPageSize } from '../hooks/useVisiblePage'
import { useQuery } from '@apollo/client'
import {
  EmbeddedCollectionQuery,
  EmbeddedCollectionQueryVariables,
} from '../generated/graphql'
import {
  COLLECTION_CONTENT_COLLECTION_FRAGMENT,
  COLLECTION_CONTENT_CONTENT_FRAGMENT,
} from './CollectionContent'

type EmbeddedCollectionProps = {
  id: number
}

export const EmbeddedCollection: FC<EmbeddedCollectionProps> = ({ id }) => {
  const [per] = useState(gridPageSize)

  const { data, loading, error } = useQuery<
    EmbeddedCollectionQuery,
    EmbeddedCollectionQueryVariables
  >(EMBEDDED_COLLECTION_QUERY, {
    variables: { id: `${id}`, per },
  })

  if (error) return null
  if (loading || !data) return null

  const {
    me: { collection },
  } = data

  return (
    <span className="content-grid embedded">
      {collection.contents.map(({ id, entity }) => (
        <span key={id}>
          <CollectionContentEntity entity={entity} />
        </span>
      ))}
    </span>
  )
}

export const EMBEDDED_COLLECTION_FRAGMENT = gql`
  fragment EmbeddedCollectionFragment on Collection {
    ...CollectionContentCollectionFragment
    contents(per: $per) {
      ...CollectionContentContentFragment
      id
    }
  }
  ${COLLECTION_CONTENT_COLLECTION_FRAGMENT}
  ${COLLECTION_CONTENT_CONTENT_FRAGMENT}
`

export const EMBEDDED_COLLECTION_QUERY = gql`
  query EmbeddedCollectionQuery($id: ID!, $per: Int) {
    me {
      id
      collection(id: $id) {
        ...EmbeddedCollectionFragment
        id
      }
    }
  }
  ${EMBEDDED_COLLECTION_FRAGMENT}
`

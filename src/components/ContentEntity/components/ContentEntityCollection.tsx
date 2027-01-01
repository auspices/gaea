import { Truncate } from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'

import { Link } from 'react-router-dom'
import { useHrefs } from '../../../hooks'
import { ContentEntityCollectionFragment } from '../../../generated/graphql'
import { EmbeddedCollection } from '../../EmbeddedCollection'

export const CONTENT_ENTITY_COLLECTION_FRAGMENT = gql`
  fragment ContentEntityCollectionFragment on Collection {
    id
    title
    slug
    updatedAt(relative: true)
    counts {
      contents
    }
  }
`

type ContentEntityCollectionProps = {
  collection: ContentEntityCollectionFragment
}

export const ContentEntityCollection: React.FC<
  ContentEntityCollectionProps
> = ({ collection }) => {
  const hrefs = useHrefs()
  return (
    <Link
      className="detail-link collection-preview"
      to={hrefs.collection(collection.slug)}
    >
      <Truncate>{collection.title}</Truncate>
      <span className="count">{collection.counts.contents || '∅'}</span>
      <EmbeddedCollection id={collection.id} />
      <span className="muted">{collection.updatedAt}</span>
    </Link>
  )
}

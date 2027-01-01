import { gql } from 'graphql-tag'
import type { CollectionContentEntityCollectionFragment } from '../../../generated/graphql'
import { Truncate } from '@auspices/iris'
import {
  CollectionPreview,
  COLLECTION_PREVIEW_FRAGMENT,
} from '../../CollectionPreview'
export const COLLECTION_CONTENT_ENTITY_COLLECTION_FRAGMENT = gql`
  fragment CollectionContentEntityCollectionFragment on Collection {
    __typename
    id
    label: toString(length: 35, from: CENTER)
    ...CollectionPreviewFragment
    slug
    title
    updatedAt(relative: true)
    name
    counts {
      contents
    }
  }
  ${COLLECTION_PREVIEW_FRAGMENT}
`
export function CollectionContentEntityCollection({
  collection,
}: {
  collection: CollectionContentEntityCollectionFragment
}) {
  return (
    <span className="preview collection-preview" title={collection.updatedAt}>
      <Truncate>{collection.name}</Truncate>
      <span className="count">{collection.counts.contents || '∅'}</span>
      <CollectionPreview collection={collection} />
    </span>
  )
}

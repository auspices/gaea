import { gql } from 'graphql-tag'
import type { CollectionContentEntityLinkFragment } from '../../../generated/graphql'
export const COLLECTION_CONTENT_ENTITY_LINK_FRAGMENT = gql`
  fragment CollectionContentEntityLinkFragment on Link {
    id
    url
    name: toString(length: 30, from: CENTER)
  }
`
export function CollectionContentEntityLink({
  link,
}: {
  link: CollectionContentEntityLinkFragment
}) {
  return (
    <span className="preview link-preview">
      <span>{link.name}</span>
    </span>
  )
}

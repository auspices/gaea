import { gql } from 'graphql-tag'
import type { CollectionContentEntityTextFragment } from '../../../generated/graphql'
export const COLLECTION_CONTENT_ENTITY_TEXT_FRAGMENT = gql`
  fragment CollectionContentEntityTextFragment on Text {
    id
    blurb: toString(length: 800)
  }
`
export function CollectionContentEntityText({
  text,
}: {
  text: CollectionContentEntityTextFragment
}) {
  return (
    <span className="preview text-preview">
      <span>{text.blurb}</span>
    </span>
  )
}

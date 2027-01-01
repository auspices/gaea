import { gql } from 'graphql-tag'
import type { CollectionContentEntityAttachmentFragment } from '../../../generated/graphql'
export const COLLECTION_CONTENT_ENTITY_ATTACHMENT_FRAGMENT = gql`
  fragment CollectionContentEntityAttachmentFragment on Attachment {
    id
    url
    fileSize
    contentType
  }
`
export function CollectionContentEntityAttachment({
  attachment,
}: {
  attachment: CollectionContentEntityAttachmentFragment
}) {
  return (
    <span className="preview attachment-preview">
      <span>
        {attachment.contentType} ({attachment.fileSize})
      </span>
    </span>
  )
}

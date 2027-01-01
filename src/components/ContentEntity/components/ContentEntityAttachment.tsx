import { Truncate, Placeholder } from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { ContentEntityAttachmentFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_ATTACHMENT_FRAGMENT = gql`
  fragment ContentEntityAttachmentFragment on Attachment {
    id
    url
    name: toString(length: 35, from: CENTER)
    fileSize
    contentType
  }
`

type ContentEntityAttachmentProps = {
  attachment: ContentEntityAttachmentFragment
}

export const ContentEntityAttachment: React.FC<
  ContentEntityAttachmentProps
> = ({ attachment }) => {
  return (
    <a
      className="detail-link muted"
      href={attachment.url}
      rel="noreferrer"
      target="_blank"
    >
      <Truncate>
        open &lt;{attachment.name}&gt; {attachment.contentType} (
        {attachment.fileSize}) in new tab
      </Truncate>
      <Placeholder className="grow" />
    </a>
  )
}

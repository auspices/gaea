import React from 'react'
import { gql } from 'graphql-tag'
import { MenuItem } from '@auspices/iris'
import { ActionMenu } from '../../ActionMenu'
import { ContentEntityHeaderAttachmentFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_HEADER_ATTACHMENT_FRAGMENT = gql`
  fragment ContentEntityHeaderAttachmentFragment on Attachment {
    id
    url
    name: toString(length: 35, from: CENTER)
  }
`

export type ContentEntityHeaderAttachmentProps = {
  attachment: ContentEntityHeaderAttachmentFragment
}

export const ContentEntityHeaderAttachment: React.FC<
  ContentEntityHeaderAttachmentProps
> = ({ attachment }) => {
  return (
    <ActionMenu label={attachment.name}>
      <MenuItem asChild>
        <a rel="noreferrer" href={attachment.url} target="_blank">
          open in new tab
        </a>
      </MenuItem>
    </ActionMenu>
  )
}

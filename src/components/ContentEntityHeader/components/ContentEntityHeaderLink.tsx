import React from 'react'
import { gql } from 'graphql-tag'
import { MenuItem } from '@auspices/iris'
import { ActionMenu } from '../../ActionMenu'
import { ContentEntityHeaderLinkFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_HEADER_LINK_FRAGMENT = gql`
  fragment ContentEntityHeaderLinkFragment on Link {
    id
    url
    name: toString(length: 35, from: CENTER)
  }
`

export type ContentEntityHeaderLinkProps = {
  link: ContentEntityHeaderLinkFragment
}

export const ContentEntityHeaderLink: React.FC<
  ContentEntityHeaderLinkProps
> = ({ link }) => {
  return (
    <ActionMenu label={link.name}>
      <MenuItem asChild>
        <a rel="noreferrer" href={link.url} target="_blank">
          open in new tab
        </a>
      </MenuItem>
    </ActionMenu>
  )
}

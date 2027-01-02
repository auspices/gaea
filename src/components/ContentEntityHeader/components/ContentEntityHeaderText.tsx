import React from 'react'
import { gql } from 'graphql-tag'
import { MenuItem } from '@auspices/iris'
import { ActionMenu } from '../../ActionMenu'
import { ContentEntityHeaderTextFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_HEADER_TEXT_FRAGMENT = gql`
  fragment ContentEntityHeaderTextFragment on Text {
    id
    body
    name: toString(length: 35, from: TAIL)
  }
`

export type ContentEntityHeaderTextProps = {
  text: ContentEntityHeaderTextFragment
}

export const ContentEntityHeaderText: React.FC<
  ContentEntityHeaderTextProps
> = ({ text }) => {
  const firstLine = text.body.trimStart().split('\n', 1)[0]
  return (
    <ActionMenu label={firstLine || text.name}>
      <MenuItem asChild>
        <a
          rel="noreferrer"
          href={`https://www.google.com/search?q=${encodeURIComponent(
            text.body
          )}`}
          target="_blank"
        >
          search for "{text.name}"
        </a>
      </MenuItem>
    </ActionMenu>
  )
}

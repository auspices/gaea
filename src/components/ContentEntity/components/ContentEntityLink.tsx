import { Truncate, Placeholder } from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { ContentEntityLinkFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_LINK_FRAGMENT = gql`
  fragment ContentEntityLinkFragment on Link {
    id
    url
  }
`

type ContentEntityLinkProps = {
  link: ContentEntityLinkFragment
}

export const ContentEntityLink: React.FC<ContentEntityLinkProps> = ({
  link,
}) => {
  return (
    <a
      className="detail-link external"
      href={link.url}
      rel="noreferrer"
      target="_blank"
    >
      <Truncate>open &lt;{link.url}&gt; in new tab</Truncate>
      <Placeholder className="grow" />
    </a>
  )
}

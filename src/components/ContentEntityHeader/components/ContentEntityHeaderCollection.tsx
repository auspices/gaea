import React from 'react'
import { gql } from 'graphql-tag'
import { Link } from 'react-router-dom'
import { MenuItem } from '@auspices/iris'
import { ActionMenu } from '../../ActionMenu'
import { useHrefs } from '../../../hooks'
import { ContentEntityHeaderCollectionFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_HEADER_COLLECTION_FRAGMENT = gql`
  fragment ContentEntityHeaderCollectionFragment on Collection {
    id
    name
    slug
  }
`

type ContentEntityHeaderCollectionProps = {
  collection: ContentEntityHeaderCollectionFragment
}

export const ContentEntityHeaderCollection: React.FC<
  ContentEntityHeaderCollectionProps
> = ({ collection }) => {
  const hrefs = useHrefs()
  return (
    <ActionMenu label={collection.name}>
      <MenuItem asChild>
        <Link to={hrefs.collection(collection.slug)}>
          go to {collection.name}
        </Link>
      </MenuItem>
    </ActionMenu>
  )
}

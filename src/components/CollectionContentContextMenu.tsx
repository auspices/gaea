import {
  Menu,
  MenuContent,
  MenuTrigger,
  MenuItem,
  MenuSeparator,
  IconButton,
} from '@auspices/iris'
import { gql } from 'graphql-tag'
import React from 'react'

import {
  ReorderAction,
  RepositionCollectionContent,
} from './RepositionCollectionContent'
import { RemoveFromCollection } from './RemoveFromCollection'
import {
  CollectionContentContextMenuCollectionFragment,
  CollectionContentContextMenuContentFragment,
} from '../generated/graphql'
import { Link } from 'react-router-dom'
import { useHrefs } from '../hooks'

export const COLLECTION_CONTENT_CONTEXT_MENU_COLLECTION_FRAGMENT = gql`
  fragment CollectionContentContextMenuCollectionFragment on Collection {
    id
    counts {
      contents
    }
  }
`

export const COLLECTION_CONTENT_CONTEXT_MENU_CONTENT_FRAGMENT = gql`
  fragment CollectionContentContextMenuContentFragment on Content {
    id
    position
    entity {
      __typename
    }
  }
`

type CollectionContentContextMenuProps = {
  collection: CollectionContentContextMenuCollectionFragment
  content: CollectionContentContextMenuContentFragment
}

export const CollectionContentContextMenu: React.FC<
  CollectionContentContextMenuProps
> = ({ collection, content }) => {
  const hrefs = useHrefs()

  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label="Item actions" icon="more" variant="floating" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem asChild>
          <Link to={hrefs.content(content.id)}>
            view {content.entity.__typename.toLowerCase()}
          </Link>
        </MenuItem>

        <MenuSeparator />

        {content.position !== 0 && (
          <RepositionCollectionContent
            contentId={content.id}
            action={ReorderAction.MoveToTop}
          />
        )}

        {content.position !== collection.counts.contents - 1 && (
          <RepositionCollectionContent
            contentId={content.id}
            action={ReorderAction.MoveToBottom}
          />
        )}

        <MenuSeparator />

        {content.position !== 0 && (
          <RepositionCollectionContent
            contentId={content.id}
            action={ReorderAction.MoveUp}
          />
        )}

        {content.position !== collection.counts.contents - 1 && (
          <RepositionCollectionContent
            contentId={content.id}
            action={ReorderAction.MoveDown}
          />
        )}

        <MenuSeparator />

        <RemoveFromCollection contentId={content.id}>
          remove {content.entity.__typename.toLowerCase()}
        </RemoveFromCollection>
      </MenuContent>
    </Menu>
  )
}

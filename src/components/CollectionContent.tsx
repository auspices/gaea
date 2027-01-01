import { FileGrid } from '@auspices/iris'
import { gql } from 'graphql-tag'
import {
  COLLECTION_CONTENT_ENTITY_FRAGMENT,
  CollectionContentEntity,
} from './CollectionContentEntity'
import { useHrefs } from '../hooks'
import {
  CollectionContentCollectionFragment,
  CollectionContentContentFragment,
} from '../generated/graphql'
import { useNavigate } from 'react-router-dom'
import {
  COLLECTION_CONTENT_CONTEXT_MENU_COLLECTION_FRAGMENT,
  COLLECTION_CONTENT_CONTEXT_MENU_CONTENT_FRAGMENT,
  CollectionContentContextMenu,
} from './CollectionContentContextMenu'

export const COLLECTION_CONTENT_COLLECTION_FRAGMENT = gql`
  fragment CollectionContentCollectionFragment on Collection {
    ...CollectionContentContextMenuCollectionFragment
  }
  ${COLLECTION_CONTENT_CONTEXT_MENU_COLLECTION_FRAGMENT}
`

export const COLLECTION_CONTENT_CONTENT_FRAGMENT = gql`
  fragment CollectionContentContentFragment on Content {
    id
    ...CollectionContentContextMenuContentFragment
    entity {
      ... on Image {
        label: toString(length: 35, from: CENTER)
        width
        height
      }
      ... on Text {
        label: toString(length: 35, from: TAIL)
      }
      ... on Link {
        label: toString(length: 35, from: CENTER)
      }
      ... on Collection {
        slug
        label: toString(length: 35, from: CENTER)
      }
      ... on Attachment {
        label: toString(length: 35, from: CENTER)
      }
      ...CollectionContentEntityFragment
    }
  }
  ${COLLECTION_CONTENT_ENTITY_FRAGMENT}
  ${COLLECTION_CONTENT_CONTEXT_MENU_CONTENT_FRAGMENT}
`

export function ContentGrid({
  contents,
  collection,
}: {
  contents: CollectionContentContentFragment[]
  collection?: CollectionContentCollectionFragment
}) {
  const hrefs = useHrefs()
  const navigate = useNavigate()
  return (
    <FileGrid
      aria-label="Contents"
      className="content-grid"
      files={contents.map((content) => {
        const { entity, id } = content
        return {
          id: String(id),
          label: entity.label,
          meta:
            entity.__typename === 'Image'
              ? [entity.width, entity.height].join('×')
              : undefined,
          children: <CollectionContentEntity entity={entity} />,
          actions: collection && (
            <CollectionContentContextMenu
              content={content}
              collection={collection}
            />
          ),
        }
      })}
      onOpen={(id) => {
        const item = contents.find((content) => String(content.id) === id)
        if (item)
          navigate(
            item.entity.__typename === 'Collection'
              ? hrefs.collection(item.entity.slug)
              : hrefs.content(item.id)
          )
      }}
    />
  )
}

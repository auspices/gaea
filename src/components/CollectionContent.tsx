import { FileTile } from '@auspices/iris'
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

export function CollectionContent({
  collection,
  content,
  selected,
  focusRef,
  toggle,
}: {
  collection?: CollectionContentCollectionFragment
  content: CollectionContentContentFragment
  focusRef?: (node: HTMLButtonElement | null) => void
  selected: boolean
  toggle: () => void
}) {
  const navigate = useNavigate()
  const hrefs = useHrefs()
  const { entity, id } = content
  function open() {
    navigate(
      entity.__typename === 'Collection'
        ? hrefs.collection(entity.slug)
        : hrefs.content(id)
    )
  }
  return (
    <div className="iris-file-entry">
      <FileTile
        ref={focusRef}
        label={entity.label}
        aria-pressed={selected}
        onClick={toggle}
        onDoubleClick={open}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            open()
          }
        }}
        meta={
          entity.__typename === 'Image'
            ? [entity.width, entity.height].join('×')
            : undefined
        }
      >
        <CollectionContentEntity entity={entity} />
      </FileTile>
      {collection && (
        <div className="iris-file-actions">
          <CollectionContentContextMenu
            content={content}
            collection={collection}
          />
        </div>
      )}
    </div>
  )
}

import type { MouseEventHandler } from 'react'
import { FileTile, Skeleton } from '@auspices/iris'
import { gql } from 'graphql-tag'
import {
  COLLECTION_CONTENT_ENTITY_FRAGMENT,
  CollectionContentEntity,
} from './CollectionContentEntity'
import { useHrefs } from '../hooks'
import {
  CollectionContentCollectionFragment,
  CollectionContentEntityCollectionFragment,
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
      ... on Attachment {
        label: toString(length: 35, from: CENTER)
      }
      ...CollectionContentEntityFragment
    }
  }
  ${COLLECTION_CONTENT_ENTITY_FRAGMENT}
  ${COLLECTION_CONTENT_CONTEXT_MENU_CONTENT_FRAGMENT}
`

export function FileSkeleton({ selected }: { selected: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="tile-placeholder"
      data-selected={selected || undefined}
    >
      <Skeleton className="iris-file-preview" />
      <Skeleton className="tile-placeholder-label" />
    </div>
  )
}

export function CollectionContent({
  collection,
  item,
  selected,
  focusRef,
  onSelect,
}: {
  collection?: CollectionContentCollectionFragment
  item:
    | CollectionContentContentFragment
    | CollectionContentEntityCollectionFragment
  focusRef?: (node: HTMLButtonElement | null) => void
  selected: boolean
  onSelect: MouseEventHandler
}) {
  const navigate = useNavigate()
  const hrefs = useHrefs()
  const entity = 'entity' in item ? item.entity : item
  function open() {
    navigate(
      entity.__typename === 'Collection'
        ? hrefs.collection(entity.slug)
        : hrefs.content(item.id)
    )
  }
  return (
    <div className="iris-file-entry">
      <FileTile
        ref={focusRef}
        label={entity.label}
        aria-pressed={selected}
        onClick={onSelect}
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
      {collection && 'entity' in item && (
        <div className="iris-file-actions">
          <CollectionContentContextMenu
            content={item}
            collection={collection}
          />
        </div>
      )}
    </div>
  )
}

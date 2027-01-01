import { gql } from 'graphql-tag'
import { Image } from '@auspices/iris'
import type { CollectionPreviewFragment } from '../generated/graphql'
export const COLLECTION_PREVIEW_FRAGMENT = gql`
  fragment CollectionPreviewFragment on Collection {
    id
    preview: contents(per: 4) {
      id
      entity {
        __typename
        ... on Image {
          id
          width
          height
          placeholder: resized(width: 125, height: 125, fit: COVER) {
            urls {
              _1x
              _2x
            }
          }
        }
        ... on Text {
          id
          body: toString(length: 200)
        }
        ... on Link {
          id
          name: toString(length: 30, from: CENTER)
        }
        ... on Collection {
          id
          title
        }
        ... on Attachment {
          id
          contentType
          fileSize
        }
      }
    }
  }
`

export function CollectionPreview({
  collection,
}: {
  collection: CollectionPreviewFragment
}) {
  return (
    <span className="miniatures" aria-hidden="true">
      {collection.preview.map(({ id, entity }) => (
        <span key={id} data-type={entity.__typename}>
          {entity.__typename === 'Image' ? (
            <Image
              loading="lazy"
              alt=""
              src={entity.placeholder.urls._1x}
              srcSet={entity.placeholder.urls._2x + ' 2x'}
            />
          ) : (
            <span>{miniatureLabel(entity)}</span>
          )}
        </span>
      ))}
    </span>
  )
}
function miniatureLabel(
  entity: CollectionPreviewFragment['preview'][number]['entity']
) {
  switch (entity.__typename) {
    case 'Text':
      return entity.body
    case 'Attachment':
      return entity.contentType
    case 'Collection':
      return entity.title
    case 'Link':
      return entity.name
  }
}

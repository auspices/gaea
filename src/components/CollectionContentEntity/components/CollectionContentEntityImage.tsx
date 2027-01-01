import { gql } from 'graphql-tag'
import type { CollectionContentEntityImageFragment } from '../../../generated/graphql'
import { Image } from '@auspices/iris'
export const COLLECTION_CONTENT_ENTITY_IMAGE_FRAGMENT = gql`
  fragment CollectionContentEntityImageFragment on Image {
    id
    title
    thumbnail: resized(width: 300, height: 300, quality: 85) {
      width
      height
      urls {
        _1x
        _2x
      }
    }
  }
`
export function CollectionContentEntityImage({
  image,
}: {
  image: CollectionContentEntityImageFragment
}) {
  const { width, height, urls } = image.thumbnail
  return (
    <span
      className="thumb"
      style={{
        width: Math.min(1, width / height) * 100 + '%',
        maxWidth: width,
        aspectRatio: width + '/' + height,
      }}
    >
      <Image
        src={urls._1x}
        srcSet={urls._2x + ' 2x'}
        loading="lazy"
        onLoad={(event) => {
          event.currentTarget.dataset.loaded = 'true'
        }}
        width={width}
        height={height}
        alt={image.title ?? ''}
      />
    </span>
  )
}

import { Image } from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { ContentEntityImageFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_IMAGE_FRAGMENT = gql`
  fragment ContentEntityImageFragment on Image {
    id
    title
    url
    placeholder: resized(width: 50, height: 50, blur: 10) {
      urls {
        src: _1x
      }
    }
    resized(width: 900, height: 900, quality: 95) {
      width
      height
      urls {
        _1x
        _2x
      }
    }
  }
`

type ContentEntityImageProps = {
  image: ContentEntityImageFragment
}

export const ContentEntityImage: React.FC<ContentEntityImageProps> = ({
  image,
}) => {
  const { width, height, urls } = image.resized
  // Size the preview and final image together, relative to the space below the fields.
  return (
    <div
      style={{ width: `min(100%, ${width}px, ${(100 * width) / height}cqh)` }}
    >
      <Image
        src={urls._1x}
        srcSet={urls._2x + ' 2x'}
        placeholder={image.placeholder.urls.src}
        width={width}
        height={height}
        alt={image.title ?? ''}
        indicator
      />
    </div>
  )
}

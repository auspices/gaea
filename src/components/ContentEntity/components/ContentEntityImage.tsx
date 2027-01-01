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
  return (
    <Image
      src={image.resized.urls._1x}
      srcSet={image.resized.urls._2x + ' 2x'}
      placeholder={image.placeholder.urls.src}
      width={image.resized.width}
      height={image.resized.height}
      alt={image.title ?? ''}
      indicator
    />
  )
}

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

function sources(image: ContentEntityImageFragment) {
  return {
    src: image.resized.urls._1x,
    srcSet: image.resized.urls._2x + ' 2x',
    placeholder: image.placeholder.urls.src,
  }
}

// Reuse the same promise across transition retries without retaining old items.
const pending = new WeakMap<ContentEntityImageFragment, Promise<void>>()

export function imageReady(image: ContentEntityImageFragment) {
  const existing = pending.get(image)
  if (existing) return existing

  const { src, srcSet, placeholder } = sources(image)
  const preview = new window.Image()
  const full = new window.Image()
  preview.src = placeholder
  full.srcset = srcSet
  full.src = src

  // Keep the previous item until either rendition can paint. Fall back to
  // Iris's in-place loader if the image host is slow or unavailable.
  const ready = Promise.race([
    Promise.any([preview.decode(), full.decode()]).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 500)),
  ])
  pending.set(image, ready)
  return ready
}

export const ContentEntityImage: React.FC<ContentEntityImageProps> = ({
  image,
}) => {
  return (
    <Image
      {...sources(image)}
      width={image.resized.width}
      height={image.resized.height}
      alt={image.title ?? ''}
      indicator
    />
  )
}

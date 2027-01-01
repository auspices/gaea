import React from 'react'
import { gql } from 'graphql-tag'
import { MenuItem } from '@auspices/iris'
import { ActionMenu } from '../../ActionMenu'
import { ContentEntityHeaderImageFragment } from '../../../generated/graphql'

export const CONTENT_ENTITY_HEADER_IMAGE_FRAGMENT = gql`
  fragment ContentEntityHeaderImageFragment on Image {
    id
    url
    width
    height
    name: toString(length: 35, from: CENTER)
  }
`

type ContentEntityHeaderImageProps = {
  image: ContentEntityHeaderImageFragment
}

export const ContentEntityHeaderImage: React.FC<
  ContentEntityHeaderImageProps
> = ({ image }) => {
  return (
    <ActionMenu label={image.name}>
      <MenuItem asChild>
        <a rel="noreferrer" href={image.url} target="_blank">
          original (@{image.width}×{image.height})
        </a>
      </MenuItem>

      <MenuItem asChild>
        <a
          rel="noreferrer"
          href={`https://www.google.com/searchbyimage?&image_url=${encodeURIComponent(
            image.url
          )}`}
          target="_blank"
        >
          reverse image search
        </a>
      </MenuItem>
    </ActionMenu>
  )
}

import { Truncate } from '@auspices/iris'
import React, { useEffect, useRef } from 'react'
import { NavButton } from './NavButton'
import { gql } from 'graphql-tag'
import scrollIntoView from 'scroll-into-view-if-needed'
import { useHrefs } from '../hooks'
import { CollectionStubFragment } from '../generated/graphql'

export const COLLECTION_STUB_FRAGMENT = gql`
  fragment CollectionStubFragment on Collection {
    id
    slug
    title
    updatedAt(relative: true)
    counts {
      contents
    }
  }
`

export type CollectionStubProps = {
  collection: CollectionStubFragment
  highlighted?: boolean
}

export const CollectionStub: React.FC<CollectionStubProps> = ({
  collection,
  highlighted,
  ...rest
}) => {
  const hrefs = useHrefs()
  const ref = useRef<HTMLAnchorElement | null>(null)

  useEffect(() => {
    if (!ref.current || !highlighted) return
    scrollIntoView(ref.current, { scrollMode: 'if-needed', block: 'center' })
  }, [highlighted])

  return (
    <NavButton
      className="collection-row"
      ref={ref}
      to={hrefs.collection(collection.slug)}
      data-highlighted={highlighted || undefined}
      {...rest}
    >
      <Truncate>{collection.title}</Truncate>
      <span className="count">{collection.counts.contents || '∅'}</span>
      <Truncate className="updated">{collection.updatedAt}</Truncate>
    </NavButton>
  )
}

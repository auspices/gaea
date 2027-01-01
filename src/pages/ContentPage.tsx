import { Joined, Button, Truncate, Icon } from '@auspices/iris'
import React, { useCallback, useEffect } from 'react'
import { gql } from 'graphql-tag'
import { useSuspenseQuery } from '@apollo/client'
import { useNavigate } from 'react-router-dom'
import { NavButton } from '../components/NavButton'
import { useHrefs } from '../hooks/useHrefs'
import { ShuffleAngularIcon } from '@phosphor-icons/react/dist/csr/ShuffleAngular'
import {
  CONTENT_ENTITY_FRAGMENT,
  ContentEntity,
} from '../components/ContentEntity'
import {
  CONTENT_ENTITY_HEADER_FRAGMENT,
  ContentEntityHeader,
} from '../components/ContentEntityHeader'
import {
  CONTENT_SETTINGS_FRAGMENT,
  ContentSettings,
} from '../components/ContentSettings'
import { imageReady } from '../components/ContentEntity/components/ContentEntityImage'
import { useSampleCollectionContent } from '../hooks/useSampleCollectionContent'
import {
  ContentPageQuery,
  ContentPageQueryVariables,
} from '../generated/graphql'
import { useParams } from 'react-router'

export const CONTENT_PAGE_QUERY = gql`
  query ContentPageQuery($id: ID!) {
    me {
      id
      slug
      username
      content(id: $id) {
        id
        position
        collection {
          id
          slug
          title
        }
        entity {
          ...ContentEntityHeaderFragment
          ...ContentEntityFragment
        }
        next {
          id
        }
        previous {
          id
        }
        ...ContentSettingsFragment
      }
    }
  }
  ${CONTENT_ENTITY_FRAGMENT}
  ${CONTENT_ENTITY_HEADER_FRAGMENT}
  ${CONTENT_SETTINGS_FRAGMENT}
`

export const ContentPage: React.FC = () => {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const hrefs = useHrefs()
  const { openRandom, sampling } = useSampleCollectionContent()

  const { data } = useSuspenseQuery<
    ContentPageQuery,
    ContentPageQueryVariables
  >(CONTENT_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { id },
  })

  const handleKeydown = useCallback(
    (event: KeyboardEvent) => {
      // Header buttons now keep focus across item changes. Leave editors and menus alone.
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return
      const focused = document.activeElement
      if (focused !== document.body && !focused?.closest('.detail-actions'))
        return

      const {
        me: {
          content,
          content: { collection },
        },
      } = data

      function openItem(itemId: number) {
        const path = hrefs.content(itemId)
        if (path !== window.location.pathname) navigate(path)
      }
      switch (event.key) {
        case 'Escape':
        case 'ArrowUp':
          event.preventDefault()
          navigate(hrefs.collection(collection.slug), {
            state: { index: content.position },
          })
          break
        case 'ArrowRight':
          event.preventDefault()
          if (content.next) openItem(content.next.id)
          break
        case 'ArrowLeft':
          event.preventDefault()
          if (content.previous) openItem(content.previous.id)
          break
      }
    },
    [data, navigate, hrefs]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [handleKeydown])

  const {
    me: {
      username,
      content,
      content: { collection, entity },
    },
  } = data

  // On first open, show the controls immediately. When switching items,
  // commit the title, metadata and photo together.
  const [displayedId, setDisplayedId] = React.useState(content.id)
  if (displayedId !== content.id) {
    if (entity.__typename === 'Image') React.use(imageReady(entity))
    setDisplayedId(content.id)
  }

  function neighbor(item: typeof content.next, direction: 'Previous' | 'Next') {
    const previous = direction === 'Previous'
    const arrow = previous ? '←' : '→'
    if (!item)
      return (
        <Button aria-label={direction} disabled>
          {arrow}
        </Button>
      )
    return (
      <NavButton
        aria-label={direction}
        aria-keyshortcuts={previous ? 'ArrowLeft' : 'ArrowRight'}
        to={hrefs.content(item.id)}
      >
        {arrow}
      </NavButton>
    )
  }

  return (
    <>
      <title>
        {[entity.name, collection.title, username, 'auspices'].join(' / ')}
      </title>

      <Joined direction="vertical" className="grow">
        <Joined direction="responsive" className="detail-nav">
          <Joined className="grow">
            <NavButton to={hrefs.collections()}>
              <Icon name="left" />
              <Truncate>{username}</Truncate>
            </NavButton>
            <NavButton
              className="grow"
              to={hrefs.collection(collection.slug)}
              state={{ index: content.position }}
            >
              <Icon name="left" />
              <Truncate>{collection.title}</Truncate>
            </NavButton>
          </Joined>
          <Joined className="grow">
            <ContentEntityHeader entity={entity} />
            {(content.previous || content.next) && (
              <Joined className="detail-actions">
                <Button
                  aria-label="random"
                  title="Random"
                  disabled={sampling}
                  onClick={() => openRandom(collection.slug)}
                >
                  <ShuffleAngularIcon weight="light" aria-hidden="true" />
                </Button>
                {neighbor(content.previous, 'Previous')}
                {neighbor(content.next, 'Next')}
              </Joined>
            )}
          </Joined>
        </Joined>
        <ContentSettings key={content.id} content={content} />
        <div className="detail grow">
          <ContentEntity key={content.id} entity={entity} />
        </div>
      </Joined>
    </>
  )
}

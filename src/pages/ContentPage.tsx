import { Joined, Button, Truncate, LoadingCell, Icon } from '@auspices/iris'
import React, { useCallback, useEffect } from 'react'
import { gql } from 'graphql-tag'
import { useQuery } from '@apollo/client'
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

  const { data, loading, error } = useQuery<
    ContentPageQuery,
    ContentPageQueryVariables
  >(CONTENT_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { id },
  })

  const handleKeydown = useCallback(
    ({ key }: KeyboardEvent) => {
      if (loading || !data) return

      // Only bind navigation arrows if nothing else has focus
      if (document.activeElement?.tagName !== 'BODY') return

      const {
        me: {
          content,
          content: { collection },
        },
      } = data

      switch (key) {
        case 'Escape':
        case 'ArrowUp':
          navigate(hrefs.collection(collection.slug), {
            state: { index: content.position },
          })
          break
        case 'ArrowRight':
          content.next && navigate(hrefs.content(content.next.id))
          break
        case 'ArrowLeft':
          content.previous && navigate(hrefs.content(content.previous.id))
          break
      }
    },
    [data, navigate, hrefs, loading]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [handleKeydown])

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <LoadingCell />
  }

  const {
    me: {
      username,
      content,
      content: { collection, entity },
    },
  } = data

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

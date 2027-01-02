import {
  Icon,
  Truncate,
  Joined,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Submenu,
  SubmenuContent,
  SubmenuTrigger,
} from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { useSuspenseQuery } from '@apollo/client'
import { Link } from 'react-router-dom'
import { ActionMenu } from '../components/ActionMenu'
import { NavButton } from '../components/NavButton'
import { useHrefs, useRefetch } from '../hooks'
import { AddToCollection } from '../components/AddToCollection'

import { PublishCollectionMenuItem } from '../components/PublishCollection'
import { CollectionContentsGrid } from '../components/CollectionContentsGrid'
import {
  COLLECTION_SETTINGS_FRAGMENT,
  CollectionSettings,
} from '../components/CollectionSettings'
import { useSampleCollectionContent } from '../hooks/useSampleCollectionContent'
import {
  CollectionPageQuery,
  CollectionPageQueryVariables,
} from '../generated/graphql'
import { useParams } from 'react-router'

export const COLLECTION_PAGE_QUERY = gql`
  query CollectionPageQuery($id: ID!) {
    me {
      id
      slug
      username
      collection(id: $id) {
        id
        slug
        key
        title
        updatedAt(relative: true)
        counts {
          contents
        }
        within {
          id
          slug
          title
        }
        ...CollectionSettingsFragment
      }
    }
  }
  ${COLLECTION_SETTINGS_FRAGMENT}
`

export const CollectionPage: React.FC = () => {
  const { id = '' } = useParams()

  const hrefs = useHrefs()
  const { openRandom, sampling } = useSampleCollectionContent()

  const { data, client } = useSuspenseQuery<
    CollectionPageQuery,
    CollectionPageQueryVariables
  >(COLLECTION_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { id },
  })

  const {
    me: { username, collection },
  } = data

  // Refresh the count after a first addition without suspending the empty grid.
  const refreshCount = React.useCallback(
    () => client.refetchQueries({ include: [COLLECTION_PAGE_QUERY] }),
    [client]
  )
  useRefetch({
    refetch: collection.counts.contents === 0 ? refreshCount : undefined,
  })

  return (
    <>
      <title>{[collection.title, username, 'auspices'].join(' / ')}</title>

      <Joined direction="vertical" className="grow">
        <Joined direction="responsive">
          <Joined className="breadcrumbs">
            <NavButton to={hrefs.collections()}>
              <Icon name="left" />
              <Truncate>{username}</Truncate>
            </NavButton>
            <ActionMenu label={collection.title}>
              <MenuLabel>last updated {collection.updatedAt}</MenuLabel>
              {collection.counts.contents > 1 && (
                <MenuItem
                  disabled={sampling}
                  onSelect={() => openRandom(collection.slug)}
                >
                  random
                </MenuItem>
              )}
              <MenuItem asChild>
                <Link to={hrefs.collectionSettings(collection.slug)}>
                  settings
                </Link>
              </MenuItem>
              <MenuSeparator />
              {collection.key ? (
                <>
                  <MenuItem asChild>
                    <a
                      href={hrefs.data(collection.key)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      view data
                    </a>
                  </MenuItem>
                  <MenuItem asChild>
                    <Link to={hrefs.collectionSettings(collection.slug)}>
                      unpublish
                    </Link>
                  </MenuItem>
                </>
              ) : (
                <PublishCollectionMenuItem id={collection.id} />
              )}
              <MenuSeparator />
              {collection.within.length ? (
                <Submenu>
                  <SubmenuTrigger>
                    backlinks {collection.within.length}
                  </SubmenuTrigger>
                  <SubmenuContent>
                    {collection.within.map(({ id, title, slug }) => (
                      <MenuItem key={id} asChild>
                        <Link to={hrefs.collection(slug)}>{title}</Link>
                      </MenuItem>
                    ))}
                  </SubmenuContent>
                </Submenu>
              ) : (
                <MenuLabel>no backlinks</MenuLabel>
              )}
            </ActionMenu>
          </Joined>
          <AddToCollection key={collection.id} id={collection.id} />
        </Joined>
        <CollectionSettings key={collection.id} collection={collection} />
        <div className="grow grid-section">
          {collection.counts.contents > 0 && (
            <CollectionContentsGrid
              key={id}
              collectionId={id}
              total={collection.counts.contents}
              owner={'Collection:' + collection.id}
            />
          )}
        </div>
      </Joined>
    </>
  )
}

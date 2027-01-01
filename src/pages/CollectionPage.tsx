import {
  Icon,
  Joined,
  LoadingCell,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  Submenu,
  SubmenuContent,
  SubmenuTrigger,
} from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { useQuery } from '@apollo/client'
import { Link } from 'react-router-dom'
import { ActionMenu } from '../components/ActionMenu'
import { NavButton } from '../components/NavButton'
import { useHrefs, usePagination } from '../hooks'
import { AddToCollection } from '../components/AddToCollection'
import { Pagination } from '../components/Pagination'
import { BottomNav } from '../components/BottomNav'
import { PublishCollectionMenuItem } from '../components/PublishCollection'
import { CollectionContentsGridPaginationContainer } from '../components/CollectionContentsGrid'
import {
  COLLECTION_SETTINGS_FRAGMENT,
  CollectionSettings,
} from '../components/CollectionSettings'
import { SampleCollectionContent } from '../components/SampleCollectionContent'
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
  const { page, per } = usePagination()

  const hrefs = useHrefs()

  const { data, loading, error } = useQuery<
    CollectionPageQuery,
    CollectionPageQueryVariables
  >(COLLECTION_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { id },
  })

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <LoadingCell />
  }

  const {
    me: { username, collection },
  } = data

  return (
    <>
      <title>{[collection.title, username, 'auspices'].join(' / ')}</title>

      <Joined direction="vertical" className="grow">
        <Joined direction="responsive">
          <Joined className="grow">
            <NavButton to={hrefs.collections()}>
              <Icon name="left" />
              {username}
            </NavButton>
            <ActionMenu label={collection.title}>
              <MenuLabel>last updated {collection.updatedAt}</MenuLabel>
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
          <CollectionContentsGridPaginationContainer
            id={id}
            page={page}
            per={per}
          />
        </div>
        {collection.counts.contents > 0 && (
          <BottomNav>
            <Joined direction="responsive">
              <Pagination
                href={hrefs.collection(collection.slug)}
                page={page}
                per={per}
                total={collection.counts.contents}
              />
              {collection.counts.contents > 1 && (
                <SampleCollectionContent
                  id={collection.slug}
                  className={
                    collection.counts.contents <= per ? 'grow' : undefined
                  }
                >
                  random
                </SampleCollectionContent>
              )}
            </Joined>
          </BottomNav>
        )}
      </Joined>
    </>
  )
}

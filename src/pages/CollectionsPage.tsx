import { Joined, LoadingCell, MenuItem, MenuSeparator } from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { gql } from 'graphql-tag'
import { Link, useNavigate } from 'react-router-dom'
import { ActionMenu } from '../components/ActionMenu'
import { useApolloClient, useQuery } from '@apollo/client'
import { useDebounce } from 'use-debounce'
import { useHrefs, usePagination } from '../hooks'
import { Pagination } from '../components/Pagination'
import { BottomNav } from '../components/BottomNav'
import { CreateCollection } from '../components/CreateCollection'
import {
  COLLECTION_STUB_LIST_FRAGMENT,
  CollectionStubList,
} from '../components/CollectionStubList'
import { FilteredCollectionStubList } from '../components/FilteredCollectionStubList'
import {
  CollectionsPageQuery,
  CollectionsPageQueryVariables,
} from '../generated/graphql'

export const COLLECTIONS_PAGE_QUERY = gql`
  query CollectionsPageQuery($page: Int, $per: Int) {
    me {
      id
      slug
      username
      counts {
        collections
      }
      collections(page: $page, per: $per) {
        ...CollectionStubListFragment
      }
    }
  }
  ${COLLECTION_STUB_LIST_FRAGMENT}
`

export type CollectionsPageProps = {}

export const CollectionsPage: React.FC<CollectionsPageProps> = () => {
  const { page, per } = usePagination()

  const navigate = useNavigate()

  const hrefs = useHrefs()

  const { data, loading, error } = useQuery<
    CollectionsPageQuery,
    CollectionsPageQueryVariables
  >(COLLECTIONS_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { page, per },
  })

  const [query, setQuery] = useState('')
  const [debouncedQuery] = useDebounce(query, 150)

  const client = useApolloClient()

  const handleLogout = useCallback(() => {
    void client.clearStore()
    localStorage.removeItem('jwt')
    navigate(hrefs.root())
  }, [client, navigate, hrefs])

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <LoadingCell />
  }

  const {
    me,
    me: { username, collections },
  } = data

  return (
    <>
      <title>{[username, 'auspices'].join(' / ')}</title>

      <Joined direction="vertical" className="grow">
        <Joined>
          <ActionMenu label={username} expand={false}>
            <MenuItem asChild>
              <Link to={hrefs.account()}>settings</Link>
            </MenuItem>

            <MenuItem asChild>
              <Link to={hrefs.capture()}>capture</Link>
            </MenuItem>

            <MenuSeparator />

            <MenuItem onSelect={handleLogout}>logout</MenuItem>
          </ActionMenu>

          <CreateCollection onChange={setQuery} />
        </Joined>

        {debouncedQuery ? (
          <FilteredCollectionStubList query={debouncedQuery} />
        ) : (
          [
            <CollectionStubList key="a" collections={collections} />,

            <BottomNav key="b">
              <Pagination
                href={hrefs.collections()}
                page={page}
                per={per}
                total={me.counts.collections}
              />
            </BottomNav>,
          ]
        )}
      </Joined>
    </>
  )
}

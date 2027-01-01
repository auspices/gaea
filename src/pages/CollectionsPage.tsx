import { Joined, LoadingCell, MenuItem, MenuSeparator } from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { gql } from 'graphql-tag'
import { Link, useNavigate } from 'react-router-dom'
import { ActionMenu } from '../components/ActionMenu'
import { useApolloClient, useQuery } from '@apollo/client'
import { useDebounce } from 'use-debounce'
import { useHrefs } from '../hooks'

import { CreateCollection } from '../components/CreateCollection'
import { VirtualCollections } from '../components/VirtualCollections'
import { FilteredCollectionStubList } from '../components/FilteredCollectionStubList'
import { CollectionsPageQuery } from '../generated/graphql'

export const COLLECTIONS_PAGE_QUERY = gql`
  query CollectionsPageQuery {
    me {
      id
      slug
      username
      counts {
        collections
      }
    }
  }
`

export const CollectionsPage: React.FC = () => {
  const navigate = useNavigate()

  const hrefs = useHrefs()

  const { data, loading, error } = useQuery<CollectionsPageQuery>(
    COLLECTIONS_PAGE_QUERY,
    {
      fetchPolicy: 'network-only',
    }
  )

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
    me: { username },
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
          me.counts.collections > 0 && (
            <VirtualCollections userId={me.id} total={me.counts.collections} />
          )
        )}
      </Joined>
    </>
  )
}

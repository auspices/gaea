import { NavButton } from '../components/NavButton'
import { HREFS } from '../hooks/useHrefs'
import { Joined, LoadingCell } from '@auspices/iris'
import { useQuery } from '@apollo/client'
import { gql } from 'graphql-tag'
import { gridPageSize } from '../hooks/useVisiblePage'
import { HomePageQuery, HomePageQueryVariables } from '../generated/graphql'
import {
  COLLECTION_STUB_FRAGMENT,
  CollectionStub,
} from '../components/CollectionStub'
import { CreateCollection } from '../components/CreateCollection'
import { FilteredCollectionStubList } from '../components/FilteredCollectionStubList'
import { useState } from 'react'
import { useDebounce } from 'use-debounce'
import { CollectionContentsGrid } from '../components/CollectionContentsGrid'
export const HomePage = () => {
  const [per] = useState(gridPageSize)
  const [query, setQuery] = useState('')
  const [debouncedQuery] = useDebounce(query, 150)

  const { data, loading, error } = useQuery<
    HomePageQuery,
    HomePageQueryVariables
  >(HOME_PAGE_QUERY, {
    fetchPolicy: 'network-only',
    variables: { per },
  })

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <LoadingCell />
  }

  const {
    me: { id, username, collections, counts },
  } = data

  return (
    <>
      <title>{[username, 'auspices'].join(' / ')}</title>
      <div className="home">
        <Joined>
          <NavButton to={HREFS.collections()}>{username}</NavButton>

          <CreateCollection onChange={setQuery} />
        </Joined>

        {debouncedQuery && (
          <FilteredCollectionStubList query={debouncedQuery} />
        )}

        <div className="content-grid">
          {collections.map((collection) => (
            <CollectionStub key={collection.id} collection={collection} />
          ))}
        </div>

        {counts.contents > 0 && (
          <CollectionContentsGrid
            total={counts.contents}
            owner={'User:' + id}
          />
        )}
      </div>
    </>
  )
}

export const HOME_PAGE_QUERY = gql`
  query HomePageQuery($per: Int) {
    me {
      id
      slug
      username
      counts {
        collections
        contents
      }
      collections(per: $per) {
        ...CollectionStubFragment
        id
      }
    }
  }
  ${COLLECTION_STUB_FRAGMENT}
`

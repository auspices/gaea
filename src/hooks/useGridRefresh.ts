import { useApolloClient } from '@apollo/client'
import { useCallback, useLayoutEffect } from 'react'
import type { GridSource } from '../components/gridBatch'

export function useGridRefresh({ kind, owner }: GridSource) {
  const fieldName = kind === 'collections' ? 'collections' : 'contents'
  const client = useApolloClient()
  // Discard stale offsets after inserts, moves and removals, including pages
  // with no mounted tiles. Only visible queries should hit the network again.
  const refresh = useCallback(
    () =>
      client.refetchQueries({
        include: kind === 'home' ? ['HomePageQuery'] : [],
        updateCache(cache) {
          cache.evict({ id: owner, fieldName })
        },
        onQueryUpdated(query) {
          return query.options.fetchPolicy === 'cache-only'
            ? false
            : query.refetch()
        },
      }),
    [client, owner, fieldName, kind]
  )

  useLayoutEffect(() => {
    client.cache.evict({ id: owner, fieldName })
  }, [client, owner, fieldName])

  return refresh
}

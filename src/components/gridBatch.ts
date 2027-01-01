import { ApolloError, type ApolloClient } from '@apollo/client'
import { gql } from 'graphql-tag'
import {
  EntityTypes,
  ReorderAction,
  type DownloadEntity,
  type SelectedCollectionsQuery,
  type SelectedContentsQuery,
  type SelectedHomeQuery,
  type AddEntityToCollectionMutation,
  type AddEntityFromContentToCollectionMutation,
  type RemoveFromCollectionMutation,
  type RepositionCollectionContentMutation,
  type PublishCollectionMutation,
  type UnpublishCollectionMutation,
} from '../generated/graphql'
import {
  ADD_ENTITY_TO_COLLECTION_MUTATION,
  ADD_ENTITY_FROM_CONTENT_TO_COLLECTION_MUTATION,
} from '../hooks/useAddEntityToCollection'
import { errorMessage } from '../util/errors'
import {
  PUBLISH_COLLECTION_MUTATION,
  UNPUBLISH_COLLECTION_MUTATION,
} from './PublishCollection'
import { REMOVE_FROM_COLLECTION_MUTATION } from './RemoveFromCollection'
import { REPOSITION_COLLECTION_CONTENT_MUTATION } from './RepositionCollectionContent'

const COLLECTIONS = gql`
  query SelectedCollectionsQuery($page: Int!, $per: Int!, $download: Boolean!) {
    me {
      id
      counts {
        collections
      }
      collections(page: $page, per: $per) {
        id
        title
        slug @include(if: $download)
        key @skip(if: $download)
        counts @include(if: $download) {
          contents
        }
      }
    }
  }
`
const SELECTED_CONTENT = gql`
  fragment DownloadEntity on Entity {
    __typename
    ... on Image {
      name
      url
    }
    ... on Attachment {
      name
      url
    }
    ... on Link {
      url
    }
    ... on Text {
      body
    }
    ... on Collection {
      id
      title
      slug
      counts {
        contents
      }
    }
  }
  fragment SelectedContent on Content {
    id
    entity @skip(if: $download) {
      __typename
      ... on Collection {
        id
      }
    }
    file: entity @include(if: $download) {
      ...DownloadEntity
    }
  }
`
export const SELECTED_CONTENTS = gql`
  ${SELECTED_CONTENT}
  query SelectedContentsQuery(
    $id: ID!
    $page: Int!
    $per: Int!
    $download: Boolean!
  ) {
    me {
      id
      collection(id: $id) {
        id
        counts {
          contents
        }
        contents(page: $page, per: $per) {
          ...SelectedContent
        }
      }
    }
  }
`
const HOME = gql`
  ${SELECTED_CONTENT}
  query SelectedHomeQuery($page: Int!, $per: Int!, $download: Boolean!) {
    me {
      id
      counts {
        contents
      }
      contents(page: $page, per: $per, sortBy: CREATED_AT_DESC) {
        ...SelectedContent
      }
    }
  }
`

export type GridSource =
  | { kind: 'collections' | 'home'; owner: string }
  | { kind: 'contents'; owner: string; slug: string }
export type Selection = {
  source: GridSource
  total: number
  per: number
  selected: ReadonlySet<number>
}
export type BatchAction =
  | 'publish'
  | 'unpublish'
  | 'remove'
  | 'move to start'
  | 'move to end'
  | { destination: number }
type Client = ApolloClient<object>
type Target = {
  id: number
  key?: string | null
  title?: string
  slug?: string
  counts?: { contents: number }
  file?: DownloadEntity
  entity?: { __typename?: string; id?: number }
}
type PageData =
  | SelectedCollectionsQuery
  | SelectedContentsQuery
  | SelectedHomeQuery
function unpack({ me }: PageData) {
  if ('collections' in me)
    return {
      owner: 'User:' + me.id,
      total: me.counts.collections,
      items: me.collections,
    }
  if ('collection' in me)
    return {
      owner: 'Collection:' + me.collection.id,
      total: me.collection.counts.contents,
      items: me.collection.contents,
    }
  return {
    owner: 'User:' + me.id,
    total: me.counts.contents,
    items: me.contents,
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
export type Progress = {
  phase: 'checking' | 'applying' | 'refreshing'
  done: number
  total: number
}
export type Batch = {
  client: Client
  selection: Selection
  signal: AbortSignal
  report: (progress: Progress) => void
}

type Run = Batch & { action: BatchAction }

// Snapshot IDs before any mutations shift offsets. Compare previously viewed
// tiles to fresh, lightweight pages without populating the preview cache.
export async function snapshot({
  client,
  selection,
  report,
  signal,
  action,
}: Batch & { action: BatchAction | 'download zip' }) {
  const { selected, source, total, per } = selection
  const download = action === 'download zip'
  const pages = new Map<number, number[]>()
  for (const index of [...selected].sort((a, b) => a - b)) {
    const page = Math.floor(index / per) + 1
    if (!pages.has(page)) pages.set(page, [])
    pages.get(page)!.push(index % per)
  }
  const query =
    source.kind === 'collections'
      ? COLLECTIONS
      : source.kind === 'contents'
      ? SELECTED_CONTENTS
      : HOME
  const targets: Target[] = []
  const ids = new Set<number>()
  const stale = new Error('The grid changed. Refresh and select again.')
  for (const [page, offsets] of pages) {
    if (targets.length) await pause(100)
    if (signal.aborted) break
    const variables =
      source.kind === 'contents'
        ? { page, per, id: source.slug, download }
        : { page, per, download }
    const cached = client.cache.readQuery<PageData>({
      query,
      variables,
      returnPartialData: true,
    })
    const { data } = await client.query<PageData>({
      query,
      variables,
      fetchPolicy: 'no-cache',
      context: download ? { fetchOptions: { signal } } : undefined,
    })
    const fresh = unpack(data)
    if (fresh.owner !== source.owner || fresh.total !== total) throw stale
    const me = cached?.me
    const known =
      me &&
      ('collections' in me
        ? me.collections
        : 'collection' in me
        ? me.collection?.contents
        : 'contents' in me
        ? me.contents
        : undefined)
    for (const offset of offsets) {
      const item: Target | undefined = fresh.items[offset]
      const previous = known?.[offset]
      if (!item || ids.has(item.id) || (previous && previous.id !== item.id))
        throw stale
      if (typeof action === 'object') {
        const collectionId =
          source.kind === 'collections'
            ? item.id
            : item.entity?.__typename === 'Collection'
            ? item.entity.id
            : undefined
        if (collectionId === action.destination)
          throw new Error(
            'A collection cannot contain itself. Choose another destination.'
          )
      }
      ids.add(item.id)
      targets.push(item)
    }
    report({ phase: 'checking', done: targets.length, total: selected.size })
  }
  return targets
}

async function apply(
  client: Client,
  source: GridSource,
  action: BatchAction,
  item: Target
) {
  const id = String(item.id)
  if (typeof action === 'object') {
    const destination = String(action.destination)
    if (source.kind === 'collections') {
      const { data } = await client.mutate<AddEntityToCollectionMutation>({
        mutation: ADD_ENTITY_TO_COLLECTION_MUTATION,
        variables: {
          id: destination,
          entityType: EntityTypes.Collection,
          entityId: id,
        },
      })
      return data?.addEntityToCollection?.content.id
    }
    const { data } =
      await client.mutate<AddEntityFromContentToCollectionMutation>({
        mutation: ADD_ENTITY_FROM_CONTENT_TO_COLLECTION_MUTATION,
        variables: { id: destination, contentId: id },
      })
    return data?.addEntityFromContentToCollection?.content.id
  }
  if (action === 'publish') {
    const { data } = await client.mutate<PublishCollectionMutation>({
      mutation: PUBLISH_COLLECTION_MUTATION,
      variables: { id, regenerate: false },
    })
    return data?.publishCollection?.collection.key
  }
  if (action === 'unpublish') {
    const { data } = await client.mutate<UnpublishCollectionMutation>({
      mutation: UNPUBLISH_COLLECTION_MUTATION,
      variables: { id },
    })
    return data?.unpublishCollection && !data.unpublishCollection.collection.key
  }
  if (action === 'remove') {
    const { data } = await client.mutate<RemoveFromCollectionMutation>({
      mutation: REMOVE_FROM_COLLECTION_MUTATION,
      variables: { contentId: id },
    })
    return data?.removeFromCollection?.collection.id
  }
  const { data } = await client.mutate<RepositionCollectionContentMutation>({
    mutation: REPOSITION_COLLECTION_CONTENT_MUTATION,
    variables: {
      contentId: id,
      action:
        action === 'move to start'
          ? ReorderAction.MoveToTop
          : ReorderAction.MoveToBottom,
    },
  })
  return data?.repositionCollectionContent?.collection.id
}

export async function runBatch(run: Run) {
  const { client, selection, action, report, signal } = run
  const targets = await snapshot(run)
  // Prepending in reverse preserves the original order of the selected items.
  if (action === 'move to start' || typeof action === 'object')
    targets.reverse()
  const failures: string[] = []
  let completed = 0,
    skipped = 0
  const total = selection.selected.size
  let wrote = false
  for (const item of targets) {
    if (signal.aborted) break
    if (
      (action === 'publish' && item.key) ||
      (action === 'unpublish' && !item.key)
    ) {
      skipped++
      continue
    }
    report({
      phase: 'applying',
      done: completed + skipped + failures.length,
      total,
    })
    if (wrote) await pause(300)
    if (signal.aborted) break
    wrote = true
    try {
      if (!(await apply(client, selection.source, action, item)))
        throw new Error('No confirmation from Atlas')
      completed++
    } catch (error) {
      const reason = errorMessage(error)
      failures.push((item.title || '#' + item.id) + ' — ' + reason)
      // A transport error can mean the server committed but the reply was lost.
      if (
        (error instanceof ApolloError && error.networkError) ||
        /rate limit|too many requests|throttl/.test(reason)
      )
        break
    }
  }
  if (wrote)
    report({
      phase: 'refreshing',
      done: completed + skipped + failures.length,
      total,
    })
  return {
    completed,
    skipped,
    failures,
    remaining: total - completed - skipped - failures.length,
    wrote,
  }
}

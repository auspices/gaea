import { Button, MenuItem, Tooltip, useToast } from '@auspices/iris'
import { useState } from 'react'
import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { errorMessage } from '../util/errors'
import type {
  PublishCollectionMutation,
  PublishCollectionMutationVariables,
  UnpublishCollectionMutation,
  UnpublishCollectionMutationVariables,
} from '../generated/graphql'

export const PUBLISH_COLLECTION_MUTATION = gql`
  mutation PublishCollectionMutation($id: ID!, $regenerate: Boolean) {
    publishCollection(input: { id: $id, regenerate: $regenerate }) {
      collection {
        id
        key
      }
    }
  }
`

export const UNPUBLISH_COLLECTION_MUTATION = gql`
  mutation UnpublishCollectionMutation($id: ID!) {
    unpublishCollection(input: { id: $id }) {
      collection {
        id
        key
      }
    }
  }
`

type Action = 'publish' | 'unpublish' | 'regenerate key'

function usePublishing(id: number) {
  const { toast } = useToast()
  const [publish, { loading: publishing }] = useMutation<
    PublishCollectionMutation,
    PublishCollectionMutationVariables
  >(PUBLISH_COLLECTION_MUTATION)
  const [unpublish, { loading: unpublishing }] = useMutation<
    UnpublishCollectionMutation,
    UnpublishCollectionMutationVariables
  >(UNPUBLISH_COLLECTION_MUTATION)
  async function run(action: Action) {
    try {
      if (action === 'unpublish') {
        const { data } = await unpublish({ variables: { id: String(id) } })
        if (
          !data?.unpublishCollection ||
          data.unpublishCollection.collection.key
        )
          throw new Error('Unable to unpublish')
        toast({ title: 'unpublished data' })
      } else {
        const regenerate = action === 'regenerate key'
        const { data } = await publish({
          variables: { id: String(id), regenerate },
        })
        if (!data?.publishCollection?.collection.key)
          throw new Error('Unable to publish')
        toast({
          title: regenerate ? 'regenerated data endpoint' : 'published data',
        })
      }
    } catch (error) {
      toast({ tone: 'error', title: errorMessage(error) })
    }
  }
  return { run, busy: publishing || unpublishing }
}

export function PublishCollectionMenuItem({ id }: { id: number }) {
  const { run, busy } = usePublishing(id)
  return (
    <MenuItem onSelect={() => run('publish')} disabled={busy}>
      publish
    </MenuItem>
  )
}

const hints = {
  publish: 'Publishing exposes a public GraphQL endpoint.',
  unpublish:
    'Unpublishing disables the endpoint. Publishing again creates a new key.',
  'regenerate key':
    'Regenerating the key breaks integrations that use the current key.',
}

export function PublishingButtons({
  id,
  published,
}: {
  id: number
  published: boolean
}) {
  const { run, busy } = usePublishing(id)
  const [pending, setPending] = useState<Action>()
  const actions: Action[] = published
    ? ['unpublish', 'regenerate key']
    : ['publish']
  function select(action: Action) {
    if (action !== 'publish' && pending !== action) {
      setPending(action)
      return
    }
    setPending(undefined)
    void run(action)
  }
  return (
    <>
      {actions.map((action) => (
        <Tooltip key={action} content={hints[action]}>
          <Button
            disabled={busy}
            onClick={() => select(action)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setPending(undefined)
            }}
          >
            {pending === action ? 'confirm' : action}
          </Button>
        </Tooltip>
      ))}
    </>
  )
}

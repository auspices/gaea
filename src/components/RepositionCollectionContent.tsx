import { MenuItem, useToast } from '@auspices/iris'

import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { useRefetch } from '../hooks'
import { errorMessage } from '../util/errors'
import {
  ReorderAction,
  RepositionCollectionContentMutation,
  RepositionCollectionContentMutationVariables,
} from '../generated/graphql'

export { ReorderAction }

export const REPOSITION_COLLECTION_CONTENT_MUTATION = gql`
  mutation RepositionCollectionContentMutation(
    $contentId: ID!
    $action: ReorderAction!
  ) {
    repositionCollectionContent(
      input: { contentId: $contentId, action: $action }
    ) {
      collection {
        id
      }
    }
  }
`

type RepositionCollectionContentProps = {
  action: ReorderAction
  contentId: number
}

export function RepositionCollectionContent({
  contentId,
  action,
}: RepositionCollectionContentProps) {
  const { refetch } = useRefetch()
  const { toast } = useToast()

  const [reposition] = useMutation<
    RepositionCollectionContentMutation,
    RepositionCollectionContentMutationVariables
  >(REPOSITION_COLLECTION_CONTENT_MUTATION)

  async function handleSelect() {
    try {
      await reposition({
        variables: { contentId: `${contentId}`, action },
      })
      await refetch()
    } catch (err) {
      toast({ tone: 'error', title: errorMessage(err) })
    }
  }
  return (
    <MenuItem onSelect={handleSelect}>
      {
        {
          [ReorderAction.MoveToTop]: 'move to start',
          [ReorderAction.MoveToBottom]: 'move to end',
          [ReorderAction.MoveUp]: 'move left',
          [ReorderAction.MoveDown]: 'move right',
          [ReorderAction.InsertAt]: 'move to',
        }[action]
      }
    </MenuItem>
  )
}

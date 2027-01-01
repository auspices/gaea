import { MenuItem, useToast } from '@auspices/iris'
import React, { useState } from 'react'
import { useMutation } from '@apollo/client'
import { gql } from 'graphql-tag'
import { errorMessage } from '../util/errors'
import { useRefetch } from '../hooks'
import {
  RemoveFromCollectionMutation,
  RemoveFromCollectionMutationVariables,
} from '../generated/graphql'

export const REMOVE_FROM_COLLECTION_MUTATION = gql`
  mutation RemoveFromCollectionMutation($contentId: ID!) {
    removeFromCollection(input: { contentId: $contentId }) {
      collection {
        id
      }
    }
  }
`

type RemoveFromCollectionProps = {
  children: React.ReactNode
  contentId: number
}

export function RemoveFromCollection({
  contentId,
  children,
}: RemoveFromCollectionProps) {
  const [confirm, setConfirm] = useState(false)
  const { refetch } = useRefetch()
  const { toast } = useToast()

  const [removeFromCollection] = useMutation<
    RemoveFromCollectionMutation,
    RemoveFromCollectionMutationVariables
  >(REMOVE_FROM_COLLECTION_MUTATION)

  async function handleSelect(event: Event) {
    if (!confirm) {
      event.preventDefault()
      setConfirm(true)
      return
    }
    try {
      await removeFromCollection({
        variables: { contentId: `${contentId}` },
      })
      toast({ title: 'successfully removed' })
      await refetch()
    } catch (err) {
      toast({ tone: 'error', title: errorMessage(err) })
    }
  }
  return (
    <MenuItem onSelect={handleSelect}>
      {confirm ? 'confirm' : children}
    </MenuItem>
  )
}

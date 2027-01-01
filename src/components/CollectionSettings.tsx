import { useToast } from '@auspices/iris'
import React, { useCallback } from 'react'
import { useMutation } from '@apollo/client'
import { useDebouncedCallback } from 'use-debounce'
import { gql } from 'graphql-tag'
import { KeyValueEditor, StackProps, toSchema } from '@auspices/eos'
import { errorMessage } from '../util/errors'
import {
  CollectionSettingsFragment,
  CollectionSettingsMutation,
  CollectionSettingsMutationVariables,
} from '../generated/graphql'

export const COLLECTION_SETTINGS_FRAGMENT = gql`
  fragment CollectionSettingsFragment on Collection {
    id
    title
    metadata
  }
`

export const COLLECTION_SETTINGS_MUTATION = gql`
  mutation CollectionSettingsMutation(
    $id: ID!
    $title: String
    $metadata: JSON
  ) {
    updateCollection(
      input: { id: $id, title: $title, metadata: $metadata, replace: true }
    ) {
      collection {
        ...CollectionSettingsFragment
      }
    }
  }
  ${COLLECTION_SETTINGS_FRAGMENT}
`

export type CollectionSettingsProps = StackProps & {
  collection: CollectionSettingsFragment
}

export const CollectionSettings: React.FC<CollectionSettingsProps> = ({
  collection,
  ...rest
}) => {
  const { toast } = useToast()
  const [updateCollection] = useMutation<
    CollectionSettingsMutation,
    CollectionSettingsMutationVariables
  >(COLLECTION_SETTINGS_MUTATION)

  const handleChange = useCallback(
    async (data: Record<string, string>) => {
      try {
        await updateCollection({
          variables: {
            id: `${collection.id}`,
            metadata: JSON.stringify(data),
          },
        })
        toast({ title: 'saved' })
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
      }
    },
    [collection.id, toast, updateCollection]
  )

  const debouncedHandleChange = useDebouncedCallback(handleChange, 500)

  return (
    <KeyValueEditor
      schema={toSchema(collection.metadata)}
      data={collection.metadata}
      onChange={debouncedHandleChange}
      {...rest}
    />
  )
}

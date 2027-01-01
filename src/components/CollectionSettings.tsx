import React from 'react'
import { useMutation } from '@apollo/client'
import { MetadataEditor } from './MetadataEditor'
import { gql } from 'graphql-tag'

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

export type CollectionSettingsProps = {
  collection: CollectionSettingsFragment
}

export const CollectionSettings: React.FC<CollectionSettingsProps> = ({
  collection,
}) => {
  const [updateCollection] = useMutation<
    CollectionSettingsMutation,
    CollectionSettingsMutationVariables
  >(COLLECTION_SETTINGS_MUTATION)

  return (
    <MetadataEditor
      metadata={collection.metadata}
      save={(metadata) =>
        updateCollection({ variables: { id: String(collection.id), metadata } })
      }
    />
  )
}

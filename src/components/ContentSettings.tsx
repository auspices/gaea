import React from 'react'
import { useMutation } from '@apollo/client'
import { MetadataEditor } from './MetadataEditor'
import { gql } from 'graphql-tag'

import {
  ContentSettingsFragment,
  ContentSettingsMutation,
  ContentSettingsMutationVariables,
} from '../generated/graphql'

export const CONTENT_SETTINGS_FRAGMENT = gql`
  fragment ContentSettingsFragment on Content {
    id
    metadata
  }
`

export const CONTENT_SETTINGS_MUTATION = gql`
  mutation ContentSettingsMutation($id: ID!, $metadata: JSON) {
    updateContent(input: { id: $id, metadata: $metadata, replace: true }) {
      content {
        ...ContentSettingsFragment
      }
    }
  }
  ${CONTENT_SETTINGS_FRAGMENT}
`

export type ContentSettingsProps = {
  content: ContentSettingsFragment
}

export const ContentSettings: React.FC<ContentSettingsProps> = ({
  content,
}) => {
  const [updateContent] = useMutation<
    ContentSettingsMutation,
    ContentSettingsMutationVariables
  >(CONTENT_SETTINGS_MUTATION)

  return (
    <MetadataEditor
      metadata={content.metadata}
      save={(metadata) =>
        updateContent({ variables: { id: String(content.id), metadata } })
      }
    />
  )
}

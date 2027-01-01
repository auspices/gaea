import { useToast } from '@auspices/iris'
import React, { useCallback } from 'react'
import { useMutation } from '@apollo/client'
import { useDebouncedCallback } from 'use-debounce'
import { gql } from 'graphql-tag'
import { KeyValueEditor, toSchema } from '@auspices/eos'
import { errorMessage } from '../util/errors'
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
  ...rest
}) => {
  const { toast } = useToast()
  const [updateContent] = useMutation<
    ContentSettingsMutation,
    ContentSettingsMutationVariables
  >(CONTENT_SETTINGS_MUTATION)

  const handleChange = useCallback(
    async (data: Record<string, string>) => {
      try {
        await updateContent({
          variables: {
            id: `${content.id}`,
            metadata: JSON.stringify(data),
          },
        })
        toast({ title: 'saved' })
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
      }
    },
    [content.id, toast, updateContent]
  )

  const debouncedHandleChange = useDebouncedCallback(handleChange, 500)

  return (
    <KeyValueEditor
      schema={toSchema(content.metadata)}
      data={content.metadata}
      onChange={debouncedHandleChange}
      {...rest}
    />
  )
}

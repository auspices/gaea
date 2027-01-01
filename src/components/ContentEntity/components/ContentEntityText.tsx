import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { TextArea, Joined, DefinitionList } from '@auspices/iris'
import {
  EntityTypes,
  ContentEntityTextFragment,
  UpdateContentEntityTextMutation,
  UpdateContentEntityTextMutationVariables,
} from '../../../generated/graphql'
import { useAutosave } from '../../../hooks/useAutosave'

export const CONTENT_ENTITY_TEXT_FRAGMENT = gql`
  fragment ContentEntityTextFragment on Text {
    id
    body
    updatedAt(relative: true)
    createdAt(format: "%Y-%m-%d")
  }
`

export const UPDATE_CONTENT_ENTITY_TEXT_MUTATION = gql`
  mutation UpdateContentEntityTextMutation(
    $id: ID!
    $type: EntityTypes!
    $value: String!
  ) {
    updateEntity(input: { id: $id, value: $value, type: $type }) {
      entity {
        ...ContentEntityTextFragment
        __typename
      }
    }
  }
  ${CONTENT_ENTITY_TEXT_FRAGMENT}
`

export function ContentEntityText({
  text,
}: {
  text: ContentEntityTextFragment
}) {
  const [update] = useMutation<
    UpdateContentEntityTextMutation,
    UpdateContentEntityTextMutationVariables
  >(UPDATE_CONTENT_ENTITY_TEXT_MUTATION)
  const { dirty, schedule } = useAutosave((value: string) =>
    update({
      variables: { id: String(text.id), type: EntityTypes.Text, value },
    })
  )
  return (
    <Joined direction="vertical" className="grow full">
      <TextArea
        className="grow text-editor"
        aria-label="Text"
        defaultValue={text.body}
        onChange={(event) => schedule(event.currentTarget.value)}
      />
      <DefinitionList size="small">
        <dt>added on</dt>
        <dd>{text.createdAt}</dd>
        <dt>last updated</dt>
        <dd aria-live="polite">{dirty ? 'unsaved' : text.updatedAt}</dd>
      </DefinitionList>
    </Joined>
  )
}

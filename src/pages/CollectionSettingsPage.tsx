import {
  Icon,
  Truncate,
  Button,
  ButtonLink,
  Cell,
  Input,
  Joined,
  Stack,
  TextField,
  useToast,
} from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { gql } from 'graphql-tag'
import { useParams } from 'react-router-dom'
import { NavButton } from '../components/NavButton'
import { useMutation, useSuspenseQuery } from '@apollo/client'
import { useHrefs } from '../hooks'
import { DeleteCollection } from '../components/DeleteCollection'
import { errorMessage } from '../util/errors'
import {
  CollectionSettingsPageQuery,
  CollectionSettingsPageQueryVariables,
  UpadateCollectionSettingsMutation,
} from '../generated/graphql'
import { BottomNav } from '../components/BottomNav'
import { PublishingButtons } from '../components/PublishCollection'

export const UPDATE_COLLECTION_SETTINGS_MUTATION = gql`
  mutation UpadateCollectionSettingsMutation($id: ID!, $title: String) {
    updateCollection(input: { id: $id, title: $title }) {
      collection {
        id
        title
      }
    }
  }
`

export const COLLECTION_SETTINGS_PAGE_QUERY = gql`
  query CollectionSettingsPageQuery($id: ID!) {
    me {
      id
      slug
      username
      collection(id: $id) {
        id
        key
        slug
        title
      }
    }
  }
`

enum Mode {
  Resting,
  Dirty,
  Saving,
}

export const CollectionSettingsPage: React.FC = () => {
  const { id = '' } = useParams()
  const { data, refetch } = useSuspenseQuery<
    CollectionSettingsPageQuery,
    CollectionSettingsPageQueryVariables
  >(COLLECTION_SETTINGS_PAGE_QUERY, {
    variables: { id },
  })

  const [updateCollectionSettings] =
    useMutation<UpadateCollectionSettingsMutation>(
      UPDATE_COLLECTION_SETTINGS_MUTATION
    )

  const hrefs = useHrefs()

  const { toast } = useToast()

  const [mode, setMode] = useState(Mode.Resting)
  const [state, setState] = useState<string>()

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (mode !== Mode.Dirty) return

      setMode(Mode.Saving)
      toast({ title: 'saving' })

      try {
        await updateCollectionSettings({
          variables: { id, title: state },
        })
        setMode(Mode.Resting)
        toast({ title: 'updated' })
        React.startTransition(() => {
          void refetch()
        })
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
        setMode(Mode.Dirty)
      }
    },
    [id, mode, refetch, toast, state, updateCollectionSettings]
  )

  const {
    me,
    me: { collection },
  } = data

  return (
    <>
      <title>{['settings', collection.title, 'auspices'].join(' / ')}</title>

      <Stack className="grow">
        <Joined direction="vertical">
          <Joined direction="responsive">
            <Joined className="breadcrumbs">
              <NavButton to={hrefs.collections()}>
                <Icon name="left" />
                <Truncate>{me.username}</Truncate>
              </NavButton>
              <NavButton
                className="grow"
                to={hrefs.collection(collection.slug)}
              >
                <Icon name="left" />
                <Truncate>{collection.title}</Truncate>
              </NavButton>
            </Joined>
            <Cell className="grow">settings</Cell>
          </Joined>
          <form onSubmit={handleSubmit}>
            <Joined direction="vertical">
              <TextField
                label="title"
                name="title"
                required
                value={state ?? collection.title}
                disabled={mode === Mode.Saving}
                onChange={(event) => {
                  setMode(Mode.Dirty)
                  setState(event.target.value)
                }}
              />
              <Button type="submit" disabled={mode !== Mode.Dirty}>
                {mode === Mode.Saving ? 'saving' : 'save'}
              </Button>
            </Joined>
          </form>
        </Joined>
        {collection.key ? (
          <Joined direction="vertical">
            <Input
              aria-label="GraphQL endpoint"
              value={'https://atlas.auspic.es/graph/' + collection.key}
              readOnly
            />
            <Joined direction="responsive" equal>
              <ButtonLink
                href={hrefs.data(collection.key)}
                target="_blank"
                rel="noreferrer"
              >
                open graphql endpoint in glyph
              </ButtonLink>
              <PublishingButtons
                key={collection.key}
                id={collection.id}
                published
              />
            </Joined>
          </Joined>
        ) : (
          <PublishingButtons id={collection.id} published={false} />
        )}
        <BottomNav>
          <DeleteCollection id={id} confirmation={collection.title} />
        </BottomNav>
      </Stack>
    </>
  )
}

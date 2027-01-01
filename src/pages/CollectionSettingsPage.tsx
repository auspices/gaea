import { useToast } from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { gql } from 'graphql-tag'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@apollo/client'
import {
  Box,
  Button,
  Caret,
  Cell,
  Input,
  Loading,
  Stack,
  Tooltip,
} from '@auspices/eos'
import { useHrefs } from '../hooks'
import { DeleteCollection } from '../components/DeleteCollection'
import { Fieldset, FieldsetData } from '../components/Fieldset'
import { errorMessage } from '../util/errors'
import {
  CollectionSettingsPageQuery,
  CollectionSettingsPageQueryVariables,
  UpadateCollectionSettingsMutation,
} from '../generated/graphql'
import { BottomNav } from '../components/BottomNav'
import { UnpublishCollectionButton } from '../components/UnpublishCollection'
import { PublishCollectionButton } from '../components/PublishCollection'

export const UPDATE_COLLECTION_SETTINGS_MUTATION = gql`
  mutation UpadateCollectionSettingsMutation($id: ID!, $title: String) {
    updateCollection(input: { id: $id, title: $title }) {
      collection {
        id
        name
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
  const { data, loading, error, refetch } = useQuery<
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
  const [state, setState] = useState<FieldsetData>()

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (mode !== Mode.Dirty) return

      setMode(Mode.Saving)
      toast({ title: 'saving' })

      try {
        await updateCollectionSettings({
          variables: { id, title: state?.title },
        })
        setMode(Mode.Resting)
        toast({ title: 'updated' })
        refetch()
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
        setMode(Mode.Dirty)
      }
    },
    [id, mode, refetch, toast, state, updateCollectionSettings]
  )

  const handleChange = useCallback((data: FieldsetData) => {
    setMode(Mode.Dirty)
    setState(data)
  }, [])

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <Loading />
  }

  const {
    me,
    me: { collection },
  } = data

  return (
    <>
      <title>{['settings', collection.title, 'auspices'].join(' / ')}</title>

      <Stack flex="1">
        <Stack direction={['vertical', 'vertical', 'horizontal']}>
          <Stack direction="horizontal">
            <Button as={Link} to={hrefs.collections()}>
              <Caret direction="left" mr={3} />
              {me.username}
            </Button>

            <Button as={Link} to={hrefs.collection(collection.slug)} flex="1">
              <Caret direction="left" mr={3} />
              {collection.title}
            </Button>
          </Stack>

          <Cell as="h1" flex="1">
            settings
          </Cell>
        </Stack>

        <Stack
          // @ts-ignore
          as="form"
          onSubmit={handleSubmit}
        >
          <Fieldset
            data={{ title: collection.title }}
            onChange={handleChange}
          />

          <Button width="100%" type="submit" disabled={mode !== Mode.Dirty}>
            {
              {
                [Mode.Resting]: 'save',
                [Mode.Dirty]: 'save',
                [Mode.Saving]: 'saving',
              }[mode]
            }
          </Button>
        </Stack>

        <Stack mt={8}>
          {collection.key ? (
            <Stack>
              <Input
                value={`https://atlas.auspic.es/graph/${collection.key}`}
                disabled
              />

              <Stack direction={['vertical', 'vertical', 'horizontal']}>
                <Button
                  key="data"
                  as="a"
                  href={hrefs.data(collection.key)}
                  target="_blank"
                  flex={1}
                >
                  open graphql endpoint in glyph
                </Button>

                <Box flex={1}>
                  <Tooltip
                    label="unpublishing will disable the graphql endpoint; re-enabling it will change the key"
                    placement="bottom"
                  >
                    <UnpublishCollectionButton
                      width="100%"
                      id={collection.id}
                    />
                  </Tooltip>
                </Box>

                <Box flex={1}>
                  <Tooltip
                    label="re-publshing will regenerate and change the key; breaking any existing integrations"
                    placement="bottom"
                  >
                    <PublishCollectionButton
                      width="100%"
                      id={collection.id}
                      regenerate
                    />
                  </Tooltip>
                </Box>
              </Stack>
            </Stack>
          ) : (
            <Stack>
              <Tooltip
                label="publishing will expose a publicly available graphql endpoint"
                placement="bottom"
              >
                <PublishCollectionButton id={collection.id} />
              </Tooltip>
            </Stack>
          )}
        </Stack>
      </Stack>

      <BottomNav>
        <DeleteCollection
          width="100%"
          id={id}
          confirmation={collection.title}
        />
      </BottomNav>
    </>
  )
}

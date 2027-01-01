import {
  Button,
  ClearableInput,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose,
  Joined,
  useToast,
} from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { useNavigate } from 'react-router-dom'
import { useContextualRef, useHrefs } from '../hooks'
import { errorMessage } from '../util/errors'
import { COLLECTION_STUB_FRAGMENT } from './CollectionStub'
import {
  CreateCollectionMutation,
  CreateCollectionMutationVariables,
} from '../generated/graphql'
import { AUTOFOCUS } from '../util/autoFocus'

export const CREATE_COLLECTION_MUTATION = gql`
  mutation CreateCollectionMutation($title: String!) {
    createCollection(input: { title: $title }) {
      collection {
        title
        slug
        ...CollectionStubFragment
      }
    }
  }
  ${COLLECTION_STUB_FRAGMENT}
`

enum Mode {
  Resting,
  Creating,
  Error,
}

export type CreateCollectionProps = {
  onChange?(value: string): void
}

export const CreateCollection: React.FC<CreateCollectionProps> = ({
  onChange,
}) => {
  const [createCollection] = useMutation<
    CreateCollectionMutation,
    CreateCollectionMutationVariables
  >(CREATE_COLLECTION_MUTATION)

  const navigate = useNavigate()
  const hrefs = useHrefs()

  const { setContextualRef } = useContextualRef()

  const { toast } = useToast()

  const [mode, setMode] = useState(Mode.Resting)
  const [value, setValue] = useState('')

  const handleChange = useCallback(
    (value: string) => {
      setValue(value)
      onChange && onChange(value)
    },
    [onChange]
  )

  const handleConfirm = useCallback(async () => {
    setMode(Mode.Creating)

    try {
      const { data } = await createCollection({ variables: { title: value } })
      const { collection } = data!.createCollection!
      toast({ title: `successfully created ${collection.title}` })
      navigate(hrefs.collection(collection.slug))
    } catch (err) {
      setMode(Mode.Error)
      toast({ tone: 'error', title: errorMessage(err) })
    }
  }, [createCollection, navigate, hrefs, toast, value])

  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <form
        className="grow"
        onSubmit={(event) => {
          event.preventDefault()
          if (value.trim()) setConfirming(true)
        }}
      >
        <Joined>
          <ClearableInput
            ref={setContextualRef('primaryInput')}
            name="title"
            placeholder="find or create collection"
            aria-label="Find or create collection"
            value={value}
            onValueChange={handleChange}
            disabled={mode === Mode.Creating}
            required
            autoFocus={AUTOFOCUS}
            autoComplete="off"
          />
          {value !== '' && (
            <Button type="submit" disabled={mode === Mode.Creating}>
              add
            </Button>
          )}
        </Joined>
      </form>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>create “{value}”</DialogTitle>
          <Joined equal>
            <DialogClose asChild>
              <Button>cancel</Button>
            </DialogClose>
            <Button onClick={handleConfirm} disabled={mode === Mode.Creating}>
              {mode === Mode.Creating ? 'creating' : 'create'}
            </Button>
          </Joined>
        </DialogContent>
      </Dialog>
    </>
  )
}

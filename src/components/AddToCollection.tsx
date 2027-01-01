import { Button, ClearableInput, Joined, useToast } from '@auspices/iris'
import { useState, useEffect } from 'react'
import { FilesUploader } from './FilesUploader'
import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { useContextualRef, useHrefs, usePagination, useRefetch } from '../hooks'
import { errorMessage } from '../util/errors'
import { useNavigate } from 'react-router'
import {
  AddToCollectionMutation,
  AddToCollectionMutationVariables,
} from '../generated/graphql'
import { AUTOFOCUS } from '../util/autoFocus'

const ADD_TO_COLLECTION_MUTATION = gql`
  mutation AddToCollectionMutation(
    $id: ID!
    $value: String
    $image: ImageInput
    $attachment: AttachmentInput
  ) {
    addToCollection(
      input: { id: $id, value: $value, image: $image, attachment: $attachment }
    ) {
      collection {
        id
      }
      content {
        id
      }
    }
  }
`

export function AddToCollection({ id }: { id: number }) {
  const hrefs = useHrefs()
  const navigate = useNavigate()
  const { refetch } = useRefetch()
  const { page, per, encode } = usePagination()
  const { toast } = useToast()
  const { setContextualRef } = useContextualRef()
  const [add, { loading }] = useMutation<
    AddToCollectionMutation,
    AddToCollectionMutationVariables
  >(ADD_TO_COLLECTION_MUTATION)
  const [value, setValue] = useState('')
  const [go, setGo] = useState(false)
  useEffect(() => {
    function modifier(event: KeyboardEvent) {
      setGo(event.metaKey)
    }
    function clear() {
      setGo(false)
    }
    window.addEventListener('keydown', modifier)
    window.addEventListener('keyup', modifier)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', modifier)
      window.removeEventListener('keyup', modifier)
      window.removeEventListener('blur', clear)
    }
  }, [])

  async function refresh() {
    if (page !== 1) navigate({ search: encode({ page: 1, per }) })
    else await refetch()
  }

  async function addInput(open: boolean) {
    if (loading || !value.trim()) return
    try {
      const { data } = await add({ variables: { id: String(id), value } })
      const content = data?.addToCollection?.content
      if (!content) throw new Error('Unable to add content')
      setValue('')
      toast({ title: 'added successfully' })
      if (open) navigate(hrefs.content(content.id))
      else await refresh()
    } catch (error) {
      toast({ tone: 'error', title: errorMessage(error) })
    }
  }

  async function addFile({ file, url }: { file: File; url: string }) {
    const payload = {
      url,
      fileName: file.name,
      fileContentType: file.type,
      fileContentLength: file.size,
    }
    const upload = file.type.startsWith('image/')
      ? { image: payload }
      : { attachment: payload }
    const { data } = await add({ variables: { id: String(id), ...upload } })
    if (!data?.addToCollection?.content) throw new Error('Unable to add file')
  }

  return (
    <form
      className="grow"
      onSubmit={(event) => {
        event.preventDefault()
        addInput(go)
      }}
    >
      <Joined>
        <ClearableInput
          ref={setContextualRef('collectionInput')}
          placeholder="add to this collection"
          aria-label="Add to this collection"
          value={value}
          onValueChange={setValue}
          autoComplete="off"
          autoFocus={AUTOFOCUS}
          readOnly={loading}
          required
          onKeyDown={(event) => {
            if (event.metaKey && event.key === 'Enter') {
              event.preventDefault()
              addInput(true)
            }
          }}
        />
        {value !== '' && (
          <Button type="submit" disabled={loading}>
            {go ? 'add + go' : 'add'}
          </Button>
        )}
        <FilesUploader onUpload={addFile} onComplete={refresh} />
      </Joined>
    </form>
  )
}

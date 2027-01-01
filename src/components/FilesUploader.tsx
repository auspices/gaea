import { useApolloClient } from '@apollo/client'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  UploadProgress,
  useToast,
} from '@auspices/iris'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { gql } from 'graphql-tag'
import { uploadFile } from '../util/uploadFile'
import { errorMessage } from '../util/errors'
import {
  FilesUploaderQuery,
  FilesUploaderQueryVariables,
} from '../generated/graphql'

export const FILES_UPLOADER_QUERY = gql`
  query FilesUploaderQuery($uploads: [UploadInput!]!) {
    me {
      id
      presignedUploadUrls(uploads: $uploads)
    }
  }
`

type Props = {
  onUpload: (upload: { file: File; url: string }) => Promise<void>
  onComplete: () => Promise<void>
}

export function FilesUploader({ onUpload, onComplete }: Props) {
  const client = useApolloClient()
  const { toast } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [uploads, setUploads] = useState<{ label: string; value: number }[]>([])

  async function start(files: File[]) {
    if (!files.length || uploads.length) return
    setUploads(files.map((file) => ({ label: file.name, value: 0 })))
    try {
      const { data } = await client.query<
        FilesUploaderQuery,
        FilesUploaderQueryVariables
      >({
        query: FILES_UPLOADER_QUERY,
        fetchPolicy: 'no-cache',
        variables: { uploads: files.map(({ name, type }) => ({ name, type })) },
      })
      const urls = data.me.presignedUploadUrls
      if (urls.length !== files.length)
        throw new Error('Missing file upload URLs')
      const results = await Promise.all(
        files.map(async (file, index) => {
          function progress(value: number) {
            setUploads((rows) =>
              rows.map((row, i) => (i === index ? { ...row, value } : row))
            )
          }
          try {
            const url = await uploadFile(file, urls[index], progress)
            await onUpload({ url, file })
            progress(100)
            return true
          } catch (error) {
            toast({
              tone: 'error',
              title: file.name + ' — ' + errorMessage(error),
            })
            return false
          }
        })
      )
      const count = results.filter(Boolean).length
      if (count) {
        await onComplete()
        toast({ title: count === 1 ? '1 file added' : count + ' files added' })
      }
    } catch (error) {
      toast({ tone: 'error', title: errorMessage(error) })
    } finally {
      setUploads([])
    }
  }

  const drop = useEffectEvent((files: File[]) => start(files))
  useEffect(() => {
    function over(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      setDragging(true)
    }
    function leave(event: DragEvent) {
      if (!event.relatedTarget) setDragging(false)
    }
    function receive(event: DragEvent) {
      setDragging(false)
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      drop(Array.from(event.dataTransfer.files))
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', receive)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', receive)
    }
  }, [])
  return (
    <>
      <IconButton
        label="Add files"
        title="drop or click to add files"
        icon="plus"
        onClick={() => input.current?.click()}
      />
      <input
        hidden
        ref={input}
        type="file"
        multiple
        onChange={(event) => {
          start(Array.from(event.target.files ?? []))
          event.target.value = ''
        }}
      />
      <Dialog
        open={dragging || uploads.length > 0}
        onOpenChange={() => setDragging(false)}
      >
        <DialogContent className="uploads" aria-describedby={undefined}>
          <DialogTitle>
            {uploads.length ? 'uploading' : 'drop files here'}
          </DialogTitle>
          {uploads.map((row, index) => (
            <UploadProgress key={index} {...row} />
          ))}
        </DialogContent>
      </Dialog>
    </>
  )
}

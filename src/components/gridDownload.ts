import { downloadZip } from 'client-zip'
import type {
  DownloadEntity,
  SelectedContentsQuery,
} from '../generated/graphql'
import { collection } from '../hooks/useHrefs'
import { snapshot, SELECTED_CONTENTS, type Batch } from './gridBatch'

type Folder = Extract<DownloadEntity, { __typename: 'Collection' }>

function safeName(value: string) {
  const clean = value
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, '_')
    .trim()
    .replace(/[. ]+$/, '')
  return clean.length > 80
    ? clean.slice(0, 60) + '…' + clean.slice(-16)
    : clean || 'untitled'
}

// Number entries in grid order so duplicate names remain distinct.
function orderedPrefix(index: number, count: number) {
  return String(index + 1).padStart(String(count).length, '0') + ' '
}

async function fetchOriginal(url: URL, signal: AbortSignal) {
  const atlas = url.origin === 'https://static.atlas.auspic.es'
  const options: RequestInit = {
    signal,
    credentials: 'omit',
    cache: 'no-store',
  }
  if (!atlas || !import.meta.env.DEV) {
    try {
      return await fetch(url, options)
    } catch (error) {
      if (!atlas || signal.aborted) throw error
    }
  }
  const response = await fetch('/__atlas-original' + url.pathname, options)
  // A missing route on a static host may return the SPA shell with status 200.
  if (
    response.ok &&
    !response.headers
      .get('content-type')
      ?.startsWith('application/octet-stream')
  )
    throw new Error('Invalid download response')
  return response
}

async function entry(
  file: DownloadEntity,
  prefix: string,
  signal: AbortSignal
) {
  switch (file.__typename) {
    case 'Text':
      return { name: prefix + 'text.txt', input: file.body }
    case 'Link':
      return { name: prefix + 'link.txt', input: file.url }
    case 'Collection':
      // Nested collections can form cycles. Keep their links at the next level.
      return {
        name: prefix + safeName(file.title) + '.txt',
        input: new URL(collection(file.slug), location.origin).href,
      }
    case 'Image':
    case 'Attachment': {
      const url = new URL(file.url)
      let filename = file.name
      if (file.__typename === 'Image') {
        // Atlas can use the source URL's basename, even for extensionless URLs.
        filename = filename.split(/[?#]/)[0]
        const extension = url.pathname.match(/\.[a-z0-9]{1,8}$/i)?.[0]
        if (extension && !/\.[a-z0-9]{1,8}$/i.test(filename))
          filename += extension
      }
      const name = prefix + safeName(filename)
      const response = await fetchOriginal(url, signal).catch(() => {
        throw new Error('Could not fetch ' + name)
      })
      if (!response.ok)
        throw new Error(
          'Could not fetch ' + name + ' (' + response.status + ')'
        )
      return { name, input: response }
    }
  }
}

async function* contents(
  folder: Folder,
  path: string,
  { client, signal }: Batch
) {
  const count = folder.counts.contents
  const ids = new Set<number>()
  const per = 50 // Atlas page limit
  for (let offset = 0; offset < count; offset += per) {
    await new Promise((resolve) => setTimeout(resolve, 100))
    signal.throwIfAborted()
    const { data } = await client.query<SelectedContentsQuery>({
      query: SELECTED_CONTENTS,
      variables: {
        id: folder.slug,
        page: 1 + offset / per,
        per,
        download: true,
      },
      fetchPolicy: 'no-cache',
      context: { fetchOptions: { signal } },
    })
    const result = data.me.collection
    const stale = new Error('The collection changed. Refresh and select again.')
    if (
      result.id !== folder.id ||
      result.counts.contents !== count ||
      result.contents.length !== Math.min(per, count - offset)
    )
      throw stale
    for (const item of result.contents) {
      signal.throwIfAborted()
      if (ids.has(item.id)) throw stale
      yield await entry(
        item.file,
        path + orderedPrefix(ids.size, count),
        signal
      )
      ids.add(item.id)
    }
  }
}

export async function downloadSelection(batch: Batch) {
  const {
    signal,
    report,
    selection: { source },
  } = batch
  const targets = await snapshot({ ...batch, action: 'download zip' })
  signal.throwIfAborted()
  const files: DownloadEntity[] = targets.map(
    ({ file, id, title, counts, slug }) => {
      if (file) return file
      if (source.kind === 'collections' && counts && title && slug)
        return { __typename: 'Collection', id, title, counts, slug }
      throw new Error('Missing file details. Refresh and select again.')
    }
  )
  const total = files.reduce(
    (sum, file) =>
      sum +
      (file.__typename === 'Collection'
        ? Math.max(1, file.counts.contents)
        : 1),
    0
  )
  async function* entries() {
    let done = 0
    report({ phase: 'applying', done, total })
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted()
      const prefix = orderedPrefix(i, files.length)
      if (file.__typename === 'Collection') {
        const path = prefix + safeName(file.title) + '/'
        yield { name: path }
        if (file.counts.contents) {
          for await (const item of contents(file, path, batch)) {
            yield item
            report({ phase: 'applying', done: ++done, total })
          }
          continue
        }
      } else {
        yield await entry(file, prefix, signal)
      }
      report({ phase: 'applying', done: ++done, total })
    }
  }
  // Response.blob() masks errors from its stream as a generic network error.
  let failure: unknown
  async function* checkedEntries() {
    try {
      yield* entries()
    } catch (error) {
      failure = error
    }
  }
  const blob = await downloadZip(checkedEntries()).blob()
  if (failure) throw failure
  signal.throwIfAborted()
  const link = document.createElement('a')
  link.download =
    (source.kind === 'contents' ? safeName(source.slug) : 'gaea') + '.zip'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

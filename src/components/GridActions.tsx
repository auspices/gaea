import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useQuery } from '@apollo/client'
import {
  Button,
  Cell,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogDescription,
  Joined,
  Progress,
  ClearableInput,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  Icon,
  Truncate,
  useToast,
} from '@auspices/iris'
import { useDebounce } from 'use-debounce'
import type {
  LocusCollectionsQuery,
  LocusCollectionsQueryVariables,
} from '../generated/graphql'
import { errorMessage } from '../util/errors'
import { LOCUS_COLLECTIONS_QUERY } from './collectionSearch'
import {
  runBatch,
  type BatchAction,
  type Selection,
  type Progress as BatchProgress,
} from './gridBatch'

const descriptions = {
  publish:
    'Publishing exposes a public GraphQL endpoint for each collection. Published collections keep their existing keys.',
  unpublish:
    'This disables public endpoints. Publishing again creates new keys.',
  remove:
    'Remove these items from this collection? Other collections will keep their copies.',
  'move to start':
    'Move these items to the start of the collection in their current order?',
  'move to end':
    'Move these items to the end of the collection in their current order?',
}
type Command = keyof typeof descriptions | 'add to collection' | 'download zip'
type Result = { title: string; errors: string[] }
type Props = Selection & { clear: () => void; refresh: () => Promise<unknown> }

export function GridActions({ clear, refresh, ...selection }: Props) {
  const { selected, source } = selection
  const client = useApolloClient()
  const { toast } = useToast()
  const [command, setCommand] = useState<Command>()
  const [progress, setProgress] = useState<BatchProgress>()
  const [stopping, setStopping] = useState(false)
  const [result, setResult] = useState<Result>()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  function close() {
    if (controller.current) return
    setCommand(undefined)
    setResult(undefined)
  }
  async function start(action: BatchAction | 'download zip') {
    if (controller.current) return
    const run = new AbortController()
    controller.current = run
    setStopping(false)
    setProgress({ phase: 'checking', done: 0, total: selected.size })
    try {
      const batch = {
        client,
        selection,
        report: setProgress,
        signal: run.signal,
      }
      if (action === 'download zip') {
        const { downloadSelection } = await import('./gridDownload')
        await downloadSelection(batch)
        setCommand(undefined)
        return
      }
      const { completed, skipped, failures, remaining, wrote } = await runBatch(
        { ...batch, action }
      )
      const title = [
        completed + ' completed',
        skipped && skipped + ' skipped',
        failures.length && failures.length + ' failed',
        remaining && remaining + ' not run',
      ]
        .filter(Boolean)
        .join(', ')
      if (wrote) {
        clear()
        try {
          await refresh()
        } catch {
          failures.push('Could not refresh the grid. Reload before continuing.')
        }
      }
      if (failures.length) setResult({ title, errors: failures })
      else {
        toast({ title })
        setCommand(undefined)
      }
    } catch (error) {
      if (action === 'download zip' && run.signal.aborted) setCommand(undefined)
      else
        setResult({
          title:
            action === 'download zip' ? 'Download failed' : 'No changes made',
          errors: [errorMessage(error)],
        })
    } finally {
      controller.current = null
      setProgress(undefined)
    }
  }
  const actions: Command[] = ['add to collection', 'download zip']
  if (source.kind === 'collections') actions.push('publish', 'unpublish')
  if (source.kind === 'contents')
    actions.push('move to start', 'move to end', 'remove')

  return (
    <>
      {selected.size > 1 && (
        <Joined
          data-selection-controls=""
          className="selection-bar"
          size="small"
          role="group"
          aria-label="Selection"
        >
          <Cell role="status">{selected.size} selected</Cell>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <Button>
                actions <Icon name="down" />
              </Button>
            </MenuTrigger>
            <MenuContent data-selection-controls="" side="top" align="center">
              {actions.map((action) => (
                <MenuItem
                  key={action}
                  onSelect={() => {
                    setCommand(action)
                    if (action === 'download zip') void start(action)
                  }}
                >
                  {action}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </Joined>
      )}
      <Dialog
        open={!!command}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <DialogContent aria-describedby={undefined} className="batch-dialog">
          {progress ? (
            <>
              <DialogTitle aria-live="polite">
                {progress.phase === 'refreshing'
                  ? 'refreshing'
                  : stopping
                  ? 'stopping'
                  : progress.phase === 'checking'
                  ? 'checking selection'
                  : command}{' '}
                · {progress.done} of {progress.total}
              </DialogTitle>
              <Progress
                aria-label="Batch progress"
                max={progress.total}
                value={progress.done}
              />
              <Button
                disabled={stopping || progress.phase === 'refreshing'}
                onClick={() => {
                  setStopping(true)
                  controller.current?.abort()
                }}
              >
                stop
              </Button>
            </>
          ) : result ? (
            <>
              <DialogTitle>{result.title}</DialogTitle>
              <Cell className="batch-errors">{result.errors.join('\n')}</Cell>
              <Button onClick={close}>close</Button>
            </>
          ) : (
            command &&
            command !== 'download zip' && (
              <>
                <DialogTitle>
                  {command} · {selected.size} selected
                </DialogTitle>
                {command === 'add to collection' ? (
                  <Destination
                    owner={source.owner}
                    cancel={close}
                    add={(destination) => start({ destination })}
                  />
                ) : (
                  <>
                    <DialogDescription>
                      {descriptions[command]}
                    </DialogDescription>
                    <Joined equal>
                      <Button onClick={close}>cancel</Button>
                      <Button onClick={() => start(command)}>{command}</Button>
                    </Joined>
                  </>
                )}
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Destination({
  owner,
  cancel,
  add,
}: {
  owner: string
  cancel: () => void
  add: (id: number) => void
}) {
  const [value, setValue] = useState('')
  const [query] = useDebounce(value, 150)
  const { data, loading, error } = useQuery<
    LocusCollectionsQuery,
    LocusCollectionsQueryVariables
  >(LOCUS_COLLECTIONS_QUERY, { variables: { query }, fetchPolicy: 'no-cache' })
  const choices = data?.filtered.collections.filter(
    (item) => 'Collection:' + item.id !== owner
  )
  return (
    <>
      <ClearableInput
        aria-label="Find destination"
        value={value}
        onValueChange={setValue}
        placeholder="find collection"
      />
      {error ? (
        <Cell>{errorMessage(error)}</Cell>
      ) : loading || value !== query ? (
        <Progress aria-label="Finding collections" />
      ) : choices?.length ? (
        choices.map((item) => (
          <Button key={item.id} onClick={() => add(item.id)}>
            <Truncate>{item.title}</Truncate>
          </Button>
        ))
      ) : (
        <Cell>no matching collections</Cell>
      )}
      <Button onClick={cancel}>cancel</Button>
    </>
  )
}

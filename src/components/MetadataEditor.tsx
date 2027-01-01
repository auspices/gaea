import { KeyValueEditor, type KeyValuePair } from '@auspices/iris'
import { useState } from 'react'
import { useAutosave } from '../hooks/useAutosave'

function display(value: unknown) {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export function MetadataEditor({
  metadata,
  save,
}: {
  metadata: Record<string, unknown> | null
  save: (json: string) => Promise<unknown>
}) {
  const [original] = useState(() => Object.entries(metadata ?? {}))
  const { schedule } = useAutosave(save)
  function change(rows: KeyValuePair[]) {
    if (new Set(rows.map((row) => row.key)).size !== rows.length) return
    const entries = rows.map(({ id, key, value }) => {
      const previous = original[Number(id)]
      // Leave numbers and structured values intact when editing another field.
      return [
        key,
        previous && display(previous[1]) === value ? previous[1] : value,
      ]
    })
    schedule(JSON.stringify(Object.fromEntries(entries)))
  }
  return (
    <KeyValueEditor
      defaultValue={original.map(([key, value], index) => ({
        id: String(index),
        key,
        value: display(value),
      }))}
      onValueChange={change}
    />
  )
}

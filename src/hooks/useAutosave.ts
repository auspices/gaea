import { useEffect, useRef, useState } from 'react'
import { useToast } from '@auspices/iris'
import { errorMessage } from '../util/errors'

// Keep writes in order and flush the last draft when its editor unmounts.
export function useAutosave<T>(save: (value: T) => Promise<unknown>) {
  const { toast } = useToast()
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const flush = useRef<(() => void) | undefined>(undefined)
  const queue = useRef(Promise.resolve())
  const revision = useRef(0)
  const [dirty, setDirty] = useState(false)

  useEffect(() => () => flush.current?.(), [])
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function schedule(value: T) {
    clearTimeout(pending.current)
    setDirty(true)
    const version = ++revision.current
    const submit = () => {
      clearTimeout(pending.current)
      flush.current = undefined
      queue.current = queue.current.then(async () => {
        try {
          await save(value)
          if (version === revision.current) setDirty(false)
        } catch (error) {
          toast({ tone: 'error', title: errorMessage(error) })
        }
      })
    }
    flush.current = submit
    pending.current = setTimeout(submit, 500)
  }
  return { schedule, dirty }
}

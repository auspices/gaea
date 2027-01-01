import React, {
  createContext,
  MutableRefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react'

type Refetch = () => Promise<unknown>

const DEFAULT_REFETCH: Refetch = () => Promise.resolve()

const RefetchContext = createContext<{
  refetch: MutableRefObject<Refetch>
  setRefetch(nextRefetch: Refetch): () => void
}>({
  refetch: { current: DEFAULT_REFETCH },
  setRefetch: () => () => {},
})

type RefetchProviderProps = { refetch?: Refetch; children: React.ReactNode }

export const RefetchProvider: React.FC<RefetchProviderProps> = ({
  children,
  refetch = DEFAULT_REFETCH,
}) => {
  const ref = useRef(refetch)

  const setRefetch = useCallback(
    (nextRefetch: () => Promise<unknown>) => {
      ref.current = nextRefetch
      return () => {
        if (ref.current === nextRefetch) ref.current = refetch
      }
    },
    [refetch]
  )

  return (
    <RefetchContext.Provider value={{ refetch: ref, setRefetch }}>
      {children}
    </RefetchContext.Provider>
  )
}

export const useRefetch = ({
  refetch: nextRefetch,
}: {
  refetch?: Refetch
} = {}) => {
  const { setRefetch, refetch } = useContext(RefetchContext)

  useEffect(() => {
    if (!nextRefetch) return
    return setRefetch(nextRefetch)
  }, [nextRefetch, setRefetch])

  const handleRefetch = useCallback(() => {
    return refetch.current()
  }, [refetch])

  return {
    setRefetch,
    refetch: handleRefetch,
  }
}

import React, { Dispatch, SetStateAction, useContext, useState } from 'react'
import { stringify } from 'qs'
import { matchPath, useLocation } from 'react-router'
import { useQueryString } from './useQueryString'

const PaginationContext = React.createContext<{
  total: number
  setTotal: Dispatch<SetStateAction<number>>
}>({ total: 0, setTotal: () => {} })

type PaginationProviderProps = {
  children: React.ReactNode
}

export const PaginationProvider: React.FC<PaginationProviderProps> = ({
  children,
}) => {
  const [total, setTotal] = useState(0)

  return (
    <PaginationContext.Provider value={{ total, setTotal }}>
      {children}
    </PaginationContext.Provider>
  )
}

type Pagination = {
  page: number | string
  per: number | string
}

const encode = ({ page, per }: Pagination) => `?${stringify({ page, per })}`

function positive(value: string | number, fallback: number) {
  const n = Number(value)
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : fallback
}

export const usePagination = () => {
  const { pathname } = useLocation()
  const { total, setTotal } = useContext(PaginationContext)
  const params = useQueryString<Pagination>()
  const list = matchPath('/xs', pathname)
  const [columns] = useState(() =>
    Math.max(
      2,
      Math.min(9, Math.floor((document.documentElement.clientWidth - 8) / 272))
    )
  )
  const per = positive(params.per, list ? 24 : columns * 3)
  const page = positive(params.page, 1)
  const totalPages = Math.ceil(total / per)
  return {
    encode,
    page,
    per,
    total,
    totalPages,
    setTotal,
    prevPage: Math.max(1, page - 1),
    nextPage: page < totalPages ? page + 1 : page,
  }
}

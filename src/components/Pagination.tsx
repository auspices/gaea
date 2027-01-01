import { Pagination as IrisPagination } from '@auspices/iris'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePagination } from '../hooks'

type Props = { href: string; page: number; per: number; total: number }
export function Pagination({ href, page, per, total }: Props) {
  const navigate = useNavigate()
  const { setTotal, encode } = usePagination()
  useEffect(() => {
    setTotal(total)
    return () => setTotal(0)
  }, [setTotal, total])
  return (
    <IrisPagination
      className="grow pagination"
      page={page}
      pageCount={Math.ceil(total / per)}
      onPageChange={(next) => navigate(href + encode({ page: next, per }))}
    />
  )
}

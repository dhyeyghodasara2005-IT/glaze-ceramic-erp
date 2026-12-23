import { useState } from 'react'
import type { Dayjs } from 'dayjs'

/**
 * What a list screen is filtered by: the search text, the dates, a status and the page. Any new filter goes back to
 * the first page. "ALL" means no status filter; `query` is what the list endpoints take.
 */
export function useListFilters<S extends string = never>() {
  const [search, setSearch] = useState<string>()
  const [status, setStatus] = useState<S | 'ALL'>('ALL')
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)

  /** Wraps a filter's setter, so changing it also shows the first page again. */
  const fromFirstPage = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(0)
  }

  return {
    status,
    range,
    page,
    pageSize,
    onSearch: fromFirstPage((v: string) => setSearch(v.trim() || undefined)),
    onStatus: fromFirstPage(setStatus),
    onRange: fromFirstPage(setRange),
    fromFirstPage,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 0 : p - 1)
      setPageSize(size)
    },
    query: {
      status: status === 'ALL' ? undefined : (status as S),
      from: range?.[0]?.format('YYYY-MM-DD'),
      to: range?.[1]?.format('YYYY-MM-DD'),
      search,
      page,
      size: pageSize,
    },
  }
}

export type ListFilters<S extends string> = ReturnType<typeof useListFilters<S>>

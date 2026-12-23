import type { ReactNode } from 'react'
import { Card, DatePicker, Input, Segmented, Select, Table, type TableColumnsType } from 'antd'
import { useTranslation } from 'react-i18next'
import type { PageResponse } from '../api/types'
import EmptyState from './EmptyState'
import { FadeIn } from './motion'
import type { ListFilters } from './useListFilters'

interface StatusOption<S> {
  value: S
  label: string
}

/** Search box and date range, then `children`: the status filter, and any filter only this list has. */
export function ListToolbar<S extends string>({ filters, placeholder, searchWidth = 280, children }: {
  filters: ListFilters<S>
  placeholder: string
  searchWidth?: number
  children?: ReactNode
}) {
  return (
    <FadeIn delay={0.05} className="toolbar">
      <Input.Search allowClear placeholder={placeholder} style={{ maxWidth: searchWidth }} onSearch={filters.onSearch} />
      <DatePicker.RangePicker format="DD-MM-YYYY" value={filters.range} allowEmpty={[true, true]} onChange={filters.onRange} />
      {children}
    </FadeIn>
  )
}

/** Status as a row of buttons, with "All" first. For a few statuses. */
export function StatusSegments<S extends string>({ filters, options }: { filters: ListFilters<S>; options: StatusOption<S>[] }) {
  const { t } = useTranslation()
  return (
    <Segmented<S | 'ALL'> value={filters.status} onChange={filters.onStatus}
      options={[{ value: 'ALL', label: t('common.all') }, ...options]} />
  )
}

/** Status as a dropdown. For more statuses than fit in a row. */
export function StatusSelect<S extends string>({ filters, options, width }: {
  filters: ListFilters<S>
  options: StatusOption<S>[]
  width: number
}) {
  const { t } = useTranslation()
  return (
    <Select<S> allowClear placeholder={t('common.status')} aria-label={t('common.status')} style={{ minWidth: width }}
      value={filters.status === 'ALL' ? undefined : (filters.status as S)} onChange={(v?: S) => filters.onStatus(v ?? 'ALL')}
      options={options} />
  )
}

/** A page of documents: a row opens one, cancelled ones are struck through, and an empty list offers `newButton`. */
export function DocumentTable<S extends string, T extends { id: number; status: string }>({
  filters, data, loading, columns, empty, newButton, onOpen,
}: {
  filters: ListFilters<S>
  data?: PageResponse<T>
  loading: boolean
  columns: TableColumnsType<T>
  empty: string
  newButton?: ReactNode
  onOpen: (row: T) => void
}) {
  return (
    <FadeIn delay={0.1}>
      <Card className="data-card" styles={{ body: { padding: 0 } }}>
        <Table<T>
          rowKey="id"
          columns={columns}
          dataSource={data?.content}
          loading={loading}
          rowClassName={(row) => `clickable-row${row.status === 'CANCELLED' ? ' row-cancelled' : ''}`}
          onRow={(row) => ({ onClick: () => onOpen(row) })}
          locale={{ emptyText: loading ? ' ' : <EmptyState title={empty} action={newButton} /> }}
          pagination={{
            current: filters.page + 1,
            pageSize: filters.pageSize,
            total: data?.totalElements,
            showSizeChanger: true,
            hideOnSinglePage: true,
            onChange: filters.onPage,
          }}
        />
      </Card>
    </FadeIn>
  )
}

/** A document's number, or "Draft" while it has none. */
export function DocumentNo({ no }: { no?: string }) {
  const { t } = useTranslation()
  return no ? <span className="code-badge">{no}</span> : <span className="cell-sub">{t('store.status.DRAFT')}</span>
}

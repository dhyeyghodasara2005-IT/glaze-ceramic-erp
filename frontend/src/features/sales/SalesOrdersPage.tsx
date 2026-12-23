import { useState } from 'react'
import { Button, Segmented, Tag, type TableColumnsType } from 'antd'
import { FileDoneOutlined, PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import { SALES_ORDER_STATUSES, type SalesOrderStatus, type SalesOrderSummary, type SalesOrderType } from '../../api/types'
import NoPlant from '../store/NoPlant'
import { shortDate } from '../store/format'
import { useSalesOrders } from './salesApi'
import { OrderTypeTag, SalesStatusTag } from './SalesStatusTag'

const BASE = '/sales/orders'
type TypeFilter = SalesOrderType | 'ALL'

/** The loading slips of the current plant, newest first. */
export default function SalesOrdersPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const filters = useListFilters<SalesOrderStatus>()
  const [type, setType] = useState<TypeFilter>('ALL')
  const { data, isFetching } = useSalesOrders(currentPlant ? {
    plantId: currentPlant.id,
    type: type === 'ALL' ? undefined : type,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(BASE)

  if (!currentPlant) return <NoPlant />

  const newButton = can('SALES_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${BASE}/new`)}>{t('sales.new')}</Button>
  )
  const columns: TableColumnsType<SalesOrderSummary> = [
    {
      title: t('sales.slipNo'),
      dataIndex: 'slipNo',
      width: 150,
      render: (no: string, o) => (
        <>
          <span className="code-badge">{no}</span>
          <div className="cell-sub">{shortDate(o.slipDate)}</div>
        </>
      ),
    },
    {
      title: t('sales.billedTo'),
      dataIndex: 'partyName',
      render: (name: string, o) => (
        <>
          <div className="cell-title">{name} {o.orderType === 'JOBWORK' && <OrderTypeTag type="JOBWORK" />}</div>
          <div className="cell-sub">{[o.partyCode, o.partyCity].filter(Boolean).join(' · ')}</div>
        </>
      ),
    },
    {
      title: t('sales.orderRef'),
      dataIndex: 'orderRef',
      width: 140,
      responsive: ['md'],
      render: (ref?: string) => ref ?? '–',
    },
    {
      title: t('finishing.boxes'),
      dataIndex: 'boxes',
      width: 170,
      align: 'right',
      render: (b: number, o) => (
        <>
          <b>{b.toLocaleString('en-IN')}</b>
          <div className="cell-sub">
            {t('sales.productsN', { count: o.lines })}
            {!o.matched && o.status === 'DRAFT' && <Tag color="orange" bordered={false} style={{ marginInlineStart: 6 }}>{t('sales.toMatch')}</Tag>}
          </div>
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 130, render: (s: SalesOrderStatus) => <SalesStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('sales.title')} subtitle={t('sales.subtitle')} icon={<FileDoneOutlined />} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('sales.search')}>
        <Segmented<TypeFilter>
          value={type}
          onChange={filters.fromFirstPage(setType)}
          options={[{ value: 'ALL', label: t('common.all') }, { value: 'SALE', label: t('sales.type.SALE') },
            { value: 'JOBWORK', label: t('sales.type.JOBWORK') }]}
        />
        <StatusSegments filters={filters} options={SALES_ORDER_STATUSES.map((s) => ({ value: s, label: t(`sales.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('sales.empty')}
        newButton={newButton} onOpen={(o) => navigate(`${BASE}/${o.id}`)} />
    </>
  )
}

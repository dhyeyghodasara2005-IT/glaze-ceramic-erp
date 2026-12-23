import { Button, type TableColumnsType } from 'antd'
import { PlusOutlined, SyncOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentTable, ListToolbar, StatusSelect } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import { BODY_BATCH_STATUSES, type BodyBatchStatus, type BodyBatchSummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import { qty, shortDate } from '../store/format'
import { useBodyBatches } from './api'
import BatchStatusTag from './BatchStatusTag'

const BASE = '/production/body-batches'

/** Every ball mill charge of the current plant, newest first. */
export default function BodyBatchesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()

  const filters = useListFilters<BodyBatchStatus>()
  const { data, isFetching } = useBodyBatches(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(BASE)

  if (!currentPlant) return <NoPlant />

  const newButton = can('BODY_PREP_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${BASE}/new`)}>{t('prod.newBatch')}</Button>
  )

  const columns: TableColumnsType<BodyBatchSummary> = [
    {
      title: t('prod.batchNo'),
      dataIndex: 'batchNo',
      width: 200,
      render: (no?: string) => (no ? <span className="code-badge">{no}</span> : <span className="cell-sub">{t('prod.status.DRAFT')}</span>),
    },
    {
      title: t('prod.prodDate'),
      dataIndex: 'prodDate',
      width: 130,
      render: (d: string, b) => (
        <>
          <div>{shortDate(d)}</div>
          <div className="cell-sub">{t('prod.shift')} {b.shiftCode}</div>
        </>
      ),
    },
    {
      title: t('prod.ballMill'),
      key: 'mill',
      render: (_, b) => (
        <>
          <div className="cell-title">{b.ballMillName}</div>
          <div className="cell-sub">{[b.recipeCode, t('prod.tonnes', { n: qty(b.chargeTon, 3) })].filter(Boolean).join(' · ')}</div>
        </>
      ),
    },
    {
      title: t('prod.slipTest'),
      key: 'slip',
      width: 170,
      responsive: ['md'],
      render: (_, b) => (b.slipDensity == null ? <span className="cell-sub">–</span> : (
        <>
          <div>{qty(b.slipDensity, 1)} g/L · {qty(b.slipResidue, 2)} %</div>
          <div className="cell-sub">{b.slipTankCode}</div>
        </>
      )),
    },
    { title: t('common.status'), dataIndex: 'status', width: 130, render: (s: BodyBatchStatus) => <BatchStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('prod.batchesTitle')} subtitle={t('prod.batchesSubtitle')} icon={<SyncOutlined />} extra={newButton} />

      <ListToolbar filters={filters} placeholder={t('prod.searchBatches')} searchWidth={260}>
        <StatusSelect filters={filters} width={160} options={BODY_BATCH_STATUSES.map((s) => ({ value: s, label: t(`prod.status.${s}`) }))} />
      </ListToolbar>

      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('prod.emptyBatches')}
        newButton={newButton} onOpen={(b) => navigate(`${BASE}/${b.id}`)} />
    </>
  )
}

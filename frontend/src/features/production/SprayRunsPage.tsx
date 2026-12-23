import { Button, type TableColumnsType } from 'antd'
import { CloudOutlined, PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, SprayRunSummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { DOC_STATUSES } from '../store/docTypes'
import { qty, shortDate } from '../store/format'
import { useSprayRuns } from './api'

const BASE = '/production/spray-runs'
export default function SprayRunsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()

  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = useSprayRuns(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(BASE)

  if (!currentPlant) return <NoPlant />

  const newButton = can('BODY_PREP_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${BASE}/new`)}>{t('prod.newRunFull')}</Button>
  )

  const columns: TableColumnsType<SprayRunSummary> = [
    {
      title: t('prod.runNo'),
      dataIndex: 'runNo',
      width: 200,
      render: (no?: string) => <DocumentNo no={no} />,
    },
    {
      title: t('prod.prodDate'),
      dataIndex: 'prodDate',
      width: 130,
      render: (d: string, r) => (
        <>
          <div>{shortDate(d)}</div>
          <div className="cell-sub">{t('prod.shift')} {r.shiftCode}</div>
        </>
      ),
    },
    {
      title: t('prod.silo'),
      key: 'silo',
      render: (_, r) => (
        <>
          <div className="cell-title">{r.siloName}</div>
          <div className="cell-sub">{r.sprayDryerCode} → {r.siloCode}</div>
        </>
      ),
    },
    {
      title: t('prod.powder'),
      dataIndex: 'powderTon',
      width: 150,
      align: 'right',
      render: (v: number, r) => (
        <>
          <div className="cell-title">{qty(v, 3)} T</div>
          {r.powderMoisture != null && <div className="cell-sub">{qty(r.powderMoisture, 2)} % {t('prod.moisture').toLowerCase()}</div>}
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('prod.runsTitle')} subtitle={t('prod.runsSubtitle')} icon={<CloudOutlined />} extra={newButton} />

      <ListToolbar filters={filters} placeholder={t('prod.searchRuns')} searchWidth={260}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>

      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('prod.emptyRuns')}
        newButton={newButton} onOpen={(r) => navigate(`${BASE}/${r.id}`)} />
    </>
  )
}

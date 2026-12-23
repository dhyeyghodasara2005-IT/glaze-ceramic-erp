import { useEffect, useMemo, useState } from 'react'
import { Button, type TableColumnsType } from 'antd'
import { SwapOutlined, TagsOutlined } from '@ant-design/icons'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentTable, ListToolbar, StatusSelect } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useAuth } from '../../auth/AuthContext'
import { LOT_STATUSES, type LotStatus, type LotSummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import { qty, shortDate } from '../store/format'
import LotStatusTag from './LotStatusTag'
import OpenLotModal from './OpenLotModal'
import { useLots } from './pressApi'

const BASE = '/production/lots'

export default function LotsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { can, currentPlant } = useAuth()
  const filters = useListFilters<LotStatus>()
  const [starting, setStarting] = useState(false)
  const { data, isFetching } = useLots(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)
  // Lots running now, so the dialog can say which one a design change closes.
  const running = useMemo(() => new Map((data?.content ?? []).filter((l) => l.status === 'OPEN').map((l) => [l.printerId, l])), [data])

  // Search palette: ?open=12 -> the lot page; ?new=1 -> "Start a design".
  useEffect(() => {
    const open = params.get('open')
    if (open) navigate(`${BASE}/${open}`, { replace: true })
    else if (params.get('new') === '1') {
      setStarting(true)
      setParams({}, { replace: true })
    }
  }, [params, navigate, setParams])

  if (!currentPlant) return <NoPlant />

  const startButton = can('GLAZE_ENTRY') && (
    <Button type="primary" icon={<SwapOutlined />} onClick={() => setStarting(true)}>{t('press.startDesign')}</Button>
  )

  const columns: TableColumnsType<LotSummary> = [
    { title: t('press.lotNo'), dataIndex: 'lotNo', width: 200, render: (no: string) => <span className="code-badge">{no}</span> },
    {
      title: t('press.design'),
      dataIndex: 'designName',
      render: (name: string, l) => (
        <>
          <div className="cell-title">{name}</div>
          <div className="cell-sub">{l.designCode} · {l.sizeCode} {l.finishName}</div>
        </>
      ),
    },
    { title: t('line.printer'), dataIndex: 'printerCode', width: 120, responsive: ['md'] },
    {
      title: t('press.started'),
      dataIndex: 'openedDate',
      width: 130,
      responsive: ['sm'],
      render: (d: string, l) => (
        <>
          <div>{shortDate(d)}</div>
          <div className="cell-sub">{t('prod.shift')} {l.openedShiftCode}</div>
        </>
      ),
    },
    {
      title: t('press.glazed'),
      dataIndex: 'glazed',
      width: 150,
      align: 'right',
      render: (glazed: number, l) => (
        <>
          <div className="cell-title">{glazed.toLocaleString('en-IN')}</div>
          {l.glazedSqm != null && <div className="cell-sub">{qty(l.glazedSqm, 0)} m²</div>}
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: LotStatus) => <LotStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('press.lotsTitle')} subtitle={t('press.lotsSubtitle')} icon={<TagsOutlined />} extra={startButton} />
      <ListToolbar filters={filters} placeholder={t('press.searchLots')} searchWidth={260}>
        <StatusSelect filters={filters} width={150} options={LOT_STATUSES.map((s) => ({ value: s, label: t(`press.lotStatus.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('press.emptyLots')}
        newButton={startButton} onOpen={(l) => navigate(`${BASE}/${l.id}`)} />
      <OpenLotModal open={starting} plantId={currentPlant.id} running={running} onClose={() => setStarting(false)}
        onOpened={(id) => navigate(`${BASE}/${id}`)} />
    </>
  )
}

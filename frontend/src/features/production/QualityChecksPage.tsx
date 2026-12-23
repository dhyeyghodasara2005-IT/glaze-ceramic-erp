import { useCallback, useState } from 'react'
import { Button, type TableColumnsType } from 'antd'
import { AuditOutlined, PlusOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { useOpenFromUrl } from '../../components/useOpenFromUrl'
import { DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, LotCheck } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { qty, shortDate } from '../store/format'
import { fetchLotCheck, useFinishingOverview, useLotChecks } from './finishApi'
import QualityCheckDrawer from './QualityCheckDrawer'
import QualityCheckModal from './QualityCheckModal'
import VerdictTag from './VerdictTag'

/** Every quality check of the current plant. A row opens the check in a drawer. */
export default function QualityChecksPage() {
  const { t } = useTranslation()
  const { can, currentPlant } = useAuth()
  const filters = useListFilters<'POSTED' | 'CANCELLED'>()
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState<LotCheck>()
  const { data, isFetching } = useLotChecks(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)
  // only for the top grade's name (Premium) in the drawer
  const finishing = useFinishingOverview(currentPlant?.id)

  const canCheck = can('QUALITY_CHECK')
  // ?open=12 from the search palette opens that check; ?new=1 opens the form
  const onOpen = useCallback((c?: LotCheck) => (c ? setOpen(c) : setCreating(true)), [])
  useOpenFromUrl<LotCheck>({ fetchOne: fetchLotCheck, onOpen })

  if (!currentPlant) return <NoPlant />

  const newButton = canCheck && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>{t('finishing.newCheck')}</Button>
  )
  const mm = (v?: number) => (v != null ? `${v > 0 ? '+' : ''}${qty(v, 2)}` : '–')

  const columns: TableColumnsType<LotCheck> = [
    { title: t('finishing.checkNo'), dataIndex: 'checkNo', width: 200, render: (no: string) => <span className="code-badge">{no}</span> },
    {
      title: t('prod.prodDate'),
      dataIndex: 'checkDate',
      width: 130,
      render: (d: string, c) => (
        <>
          <div>{shortDate(d)}</div>
          <div className="cell-sub">{t('prod.shift')} {c.shiftCode}</div>
        </>
      ),
    },
    {
      title: t('press.lot'),
      key: 'lot',
      render: (_, c) => (
        <>
          <div className="cell-title">{c.designName}</div>
          <div className="cell-sub">{c.lotNo} · {c.printerCode}</div>
        </>
      ),
    },
    {
      title: t('finishing.bend'),
      key: 'bend',
      width: 170,
      responsive: ['md'],
      render: (_, c) => <span className="cell-sub">{mm(c.centreBendMm)} / {mm(c.edgeBendMm)} / {mm(c.warpageMm)} mm</span>,
    },
    { title: t('finishing.verdictLabel'), dataIndex: 'verdict', width: 130, render: (v) => <VerdictTag verdict={v} /> },
    { title: t('common.status'), dataIndex: 'status', width: 120, responsive: ['sm'], render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('finishing.checksTitle')} subtitle={t('finishing.checksSubtitle')} icon={<AuditOutlined />} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('finishing.searchChecks')}>
        <StatusSegments filters={filters} options={(['POSTED', 'CANCELLED'] as const).map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('finishing.checksEmpty')}
        newButton={newButton} onOpen={(c) => setOpen(c)} />
      <QualityCheckModal open={creating} plantId={currentPlant.id} onClose={() => setCreating(false)} onSaved={setOpen} />
      <QualityCheckDrawer check={open} topGradeName={finishing.data?.topGradeName} onClose={() => setOpen(undefined)} />
    </>
  )
}

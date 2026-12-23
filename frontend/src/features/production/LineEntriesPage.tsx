import { Button, type TableColumnsType } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import SubLine from '../../components/SubLine'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, LineEntrySummary, LineStage } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { DOC_STATUSES } from '../store/docTypes'
import { qty, shortDate } from '../store/format'
import { LINE_PATHS, LINE_PERMISSION, useLineEntries } from './lineApi'
import LineStageIcon from './LineStageIcon'

/** Glaze, kiln or polishing entries of the current plant. App.tsx mounts it once per stage. */
export default function LineEntriesPage({ stage }: { stage: LineStage }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const base = LINE_PATHS[stage]
  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = useLineEntries(currentPlant ? {
    plantId: currentPlant.id,
    stage,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(base)

  if (!currentPlant) return <NoPlant />

  const newButton = can(LINE_PERMISSION[stage]) && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${base}/new`)}>{t(`line.newEntry.${stage}`)}</Button>
  )

  const columns: TableColumnsType<LineEntrySummary> = [
    {
      title: t('press.entryNo'),
      dataIndex: 'entryNo',
      width: 200,
      render: (no?: string) => <DocumentNo no={no} />,
    },
    {
      title: t('prod.prodDate'),
      dataIndex: 'prodDate',
      width: 130,
      render: (d: string, e) => (
        <>
          <div>{shortDate(d)}</div>
          <div className="cell-sub">{t('prod.shift')} {e.shiftCode}</div>
        </>
      ),
    },
    {
      title: t('press.lot'),
      key: 'lot',
      render: (_, e) => (
        <>
          <div className="cell-title">{e.designName}</div>
          <div className="cell-sub">{e.lotNo} · {e.machineCode}</div>
        </>
      ),
    },
    {
      title: t('line.tilesOut'),
      dataIndex: 'tilesOut',
      width: 160,
      align: 'right',
      render: (out: number, e) => (
        <>
          <div className="cell-title">{out.toLocaleString('en-IN')}</div>
          <SubLine parts={[
            `${e.tilesIn.toLocaleString('en-IN')} ${t('line.tilesIn').toLowerCase()}`,
            `−${e.rejects.toLocaleString('en-IN')}`,
            e.gasScm != null && `${qty(e.gasScm, 0)} SCM`,
            e.powerKwh != null && `${qty(e.powerKwh, 0)} kWh`,
          ]} />
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t(`line.listTitle.${stage}`)} subtitle={t(`line.listSubtitle.${stage}`)}
        icon={<LineStageIcon stage={stage} />} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('line.searchEntries')}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t(`line.empty.${stage}`)}
        newButton={newButton} onOpen={(e) => navigate(`${base}/${e.id}`)} />
    </>
  )
}

import { Button, type TableColumnsType } from 'antd'
import { BuildOutlined, PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import SubLine from '../../components/SubLine'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, PressEntrySummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { DOC_STATUSES } from '../store/docTypes'
import { qty, shortDate } from '../store/format'
import { usePressEntries } from './pressApi'

const BASE = '/production/press-entries'
export default function PressEntriesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = usePressEntries(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(BASE)

  if (!currentPlant) return <NoPlant />

  const newButton = can('PRESS_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${BASE}/new`)}>{t('press.newEntry')}</Button>
  )

  const columns: TableColumnsType<PressEntrySummary> = [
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
      title: t('press.press'),
      key: 'press',
      render: (_, e) => (
        <>
          <div className="cell-title">{e.pressCode}</div>
          <div className="cell-sub">{t('press.silo')} {e.siloCode}</div>
        </>
      ),
    },
    {
      title: t('press.good'),
      dataIndex: 'goodCount',
      width: 150,
      align: 'right',
      render: (good: number, e) => (
        <>
          <div className="cell-title">{good.toLocaleString('en-IN')}</div>
          <SubLine parts={[`${e.pressedCount.toLocaleString('en-IN')} ${t('press.pressed').toLowerCase()}`, `${qty(e.powderTon, 1)} T`]} />
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('press.entriesTitle')} subtitle={t('press.entriesSubtitle')} icon={<BuildOutlined />} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('press.searchEntries')}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('press.emptyEntries')}
        newButton={newButton} onOpen={(e) => navigate(`${BASE}/${e.id}`)} />
    </>
  )
}

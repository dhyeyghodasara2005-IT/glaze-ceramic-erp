import { Button, type TableColumnsType } from 'antd'
import { GoldOutlined, PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import SubLine from '../../components/SubLine'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, PackEntrySummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { DOC_STATUSES } from '../store/docTypes'
import { qty, shortDate } from '../store/format'
import { PACK_PATH, usePackEntries } from './finishApi'

/** Sorting & packing entries of the current plant. */
export default function PackEntriesPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = usePackEntries(currentPlant ? {
    plantId: currentPlant.id,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(PACK_PATH)

  if (!currentPlant) return <NoPlant />

  const newButton = can('PACKING_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${PACK_PATH}/new`)}>{t('finishing.newPack')}</Button>
  )

  const columns: TableColumnsType<PackEntrySummary> = [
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
      title: t('finishing.boxes'),
      dataIndex: 'boxes',
      width: 170,
      align: 'right',
      render: (boxes: number, e) => (
        <>
          <div className="cell-title">{boxes.toLocaleString('en-IN')}</div>
          <SubLine parts={[
            e.packedSqm != null && `${qty(e.packedSqm, 0)} m²`,
            `−${e.broken.toLocaleString('en-IN')} ${t('finishing.broken').toLowerCase()}`,
          ]} />
        </>
      ),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t('finishing.packTitle')} subtitle={t('finishing.packSubtitle')} icon={<GoldOutlined />} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('finishing.searchPack')}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t('finishing.packEmpty')}
        newButton={newButton} onOpen={(e) => navigate(`${PACK_PATH}/${e.id}`)} />
    </>
  )
}

import { Button, type TableColumnsType } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, FgDocType, FgDocumentSummary } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { DOC_STATUSES } from '../store/docTypes'
import { shortDate } from '../store/format'
import { useFgDocuments } from './fgApi'
import { FG_DOC_TYPES } from './fgDocTypes'

/** Opening stock, breakage or regrading documents of the current plant. App.tsx mounts it once per type. */
export default function FgDocumentsPage({ type }: { type: FgDocType }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const base = FG_DOC_TYPES[type].path
  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = useFgDocuments(currentPlant ? {
    plantId: currentPlant.id,
    type,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(base)

  if (!currentPlant) return <NoPlant />

  const newButton = can('FG_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${base}/new`)}>{t(`fg.doc.new.${type}`)}</Button>
  )

  const columns: TableColumnsType<FgDocumentSummary> = [
    {
      title: t('store.docNo'),
      dataIndex: 'docNo',
      width: 200,
      render: (no?: string) => <DocumentNo no={no} />,
    },
    { title: t('fg.doc.date'), dataIndex: 'docDate', width: 130, render: (d: string) => shortDate(d) },
    {
      title: t('store.remarks'),
      dataIndex: 'remarks',
      render: (r: string | undefined, d) => (
        <>
          <div className="cell-title">{r ?? '–'}</div>
          <div className="cell-sub">{t('fg.doc.rowsN', { count: d.lines })} · {d.createdBy}</div>
        </>
      ),
    },
    { title: t('finishing.boxes'), dataIndex: 'boxes', width: 110, align: 'right', render: (b: number) => <b>{b.toLocaleString('en-IN')}</b> },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t(`fg.doc.title.${type}`)} subtitle={t(`fg.doc.subtitle.${type}`)} icon={FG_DOC_TYPES[type].icon} extra={newButton} />
      <ListToolbar filters={filters} placeholder={t('fg.doc.search')}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>
      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t(`fg.doc.empty.${type}`)}
        newButton={newButton} onOpen={(d) => navigate(`${base}/${d.id}`)} />
    </>
  )
}

import { Button, type TableColumnsType } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '../../components/PageHeader'
import { DocumentNo, DocumentTable, ListToolbar, StatusSegments } from '../../components/DocumentList'
import { useListFilters } from '../../components/useListFilters'
import { useOpenEditorFromUrl } from '../../components/useOpenEditorFromUrl'
import { useAuth } from '../../auth/AuthContext'
import type { DocStatus, StoreDocType, StoreDocumentSummary } from '../../api/types'
import { useStoreDocuments } from './api'
import { DOC_STATUSES, DOC_TYPES } from './docTypes'
import DocStatusTag from './DocStatusTag'
import { money, shortDate } from './format'
import NoPlant from './NoPlant'

/**
 * List of GRNs, issues or adjustments of the current plant. App.tsx mounts it once per type.
 * Clicking a row opens the document on its own page: /store/grn/12.
 */
export default function StoreDocumentsPage({ type }: { type: StoreDocType }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can, currentPlant } = useAuth()
  const base = DOC_TYPES[type].path

  const filters = useListFilters<DocStatus>()
  const { data, isFetching } = useStoreDocuments(currentPlant ? {
    plantId: currentPlant.id,
    type,
    ...filters.query,
  } : null)

  useOpenEditorFromUrl(base)

  if (!currentPlant) return <NoPlant />

  const newButton = can('STORE_ENTRY') && (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`${base}/new`)}>
      {t(`store.newDoc.${type}`)}
    </Button>
  )

  const columns: TableColumnsType<StoreDocumentSummary> = [
    {
      title: t('store.docNo'),
      dataIndex: 'docNo',
      width: 210,
      render: (no: string | undefined, d) => (
        <>
          <DocumentNo no={no} />
          {d.origin && <div className="cell-sub">{t('store.fromProduction')}</div>}
        </>
      ),
    },
    { title: t('store.date'), dataIndex: 'docDate', width: 120, render: shortDate },
    // The middle column depends on the type: who sent it / where it went / why.
    type === 'GRN'
      ? {
          title: t('store.supplier'),
          key: 'party',
          render: (_, d) => (
            <>
              <div className="cell-title">{d.supplierName}</div>
              {d.supplierInvoiceNo && <div className="cell-sub">{t('store.supplierInvoiceNo')}: {d.supplierInvoiceNo}</div>}
            </>
          ),
        }
      : type === 'ISSUE'
        ? {
            title: t('store.issuedTo'),
            key: 'party',
            render: (_, d) => (
              <>
                <div className="cell-title">{d.machineName ?? d.issuedTo ?? '–'}</div>
                {d.machineName && d.issuedTo && <div className="cell-sub">{d.issuedTo}</div>}
              </>
            ),
          }
        : {
            title: t('store.reason'),
            key: 'party',
            render: (_, d) => <span className="cell-title">{d.reason ? t(`store.reasons.${d.reason}`) : '–'}</span>,
          },
    {
      title: t('store.value'),
      dataIndex: 'totalValue',
      width: 150,
      align: 'right',
      responsive: ['sm'],
      // An issue's value is only known once it is posted (average rate at that moment).
      render: (v: number, d) => (type === 'ISSUE' && d.status === 'DRAFT' ? <span className="cell-sub">–</span> : money(v)),
    },
    { title: t('common.status'), dataIndex: 'status', width: 120, render: (s: DocStatus) => <DocStatusTag status={s} /> },
  ]

  return (
    <>
      <PageHeader title={t(`store.docTitle.${type}`)} subtitle={t(`store.docSubtitle.${type}`)} icon={DOC_TYPES[type].icon} extra={newButton} />

      <ListToolbar filters={filters} placeholder={t('store.searchDocs')} searchWidth={300}>
        <StatusSegments filters={filters} options={DOC_STATUSES.map((s) => ({ value: s, label: t(`store.status.${s}`) }))} />
      </ListToolbar>

      <DocumentTable filters={filters} data={data} loading={isFetching} columns={columns} empty={t(`store.emptyDocs.${type}`)}
        newButton={newButton} onOpen={(d) => navigate(`${base}/${d.id}`)} />
    </>
  )
}

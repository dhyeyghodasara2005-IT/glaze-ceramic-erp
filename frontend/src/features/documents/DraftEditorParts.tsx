import type { ReactNode } from 'react'
import { Alert, Button, Modal, Popconfirm, Space, Spin } from 'antd'
import { ArrowLeftOutlined, CheckCircleOutlined, DeleteOutlined, SaveOutlined, StopOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import EmptyState from '../../components/EmptyState'
import ReasonModal from '../production/ReasonModal'
import { dateTime } from '../store/format'
import type { DraftEditor } from './useDraftEditor'

/** Shown instead of a document's page while it loads, or when there is no such document. */
export function DocumentPlaceholder({ loading, base }: { loading: boolean; base: string }) {
  const { t } = useTranslation()
  if (loading) return <div className="center-block"><Spin size="large" /></div>
  return <div className="panel"><EmptyState title={t('store.notFound')} action={<Link to={base}>{t('common.back')}</Link>} /></div>
}

/** "Delete draft", which asks first. */
export function DeleteDraftButton({ loading, onDelete }: { loading: boolean; onDelete: () => void }) {
  const { t } = useTranslation()
  return (
    <Popconfirm title={t('store.deleteTitle')} okText={t('common.delete')} cancelText={t('common.cancel')}
      okButtonProps={{ danger: true }} onConfirm={onDelete}>
      <Button danger icon={<DeleteOutlined />} loading={loading}>{t('store.deleteDraft')}</Button>
    </Popconfirm>
  )
}

/**
 * The buttons on top of a document's page: Back; for a draft Delete, Save draft and Post; for a posted document
 * Cancel. `children` are the extra buttons only this kind of document has.
 */
export function DraftEditorButtons({ editor, editable, postText, postIcon, cancelText, canCancel, children }: {
  editor: DraftEditor
  editable: boolean
  /** default: "Post" */
  postText?: string
  postIcon?: ReactNode
  cancelText: string
  canCancel: boolean
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Space wrap>
      <Button icon={<ArrowLeftOutlined />} onClick={editor.goBack}>{t('common.back')}</Button>
      {editable && !editor.isNew && <DeleteDraftButton loading={editor.removing} onDelete={editor.onDelete} />}
      {editable && (
        <Button icon={<SaveOutlined />} loading={editor.saving && !editor.confirmPost} onClick={editor.onSave}>{t('store.saveDraft')}</Button>
      )}
      {editable && (
        <Button type="primary" icon={postIcon ?? <CheckCircleOutlined />} disabled={editor.saving || editor.posting} onClick={editor.askToPost}>
          {postText ?? t('store.post')}
        </Button>
      )}
      {children}
      {canCancel && <Button danger icon={<StopOutlined />} onClick={() => editor.setCancelling(true)}>{cancelText}</Button>}
    </Space>
  )
}

/** Who posted or cancelled the document, and when. `postedExtra` follows the posted line. */
export function DocumentStatusAlerts({ doc, postedExtra = '' }: {
  doc?: {
    status: string
    postedBy?: string
    postedAt?: string
    cancelledBy?: string
    cancelledAt?: string
    cancelReason?: string
  }
  postedExtra?: string
}) {
  const { t } = useTranslation()
  if (doc?.status === 'POSTED') {
    return (
      <Alert className="doc-alert" type="success" showIcon
        title={t('store.postedInfo', { by: doc.postedBy, at: dateTime(doc.postedAt) }) + postedExtra} />
    )
  }
  if (doc?.status === 'CANCELLED') {
    return (
      <Alert className="doc-alert" type="error" showIcon
        title={t('store.cancelledInfo', { by: doc.cancelledBy, at: dateTime(doc.cancelledAt), reason: doc.cancelReason })} />
    )
  }
  return null
}

/** The two questions a document's page asks: "Post it?" and "Cancel it? Why?". */
export function DraftEditorDialogs({ editor, no, postTitle, postText, postHint, cancelText, cancelHint }: {
  editor: DraftEditor
  /** the document's number, for "Cancel GRN/26-27/00012?" */
  no?: string
  postTitle: string
  /** default: "Post" */
  postText?: string
  postHint: ReactNode
  cancelText: string
  cancelHint: string
}) {
  const { t } = useTranslation()
  return (
    <>
      <Modal open={editor.confirmPost} title={postTitle} okText={postText ?? t('store.post')} cancelText={t('common.cancel')}
        confirmLoading={editor.saving || editor.posting} onOk={editor.onPost} onCancel={() => editor.setConfirmPost(false)}>
        {postHint}
      </Modal>
      <ReasonModal open={editor.cancelling} title={t('store.cancelTitle', { no })} hint={cancelHint} okText={cancelText}
        loading={editor.cancelPending} onOk={editor.onCancel} onClose={() => editor.setCancelling(false)} />
    </>
  )
}

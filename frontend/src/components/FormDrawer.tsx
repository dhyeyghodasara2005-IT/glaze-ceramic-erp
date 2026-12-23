import type { ReactNode } from 'react'
import { Button, Drawer, Form, Space, Switch, type FormInstance } from 'antd'
import { useTranslation } from 'react-i18next'
import { useDrawerSize } from './useDrawerSize'

/** The drawer around every "New / Edit" form: Cancel and Save on top, the page's own <Form> inside. */
export default function FormDrawer({ title, open, width, form, saving, onClose, children }: {
  title: ReactNode
  open: boolean
  /** on tablets and PCs; phones always get the full screen */
  width?: number
  /** Save submits this form */
  form: Pick<FormInstance, 'submit'>
  saving: boolean
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const size = useDrawerSize(width)
  return (
    <Drawer title={title} open={open} onClose={onClose} size={size} destroyOnHidden
      extra={(
        <Space>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="primary" loading={saving} onClick={() => form.submit()}>{t('common.save')}</Button>
        </Space>
      )}>
      {children}
    </Drawer>
  )
}

/** The Active / Inactive switch at the end of a master's form. */
export function ActiveField() {
  const { t } = useTranslation()
  return (
    <Form.Item name="active" label={t('common.status')} valuePropName="checked">
      <Switch checkedChildren={t('common.active')} unCheckedChildren={t('common.inactive')} />
    </Form.Item>
  )
}

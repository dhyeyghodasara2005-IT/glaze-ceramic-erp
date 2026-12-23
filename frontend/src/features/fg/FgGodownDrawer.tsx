import { useEffect } from 'react'
import { App, Form, Input } from 'antd'
import { useTranslation } from 'react-i18next'
import { useErrorToast } from '../../components/useErrorToast'
import FormDrawer, { ActiveField } from '../../components/FormDrawer'
import type { FgGodown, FgGodownRequest } from '../../api/types'
import { toUpper } from '../../api/validation'
import { useSaveFgGodown } from './fgApi'

type Values = Omit<FgGodownRequest, 'plantId'>

/** New / edit finished-goods godown: just a code and a name. Its pillars are added on the map. */
export default function FgGodownDrawer({ open, plantId, godown, onClose, onSaved }: {
  open: boolean
  plantId: number
  godown?: FgGodown
  onClose: () => void
  onSaved?: (g: FgGodown) => void
}) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const { showFormError } = useErrorToast()
  const [form] = Form.useForm<Values>()
  const save = useSaveFgGodown()

  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue(godown ?? { active: true })
  }, [open, godown, form])

  const onFinish = async (v: Values) => {
    try {
      const saved = await save.mutateAsync({ id: godown?.id, body: { ...v, plantId, name: v.name.trim() } })
      message.success(t('common.saved'))
      onSaved?.(saved)
      onClose()
    } catch (err) {
      showFormError(form, err)
    }
  }

  const required = { required: true, message: t('common.required') }
  return (
    <FormDrawer title={godown ? t('fg.editGodown') : t('fg.newGodown')} open={open} width={440} form={form} saving={save.isPending}
      onClose={onClose}>
      <Form<Values> form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item name="code" label={t('common.code')} normalize={toUpper}
          rules={[required, { pattern: /^[A-Z0-9-]+$/, message: t('fg.codeRule') }]}>
          <Input maxLength={20} placeholder="FG-1" />
        </Form.Item>
        <Form.Item name="name" label={t('common.name')} rules={[required]}>
          <Input maxLength={80} placeholder={t('fg.godownNameHint')} />
        </Form.Item>
        {godown && (
          <ActiveField />
        )}
      </Form>
    </FormDrawer>
  )
}

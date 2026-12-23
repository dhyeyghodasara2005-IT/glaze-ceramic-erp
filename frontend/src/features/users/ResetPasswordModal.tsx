import { App, Form, Input, Modal } from 'antd'
import { useTranslation } from 'react-i18next'
import { useErrorToast } from '../../components/useErrorToast'
import type { User } from '../../api/types'
import { PASSWORD_MAX, PASSWORD_MIN } from '../../api/validation'
import { useResetPassword } from './api'

export default function ResetPasswordModal({ user, onClose }: { user?: User; onClose: () => void }) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const { showFormError } = useErrorToast()
  const [form] = Form.useForm<{ newPassword: string }>()
  const reset = useResetPassword()

  const onFinish = async ({ newPassword }: { newPassword: string }) => {
    if (!user) return
    try {
      await reset.mutateAsync({ id: user.id, newPassword })
      message.success(t('user.resetDone'))
      onClose()
    } catch (err) {
      showFormError(form, err)
    }
  }

  return (
    <Modal
      title={`${t('user.resetPassword')}: ${user?.fullName ?? ''}`}
      open={user !== undefined}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={reset.isPending}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={onFinish} preserve={false}>
        <Form.Item
          name="newPassword"
          label={t('user.password')}
          extra={t('user.passwordHint')}
          rules={[
            { required: true, message: t('common.required') },
            { min: PASSWORD_MIN, max: PASSWORD_MAX, message: t('auth.passwordLength') },
          ]}
        >
          <Input.Password autoComplete="new-password" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  )
}

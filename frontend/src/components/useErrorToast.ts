import { App, type FormInstance } from 'antd'
import { useTranslation } from 'react-i18next'
import { applyFieldErrors, errorMessage } from '../api/errors'

/** What every failed request does: show the server's own message, or a general one when it sent none. */
export function useErrorToast() {
  const { message } = App.useApp()
  const { t } = useTranslation()

  const showError = (err: unknown) => {
    message.error(errorMessage(err, t('common.somethingWrong')))
  }
  /** For forms: mistakes the server found go under their fields, anything else in a toast. */
  const showFormError = (form: FormInstance, err: unknown) => {
    if (!applyFieldErrors(form, err)) showError(err)
  }
  return { showError, showFormError }
}

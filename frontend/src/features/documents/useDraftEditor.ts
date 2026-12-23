import { useState } from 'react'
import { App, type FormInstance } from 'antd'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useErrorToast } from '../../components/useErrorToast'

/** The part of a react-query mutation the editor uses. */
interface Action<In, Out> {
  mutateAsync: (input: In) => Promise<Out>
  isPending: boolean
}

/**
 * The life of a document's editor page: save the draft, post it (always saving the latest edits first), delete the
 * draft, cancel a posted one. The page keeps its own fields; this keeps the steps, the messages and the dialogs.
 */
export function useDraftEditor<D extends { id: number }, V extends object, B>({
  id, base, form, numberOf, current, toBody, save, post, postedText, closeOnSaveError, remove, cancel,
}: {
  /** undefined while the document is new */
  id?: number
  /** the list's path; a document's page is `${base}/${id}` */
  base: string
  form: FormInstance<V>
  numberOf: (doc: D) => string | undefined
  /** the document as loaded, for the messages */
  current?: D
  /** The request for the form's values. undefined = the page found a mistake (and showed it): nothing is saved. */
  toBody: (values: V) => B | undefined
  save: Action<{ id?: number; body: B }, D>
  /** what turns the draft into a document that counts: post an entry, charge a ball mill */
  post: Action<number, D>
  /** translation key of the message after posting */
  postedText?: string
  /** close the "Post?" dialog when saving fails, so a message under a field it covers can be seen */
  closeOnSaveError?: boolean
  remove: Action<number, unknown>
  cancel: Action<{ id: number; reason: string }, unknown>
}) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const { showError, showFormError } = useErrorToast()
  const navigate = useNavigate()
  const location = useLocation()
  const isNew = id === undefined
  const [confirmPost, setConfirmPost] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  /** Validates and saves as a draft. Returns the saved document, or undefined if something was wrong. */
  async function saveDraft(): Promise<D | undefined> {
    let values: V
    try {
      values = await form.validateFields()
    } catch {
      return undefined // the messages are under the fields
    }
    const body = toBody(values)
    if (body === undefined) return undefined
    try {
      return await save.mutateAsync({ id, body })
    } catch (err) {
      showFormError(form, err)
      return undefined
    }
  }

  /** A new document has an address of its own once it is saved. */
  const showSaved = (saved: D) => {
    if (isNew) navigate(`${base}/${saved.id}`, { replace: true })
  }

  return {
    isNew,
    confirmPost,
    setConfirmPost,
    cancelling,
    setCancelling,
    saving: save.isPending,
    posting: post.isPending,
    removing: remove.isPending,
    cancelPending: cancel.isPending,

    /** Back to where the user came from (a home screen or the list); to the list if the page was opened directly. */
    goBack: () => (location.key !== 'default' ? navigate(-1) : navigate(base)),

    onSave: async () => {
      const saved = await saveDraft()
      if (!saved) return
      message.success(t('common.saved'))
      showSaved(saved)
    },

    /** Doesn't ask "Post?" for a form that still has mistakes. */
    askToPost: async () => {
      try {
        await form.validateFields()
        setConfirmPost(true)
      } catch {
        /* shown under the fields */
      }
    },

    onPost: async () => {
      const saved = await saveDraft()
      if (!saved) {
        if (closeOnSaveError) setConfirmPost(false)
        return
      }
      try {
        const done = await post.mutateAsync(saved.id)
        message.success(t(postedText ?? 'store.postedOk', { no: numberOf(done) }))
      } catch (err) {
        showError(err)
      }
      setConfirmPost(false)
      showSaved(saved) // the draft exists now either way
    },

    onDelete: async () => {
      try {
        await remove.mutateAsync(id!)
        message.success(t('store.deleted'))
        navigate(base)
      } catch (err) {
        showError(err)
      }
    },

    onCancel: async (reason: string) => {
      try {
        await cancel.mutateAsync({ id: id!, reason })
        message.success(t('store.cancelOk', { no: current && numberOf(current) }))
        setCancelling(false)
      } catch (err) {
        showError(err)
      }
    },
  }
}

/** What the editor's buttons and dialogs need from it, whatever kind of document it edits. */
export type DraftEditor = Pick<ReturnType<typeof useDraftEditor>, 'isNew' | 'confirmPost' | 'setConfirmPost' | 'cancelling'
  | 'setCancelling' | 'saving' | 'posting' | 'removing' | 'cancelPending' | 'goBack' | 'onSave' | 'askToPost' | 'onPost'
  | 'onDelete' | 'onCancel'>

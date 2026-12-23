import { useEffect } from 'react'
import type { FormInstance } from 'antd'
import dayjs from 'dayjs'
import { useCurrentShift } from './api'

/**
 * A new entry starts in the shift running now, until the supervisor picks another. (The night shift after midnight
 * still belongs to yesterday's date.)
 */
export function useStartInCurrentShift(form: FormInstance, isNew: boolean) {
  const current = useCurrentShift()
  useEffect(() => {
    if (!isNew || !current.data) return
    if (!form.isFieldTouched('prodDate')) form.setFieldValue('prodDate', dayjs(current.data.prodDate))
    if (!form.isFieldTouched('shiftId') && current.data.shiftId) form.setFieldValue('shiftId', current.data.shiftId)
  }, [isNew, current.data, form])
}

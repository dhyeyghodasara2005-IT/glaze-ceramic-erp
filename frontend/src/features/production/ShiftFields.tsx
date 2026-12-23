import { Col, DatePicker, Form, Select } from 'antd'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { useProdShifts } from './api'

/** The production date and the shift, as every shift entry asks for them. */
export default function ShiftFields({ keep }: {
  /** the saved entry's own shift: it stays in the list even if it was retired since */
  keep?: { shiftId: number; shiftCode: string; shiftName: string }
}) {
  const { t } = useTranslation()
  const shifts = useProdShifts()
  const required = { required: true, message: t('common.required') }
  const options = (shifts.data ?? []).map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }))
  if (keep && !options.some((o) => o.value === keep.shiftId)) options.push({ value: keep.shiftId, label: `${keep.shiftCode} · ${keep.shiftName}` })
  return (
    <>
      <Col xs={12} md={6}>
        <Form.Item name="prodDate" label={t('prod.prodDate')} rules={[required]}>
          <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
        </Form.Item>
      </Col>
      <Col xs={12} md={6}>
        <Form.Item name="shiftId" label={t('prod.shift')} rules={[required]}>
          <Select options={options} loading={shifts.isLoading} />
        </Form.Item>
      </Col>
    </>
  )
}

import { useEffect } from 'react'
import { App, Col, DatePicker, Form, Input, Row, Segmented, Select } from 'antd'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import { useErrorToast } from '../../components/useErrorToast'
import FormDrawer from '../../components/FormDrawer'
import NumberInput from '../../components/NumberInput'
import { KIND_UNITS, METER_KINDS, type CostRate, type MeterKind, type MeterUnit } from '../../api/types'
import { useUnit } from '../energy/energyParts'
import { useSaveCostRate } from './costingApi'

interface Values {
  kind: MeterKind
  unit: MeterUnit
  validFrom: Dayjs
  rate: number
  note?: string
}

/** What can be priced: running hours are not, the DG set's cost is its diesel. */
export const PRICED_KINDS = METER_KINDS.filter((k) => k !== 'RUN_HOURS')

/** A rate from a date. A price change is a new rate from that date, so the months before keep their cost. */
export default function CostRateDrawer({ open, plantId, rate, onClose }: {
  open: boolean
  plantId: number
  rate?: CostRate
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const { showFormError } = useErrorToast()
  const unitName = useUnit()
  const [form] = Form.useForm<Values>()
  const save = useSaveCostRate()
  const kind = Form.useWatch('kind', form) as MeterKind | undefined
  const unit = Form.useWatch('unit', form) as MeterUnit | undefined

  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue(rate
      ? { kind: rate.kind, unit: rate.unit, validFrom: dayjs(rate.validFrom), rate: rate.rate, note: rate.note }
      : { kind: 'GAS', unit: KIND_UNITS.GAS[0], validFrom: dayjs().startOf('month') })
  }, [open, rate, form])

  const onFinish = async (v: Values) => {
    try {
      await save.mutateAsync({
        id: rate?.id,
        body: { plantId, kind: v.kind, unit: v.unit, validFrom: v.validFrom.format('YYYY-MM-DD'), rate: v.rate, note: v.note?.trim() || undefined },
      })
      message.success(t('common.saved'))
      onClose()
    } catch (err) {
      showFormError(form, err)
    }
  }

  const required = { required: true, message: t('common.required') }
  return (
    <FormDrawer title={rate ? t('costing.editRate') : t('costing.newRate')} open={open} width={480} form={form} saving={save.isPending}
      onClose={onClose}>
      <Form<Values> form={form} layout="vertical" onFinish={onFinish}>
        <Row gutter={16}>
          <Col xs={24} sm={14}>
            <Form.Item name="kind" label={t('costing.fuel')} rules={[required]}>
              <Select options={PRICED_KINDS.map((k) => ({ value: k, label: t(`energy.kinds.${k}`) }))}
                onChange={(k: MeterKind) => form.setFieldsValue({ unit: KIND_UNITS[k][0] })} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item name="unit" label={t('costing.perUnit')} rules={[required]}>
              <Segmented<MeterUnit> block options={(kind ? KIND_UNITS[kind] : []).map((u) => ({ value: u, label: unitName(u) }))} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="rate" label={t('costing.rate')} rules={[required]}
              extra={kind === 'COAL' ? t('costing.coalHint') : undefined}>
              <NumberInput precision={4} prefix="₹" suffix={unit ? `/ ${unitName(unit)}` : undefined} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="validFrom" label={t('costing.validFrom')} rules={[required]} extra={t('costing.validFromHint')}>
              <DatePicker format="DD MMM YYYY" allowClear={false} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="note" label={t('costing.note')}>
              <Input maxLength={255} placeholder={t('costing.ratePlaceholder')} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </FormDrawer>
  )
}

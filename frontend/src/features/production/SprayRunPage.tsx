import { useEffect, useMemo } from 'react'
import { Alert, Col, DatePicker, Form, Input, Row, Select, Space } from 'antd'
import { CloudOutlined } from '@ant-design/icons'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import PageHeader from '../../components/PageHeader'
import { FadeIn } from '../../components/motion'
import NumberInput from '../../components/NumberInput'
import { useAuth } from '../../auth/AuthContext'
import type { SprayRun, SprayRunRequest } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { qty, shortDate } from '../store/format'
import { DocumentPlaceholder, DocumentStatusAlerts, DraftEditorButtons, DraftEditorDialogs } from '../documents/DraftEditorParts'
import { useDraftEditor } from '../documents/useDraftEditor'
import { useAvailableBatches, useCancelRun, useDeleteRun, usePostRun, useProdMachines, useSaveRun, useSprayRun } from './api'
import BatchPicker, { type BatchUse, type PickableBatch } from './BatchPicker'
import { DATE_TIME, toLocalDateTime } from './time'
import ShiftFields from './ShiftFields'
import { useStartInCurrentShift } from './useStartInCurrentShift'

const BASE = '/production/spray-runs'

type FormValues = Omit<SprayRunRequest, 'plantId' | 'prodDate' | 'runStart' | 'runEnd'> & {
  prodDate: Dayjs
  runStart: Dayjs
  runEnd?: Dayjs
}

const toForm = (r: SprayRun): FormValues => ({
  ...r,
  prodDate: dayjs(r.prodDate),
  runStart: dayjs(r.runStart),
  runEnd: r.runEnd ? dayjs(r.runEnd) : undefined,
  remarks: r.remarks,
  batches: r.batches.map((b) => ({ bodyBatchId: b.bodyBatchId, finished: b.finished })),
})

const toRequest = (v: FormValues, plantId: number): SprayRunRequest => ({
  ...v,
  plantId,
  prodDate: v.prodDate.format('YYYY-MM-DD'),
  runStart: toLocalDateTime(v.runStart),
  runEnd: v.runEnd ? toLocalDateTime(v.runEnd) : undefined,
  remarks: v.remarks?.trim() || undefined,
})

export default function SprayRunPage() {
  const { id } = useParams()
  return <RunEditor key={id} runId={id && id !== 'new' ? Number(id) : undefined} />
}

function RunEditor({ runId }: { runId?: number }) {
  const { t } = useTranslation()
  const { can, currentPlant } = useAuth()
  const isNew = runId === undefined

  const runQuery = useSprayRun(runId)
  const run = runQuery.data
  const plantId = run?.plantId ?? currentPlant?.id
  const canEntry = can('BODY_PREP_ENTRY')
  const editable = canEntry && (isNew || run?.status === 'DRAFT')

  const machines = useProdMachines(plantId)
  const available = useAvailableBatches(editable ? plantId : undefined)

  const [form] = Form.useForm<FormValues>()

  useEffect(() => {
    if (run) form.setFieldsValue(toForm(run))
  }, [run, form])

  useStartInCurrentShift(form, isNew)

  const ofType = (type: string, keep?: { id: number; code: string; name: string }) => {
    const opts = (machines.data ?? []).filter((m) => m.type === type).map((m) => ({ value: m.id, label: `${m.code} · ${m.name}` }))
    if (keep && !opts.some((o) => o.value === keep.id)) opts.push({ value: keep.id, label: `${keep.code} · ${keep.name}` })
    return opts
  }
  const dryerOptions = ofType('SPRAY_DRYER', run && { id: run.sprayDryerId, code: run.sprayDryerCode, name: run.sprayDryerName })
  const siloOptions = ofType('SILO', run && { id: run.siloId, code: run.siloCode, name: run.siloName })

  // What can be picked: slip waiting in tanks, plus whatever this run already uses.
  const pickable = useMemo<PickableBatch[]>(() => {
    const map = new Map<number, PickableBatch>()
    for (const b of run?.batches ?? []) {
      map.set(b.bodyBatchId, { id: b.bodyBatchId, batchNo: b.batchNo, ballMillCode: b.ballMillCode, chargeTon: b.chargeTon,
        slipTankCode: b.slipTankCode, millingEnd: b.millingEnd, slipDensity: b.slipDensity, slipResidue: b.slipResidue })
    }
    for (const b of available.data ?? []) map.set(b.id, b)
    return [...map.values()]
  }, [run, available.data])

  const editor = useDraftEditor({
    id: runId,
    base: BASE,
    form,
    current: run,
    numberOf: (d) => d.runNo,
    toBody: (v) => toRequest(v, plantId!),
    save: useSaveRun(),
    post: usePostRun(),
    remove: useDeleteRun(),
    cancel: useCancelRun(),
  })

  if (isNew && !currentPlant) return <NoPlant />
  if (runQuery.isLoading || (!isNew && !run)) return <DocumentPlaceholder loading={runQuery.isLoading} base={BASE} />

  const required = { required: true, message: t('common.required') }
  const missing = editable && machines.data !== undefined
    ? (['SPRAY_DRYER', 'SILO'] as const).filter((type) => !machines.data!.some((m) => m.type === type))
    : []

  return (
    <>
      <PageHeader
        title={isNew ? t('prod.newRunFull') : (run!.runNo ?? t('prod.draftRun'))}
        subtitle={run && (
          <Space size={10} wrap>
            <DocStatusTag status={run.status} />
            <span>{shortDate(run.prodDate)} · {t('prod.shift')} {run.shiftCode}</span>
            <span>{t('store.createdBy', { by: run.createdBy })}</span>
          </Space>
        )}
        icon={<CloudOutlined />}
        extra={(
          <DraftEditorButtons editor={editor} editable={editable} cancelText={t('prod.cancelRun')}
            canCancel={run?.status === 'POSTED' && can('PRODUCTION_CANCEL')} />
        )}
      />

      <FadeIn delay={0.04}>
        {missing.map((type) => (
          <Alert key={type} className="doc-alert" type="warning" showIcon title={t('prod.noMachines', { type: t(`machineType.${type}`) })} />
        ))}
        <DocumentStatusAlerts doc={run}
          postedExtra={run && ` · ${run.siloCode}: ${t('press.siloHas', { t: qty(run.powderLeft, 1) })}`} />
      </FadeIn>

      <Form<FormValues> form={form} layout="vertical" disabled={!editable} className={editable ? undefined : 'doc-readonly'}
        initialValues={{ runStart: dayjs(), batches: [] }}>
        <FadeIn delay={0.08} className="panel doc-panel">
          <div className="form-section">{t('store.details')}</div>
          <Row gutter={16}>
            <ShiftFields keep={run} />
            <Col xs={12} md={6}>
              <Form.Item name="sprayDryerId" label={t('prod.sprayDryer')} rules={[required]}>
                <Select options={dryerOptions} loading={machines.isLoading} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="siloId" label={t('prod.silo')} rules={[required]}>
                <Select options={siloOptions} loading={machines.isLoading} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="runStart" label={t('prod.runStart')} rules={[required]}>
                <DatePicker showTime={{ format: 'HH:mm' }} format={DATE_TIME} style={{ width: '100%' }} needConfirm={false}
                  disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="runEnd" label={t('prod.runEnd')}>
                <DatePicker showTime={{ format: 'HH:mm' }} format={DATE_TIME} style={{ width: '100%' }} needConfirm={false}
                  disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="powderTon" label={t('prod.powder')} rules={[required]}>
                <NumberInput suffix="T" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="powderMoisture" label={t('prod.moisture')}>
                <NumberInput max={20} step={0.1} suffix="%" />
              </Form.Item>
            </Col>
          </Row>
          <div className="form-section">{t('prod.readings')}</div>
          <Row gutter={16}>
            <Col xs={8} md={6}>
              <Form.Item name="gasScm" label={t('prod.gas')}>
                <NumberInput suffix="SCM" />
              </Form.Item>
            </Col>
            <Col xs={8} md={6}>
              <Form.Item name="inletTemp" label={t('prod.inlet')}>
                <NumberInput max={1200} suffix="°C" />
              </Form.Item>
            </Col>
            <Col xs={8} md={6}>
              <Form.Item name="outletTemp" label={t('prod.outlet')}>
                <NumberInput max={1200} suffix="°C" />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="remarks" label={t('store.remarks')}>
                <Input.TextArea maxLength={500} autoSize={{ minRows: 1, maxRows: 4 }} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>

        <FadeIn delay={0.12} className="panel doc-panel">
          <div className="form-section">{t('prod.bodyBatches')}</div>
          {editable && <p className="panel-hint">{t('prod.pickBatches')}</p>}
          {editable && available.data?.length === 0 && pickable.length === 0 && (
            <Alert type="warning" showIcon title={t('prod.noWaiting')} style={{ marginBottom: 12 }} />
          )}
          <Form.Item name="batches" rules={[{ validator: async (_, v?: BatchUse[]) => {
            if (!v?.length) throw new Error(t('prod.pickOne'))
          } }]}>
            <BatchPicker batches={pickable} disabled={!editable} />
          </Form.Item>
        </FadeIn>
      </Form>

      <DraftEditorDialogs editor={editor} no={run?.runNo} postTitle={t('prod.postTitle')} postHint={t('prod.postHint')}
        cancelText={t('prod.cancelRun')} cancelHint={t('prod.cancelRunHint')} />
    </>
  )
}

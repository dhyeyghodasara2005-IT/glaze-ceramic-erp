import { useEffect, useMemo, useState } from 'react'
import { Alert, App, Button, Col, DatePicker, Form, Input, Row, Select, Space, Tag } from 'antd'
import {
  CheckCircleOutlined, ExperimentOutlined, MinusCircleOutlined, PlusOutlined, SyncOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import PageHeader from '../../components/PageHeader'
import { FadeIn } from '../../components/motion'
import LineCell from '../../components/LineCell'
import { useErrorToast } from '../../components/useErrorToast'
import NumberInput from '../../components/NumberInput'
import { useAuth } from '../../auth/AuthContext'
import type { BodyBatch, BodyBatchRequest, BodyBatchSummary, ChargeWeights } from '../../api/types'
import NoPlant from '../store/NoPlant'
import { dateTime, decimalsOf, qty, shortDate } from '../store/format'
import { DocumentPlaceholder, DraftEditorButtons, DraftEditorDialogs } from '../documents/DraftEditorParts'
import { useDraftEditor } from '../documents/useDraftEditor'
import TrucksUsed from './TrucksUsed'
import {
  useBodyBatch, useBodyOverview, useCancelBatch, useChargeBatch, useChargeWeights, useDeleteBatch, useProdGodowns,
  useProdMachines, useProdMaterials, useProdRecipes, useProdStock, useSaveBatch,
} from './api'
import BatchStatusTag from './BatchStatusTag'
import DischargeModal from './DischargeModal'
import { DATE_TIME, dayClock, duration, toLocalDateTime } from './time'
import ShiftFields from './ShiftFields'
import { useStartInCurrentShift } from './useStartInCurrentShift'

const BASE = '/production/body-batches'

interface LineValues {
  materialId?: number
  locationId?: number
  quantity?: number
}

interface FormValues {
  prodDate: Dayjs
  shiftId?: number
  ballMillId?: number
  recipeId?: number
  chargeTon?: number
  waterLitres?: number
  millingStart: Dayjs
  remarks?: string
  lines: LineValues[]
}

const toForm = (b: BodyBatch): FormValues => ({
  prodDate: dayjs(b.prodDate),
  shiftId: b.shiftId,
  ballMillId: b.ballMillId,
  recipeId: b.recipeId,
  chargeTon: b.chargeTon,
  waterLitres: b.waterLitres,
  millingStart: dayjs(b.millingStart),
  remarks: b.remarks,
  lines: b.lines.map((l) => ({ materialId: l.materialId, locationId: l.locationId, quantity: l.quantity })),
})

const toRequest = (v: FormValues, plantId: number): BodyBatchRequest => ({
  plantId,
  prodDate: v.prodDate.format('YYYY-MM-DD'),
  shiftId: v.shiftId!,
  ballMillId: v.ballMillId!,
  recipeId: v.recipeId,
  chargeTon: v.chargeTon!,
  waterLitres: v.waterLitres,
  millingStart: toLocalDateTime(v.millingStart),
  remarks: v.remarks?.trim() || undefined,
  lines: (v.lines ?? []).map((l) => ({ materialId: l.materialId!, locationId: l.locationId!, quantity: l.quantity! })),
})

/** The list shape the discharge dialog needs, from the full batch. */
const toSummary = (b: BodyBatch): BodyBatchSummary => ({
  id: b.id, batchNo: b.batchNo, prodDate: b.prodDate, shiftCode: b.shiftCode, ballMillCode: b.ballMillCode,
  ballMillName: b.ballMillName, recipeCode: b.recipeCode, chargeTon: b.chargeTon, status: b.status,
  millingStart: b.millingStart, millingEnd: b.millingEnd, slipTankCode: b.slipTankCode, slipDensity: b.slipDensity,
  slipViscosity: b.slipViscosity, slipResidue: b.slipResidue,
})

/** /production/body-batches/new and /production/body-batches/12 - a fresh editor per batch. */
export default function BodyBatchPage() {
  const { id } = useParams()
  return <BatchEditor key={id} batchId={id && id !== 'new' ? Number(id) : undefined} />
}

function BatchEditor({ batchId }: { batchId?: number }) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const { showError } = useErrorToast()
  const { can, currentPlant } = useAuth()
  const isNew = batchId === undefined

  const batchQuery = useBodyBatch(batchId)
  const batch = batchQuery.data
  const plantId = batch?.plantId ?? currentPlant?.id
  const canEntry = can('BODY_PREP_ENTRY')
  const editable = canEntry && (isNew || batch?.status === 'DRAFT')

  const recipes = useProdRecipes()
  const machines = useProdMachines(plantId)
  const materials = useProdMaterials()
  const godowns = useProdGodowns(plantId)
  const stock = useProdStock(plantId)
  const overview = useBodyOverview(plantId)

  const weights = useChargeWeights()
  // what the last "fill from recipe" worked out, to explain each weight until it is changed by hand
  const [filled, setFilled] = useState<ChargeWeights>()
  const [discharging, setDischarging] = useState(false)

  const [form] = Form.useForm<FormValues>()
  const lines = Form.useWatch('lines', form) as LineValues[] | undefined
  const ballMillId = Form.useWatch('ballMillId', form) as number | undefined

  useEffect(() => {
    if (batch) form.setFieldsValue(toForm(batch))
  }, [batch, form])

  useStartInCurrentShift(form, isNew)

  const firstGodown = godowns.data?.[0]?.id
  useEffect(() => {
    if (isNew && firstGodown && !form.getFieldValue(['lines', 0, 'locationId'])) {
      form.setFieldValue(['lines', 0, 'locationId'], firstGodown)
    }
  }, [isNew, firstGodown, form])

  // ---- options (anything already on the batch stays visible even if retired since) ----

  const busy = useMemo(() => new Map((overview.data?.inMills ?? []).map((b) => [b.ballMillCode, b.batchNo])), [overview.data])
  const millOptions = useMemo(() => {
    const opts = (machines.data ?? []).filter((m) => m.type === 'BALL_MILL').map((m) => {
      const holds = busy.get(m.code)
      return { value: m.id, label: `${m.code} · ${m.name}${holds && holds !== batch?.batchNo ? ` (${t('prod.millBusy', { no: holds })})` : ''}` }
    })
    if (batch && !opts.some((o) => o.value === batch.ballMillId)) opts.push({ value: batch.ballMillId, label: `${batch.ballMillCode} · ${batch.ballMillName}` })
    return opts
  }, [machines.data, busy, batch, t])

  const recipeOptions = useMemo(() => {
    const opts = (recipes.data ?? []).map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }))
    if (batch?.recipeId && !opts.some((o) => o.value === batch.recipeId)) opts.push({ value: batch.recipeId, label: `${batch.recipeCode} · ${batch.recipeName}` })
    return opts
  }, [recipes.data, batch])

  const materialById = useMemo(() => {
    const map = new Map<number, { code: string; name: string; unit: string; decimals: number }>()
    for (const m of materials.data ?? []) map.set(m.id, { code: m.code, name: m.name, unit: m.extra ?? '', decimals: m.decimals })
    for (const l of batch?.lines ?? []) {
      if (!map.has(l.materialId)) map.set(l.materialId, { code: l.materialCode, name: l.materialName, unit: l.unitCode, decimals: l.unitDecimals })
    }
    return map
  }, [materials.data, batch])
  const materialOptions = [...materialById].map(([value, m]) => ({ value, label: `${m.code} · ${m.name}` }))

  const godownOptions = useMemo(() => {
    const opts = (godowns.data ?? []).map((g) => ({ value: g.id, label: `${g.code} · ${g.name}` }))
    for (const l of batch?.lines ?? []) {
      if (!opts.some((o) => o.value === l.locationId)) opts.push({ value: l.locationId, label: `${l.locationCode} · ${l.locationName}` })
    }
    return opts
  }, [godowns.data, batch])

  const available = (materialId?: number, locationId?: number) => {
    if (!materialId || !locationId || !stock.data) return undefined
    return stock.data.find((s) => s.materialId === materialId && s.locationId === locationId)?.quantity ?? 0
  }

  /** Godown holding the most of a material - the natural place to take it from. */
  const bestGodown = (materialId: number) =>
    [...(stock.data ?? [])].filter((s) => s.materialId === materialId).sort((a, b) => b.quantity - a.quantity)[0]?.locationId
    ?? firstGodown

  const fillFromRecipe = async () => {
    const recipe = recipes.data?.find((r) => r.id === form.getFieldValue('recipeId'))
    const charge = form.getFieldValue('chargeTon') as number | undefined
    if (!recipe || !charge) {
      message.warning(t('prod.fillNeeds'))
      return
    }
    // toFixed rounds to what the unit allows (0.3 x 40 = 12.000000000000002 -> 12)
    const dry = recipe.lines.map((l) => ({
      materialId: l.materialId,
      locationId: bestGodown(l.materialId)!,
      dryQuantity: Number((l.qtyPerTon * charge).toFixed(l.unitDecimals)),
    }))
    try {
      const result = await weights.mutateAsync({ plantId: plantId!, lines: dry })
      setFilled(result)
      form.setFieldValue('lines', result.lines.map((l) => ({ materialId: l.materialId, locationId: l.locationId, quantity: l.wetQuantity })))
    } catch (err) {
      showError(err)
    }
  }

  /** What was worked out for this line, if it still stands as filled in. */
  const filledLine = (index: number) => {
    const f = filled?.lines[index]
    const l = lines?.[index]
    return f && l && f.materialId === l.materialId && f.locationId === l.locationId && f.wetQuantity === l.quantity ? f : undefined
  }

  // ---- actions ----

  const editor = useDraftEditor({
    id: batchId,
    base: BASE,
    form,
    current: batch,
    numberOf: (d) => d.batchNo,
    toBody: (v) => toRequest(v, plantId!),
    save: useSaveBatch(),
    post: useChargeBatch(),
    postedText: 'prod.chargedOk',
    remove: useDeleteBatch(),
    cancel: useCancelBatch(),
  })

  // ---- render ----

  if (isNew && !currentPlant) return <NoPlant />
  if (batchQuery.isLoading || (!isNew && !batch)) return <DocumentPlaceholder loading={batchQuery.isLoading} base={BASE} />

  const required = { required: true, message: t('common.required') }
  const decimalsRule = (decimals: number, unit?: string) => ({
    validator: async (_: unknown, v?: number | null) => {
      if (v != null && decimalsOf(v) > decimals) throw new Error(t('store.decimals', { unit, n: decimals }))
    },
  })
  const chosenMill = millOptions.find((o) => o.value === ballMillId)
  const noMills = editable && machines.data !== undefined && !machines.data.some((m) => m.type === 'BALL_MILL')
  const status = batch?.status

  return (
    <>
      <PageHeader
        title={isNew ? t('prod.newBatch') : (batch!.batchNo ?? t('prod.draftBatch'))}
        subtitle={batch && (
          <Space size={10} wrap>
            <BatchStatusTag status={batch.status} />
            <span>{shortDate(batch.prodDate)} · {t('prod.shift')} {batch.shiftCode}</span>
            <span>{t('store.createdBy', { by: batch.createdBy })}</span>
          </Space>
        )}
        icon={<SyncOutlined />}
        extra={(
          <DraftEditorButtons editor={editor} editable={editable} postText={t('prod.charge')} postIcon={<ThunderboltOutlined />}
            cancelText={t('prod.cancelBatch')} canCancel={can('PRODUCTION_CANCEL') && (status === 'CHARGED' || status === 'DISCHARGED')}>
            {canEntry && status === 'CHARGED' && (
              <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => setDischarging(true)}>{t('prod.discharge')}</Button>
            )}
            {canEntry && status === 'DISCHARGED' && <Button onClick={() => setDischarging(true)}>{t('prod.updateTest')}</Button>}
          </DraftEditorButtons>
        )}
      />

      <FadeIn delay={0.04}>
        {editable && !noMills && <Alert className="doc-alert" type="info" showIcon title={t('prod.draftInfo')} />}
        {noMills && <Alert className="doc-alert" type="warning" showIcon title={t('prod.noMachines', { type: t('machineType.BALL_MILL') })} />}
        {batch?.chargedAt && status !== 'CANCELLED' && (
          <Alert className="doc-alert" type="success" showIcon
            title={t('prod.chargedInfo', { by: batch.chargedBy, at: dateTime(batch.chargedAt) })} />
        )}
        {status === 'CANCELLED' && (
          <Alert className="doc-alert" type="error" showIcon
            title={t('prod.cancelledInfo', { by: batch!.cancelledBy, at: dateTime(batch!.cancelledAt), reason: batch!.cancelReason })} />
        )}
      </FadeIn>

      {/* Slip test, store issue and trace - once the batch has been charged */}
      {batch && status !== 'DRAFT' && (
        <FadeIn delay={0.06} className="panel doc-panel">
          <div className="form-section">{t('prod.slipTest')}</div>
          <div className="fact-grid">
            <div>
              <span className="stat-label">{t('prod.millingStart')}</span>
              <b>{dayClock(batch.millingStart)}</b>
              {status === 'CHARGED' && <span className="cell-sub">{t('prod.millingFor', { time: duration(batch.millingStart) })}</span>}
            </div>
            <div>
              <span className="stat-label">{t('prod.millingEnd')}</span>
              <b>{batch.millingEnd ? dayClock(batch.millingEnd) : '–'}</b>
              {batch.millingEnd && <span className="cell-sub">{t('prod.milled', { time: duration(batch.millingStart, batch.millingEnd) })}</span>}
            </div>
            <div><span className="stat-label">{t('prod.slipTank')}</span><b>{batch.slipTankCode ?? '–'}</b></div>
            <div><span className="stat-label">{t('prod.density')}</span><b>{batch.slipDensity != null ? `${qty(batch.slipDensity, 1)} g/L` : '–'}</b></div>
            <div><span className="stat-label">{t('prod.viscosity')}</span><b>{batch.slipViscosity != null ? `${qty(batch.slipViscosity, 1)} s` : '–'}</b></div>
            <div><span className="stat-label">{t('prod.residue')}</span><b>{batch.slipResidue != null ? `${qty(batch.slipResidue, 2)} %` : '–'}</b></div>
            {batch.issueDocNo && (
              <div>
                <span className="stat-label">{t('prod.storeIssue')}</span>
                {can('STORE_VIEW')
                  ? <Link to={`/store/issues/${batch.issueDocumentId}`}><b>{batch.issueDocNo}</b></Link>
                  : <b>{batch.issueDocNo}</b>}
              </div>
            )}
            {batch.sprayRuns.length > 0 && (
              <div>
                <span className="stat-label">{t('prod.usedIn')}</span>
                {batch.sprayRuns.map((r) => (
                  <div key={r.runId}>
                    <Link to={`/production/spray-runs/${r.runId}`}><b>{r.runNo}</b></Link>{' '}
                    <Tag color={r.finished ? 'green' : 'default'}>{r.finished ? t('prod.usedUp') : t('prod.partly')}</Tag>
                  </div>
                ))}
              </div>
            )}
          </div>
        </FadeIn>
      )}

      {batch?.issueDocumentId && batch.status !== 'CANCELLED' && (
        <FadeIn delay={0.07} className="panel doc-panel">
          <TrucksUsed kind="body-batches" id={batch.id} />
        </FadeIn>
      )}

      <Form<FormValues> form={form} layout="vertical" disabled={!editable} className={editable ? undefined : 'doc-readonly'}
        initialValues={{ millingStart: dayjs(), lines: [{}] }}>
        <FadeIn delay={0.08} className="panel doc-panel">
          <div className="form-section">{t('store.details')}</div>
          <Row gutter={16}>
            <ShiftFields keep={batch} />
            <Col xs={24} md={12}>
              <Form.Item name="ballMillId" label={t('prod.ballMill')} rules={[required]}>
                <Select options={millOptions} loading={machines.isLoading} showSearch={{ optionFilterProp: 'label' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="recipeId" label={t('prod.recipe')}>
                <Select allowClear options={recipeOptions} loading={recipes.isLoading} showSearch={{ optionFilterProp: 'label' }} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="chargeTon" label={t('prod.chargeTon')} rules={[required]}>
                <NumberInput step={1} suffix="T" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="waterLitres" label={t('prod.water')}>
                <NumberInput step={100} suffix="L" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="millingStart" label={t('prod.millingStart')} rules={[required]}>
                <DatePicker showTime={{ format: 'HH:mm' }} format={DATE_TIME} style={{ width: '100%' }} needConfirm={false}
                  disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="remarks" label={t('store.remarks')}>
                <Input.TextArea maxLength={500} autoSize={{ minRows: 1, maxRows: 4 }} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>

        <FadeIn delay={0.12} className="panel doc-panel">
          <div className="panel-title-row">
            <div className="form-section" style={{ flex: 1 }}>{t('prod.rawMaterials')}</div>
            {editable && (
              <Button size="small" icon={<ExperimentOutlined />} loading={weights.isPending} onClick={fillFromRecipe} title={t('prod.fillHint')}>
                {t('prod.fillFromRecipe')}
              </Button>
            )}
          </div>
          {editable && filled && filled.waterLitres > 0 && filled.lines.every((_, i) => filledLine(i)) && (
            <Alert className="doc-alert" type="info" showIcon title={t('prod.waterFromMaterials', { litres: qty(filled.waterLitres, 0) })} />
          )}
          <Form.List name="lines" rules={[{ validator: async (_, v?: LineValues[]) => {
            if (!v?.length) throw new Error(t('store.noLines'))
          } }]}>
            {(fields, { add, remove: removeLine }, { errors }) => (
              <>
                <div className="doc-lines cols-batch">
                  <div className="doc-lines-head" aria-hidden>
                    <span>#</span>
                    <span>{t('store.material')}</span>
                    <span>{t('store.godown')}</span>
                    <span>{t('store.quantity')}</span>
                    <span />
                  </div>
                  {fields.map((field, index) => {
                    const line = lines?.[index]
                    const m = line?.materialId ? materialById.get(line.materialId) : undefined
                    const decimals = m?.decimals ?? 3
                    const avail = editable ? available(line?.materialId, line?.locationId) : undefined
                    return (
                      <div key={field.key} className="doc-line">
                        <span className="line-no">{index + 1}</span>
                        <LineCell label={t('store.material')} className="line-cell span-2">
                          <Form.Item name={[field.name, 'materialId']} rules={[required]}>
                            <Select showSearch={{ optionFilterProp: 'label' }} options={materialOptions} loading={materials.isLoading}
                              popupMatchSelectWidth={false} aria-label={t('store.material')} />
                          </Form.Item>
                        </LineCell>
                        <LineCell label={t('store.godown')} className="line-cell">
                          <Form.Item name={[field.name, 'locationId']} rules={[required]}>
                            <Select options={godownOptions} loading={godowns.isLoading} popupMatchSelectWidth={false} aria-label={t('store.godown')} />
                          </Form.Item>
                        </LineCell>
                        <LineCell label={t('store.quantity')} className="line-cell">
                          <Form.Item name={[field.name, 'quantity']} rules={[required, decimalsRule(decimals, m?.unit)]}>
                            <NumberInput suffix={m?.unit} aria-label={t('store.quantity')} />
                          </Form.Item>
                          {avail !== undefined && (
                            <div className={`line-hint${line?.quantity != null && line.quantity > avail ? ' short' : ''}`}>
                              {t('store.available', { qty: `${qty(avail, decimals)} ${m?.unit ?? ''}` })}
                            </div>
                          )}
                          {editable && filledLine(index) && (() => {
                            const f = filledLine(index)!
                            return (
                              <div className={`line-hint${f.moistureUnknown || f.shortDry ? ' short' : ''}`}>
                                {t('prod.wetHint', { dry: `${qty(f.dryQuantity, decimals)} ${m?.unit ?? ''}` })}
                                {f.moisturePct != null && ` · ${t('prod.wetMoisture', { pct: qty(f.moisturePct, 2) })}`}
                                {f.moistureUnknown && ` · ${t('prod.noMoisture')}`}
                                {f.shortDry != null && ` · ${t('prod.shortDry', { qty: `${qty(f.shortDry, decimals)} ${m?.unit ?? ''}` })}`}
                              </div>
                            )
                          })()}
                        </LineCell>
                        <div className="line-remove">
                          {editable && fields.length > 1 && (
                            <Button type="text" danger icon={<MinusCircleOutlined />} aria-label={t('common.delete')} onClick={() => removeLine(field.name)} />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <Form.ErrorList errors={errors} />
                {editable && (
                  <Button type="dashed" block icon={<PlusOutlined />}
                    onClick={() => add({ locationId: lines?.[lines.length - 1]?.locationId ?? firstGodown })}>
                    {t('store.addLine')}
                  </Button>
                )}
              </>
            )}
          </Form.List>
        </FadeIn>
      </Form>

      {batch && plantId !== undefined && (
        <DischargeModal batch={discharging ? toSummary(batch) : null} plantId={plantId} onClose={() => setDischarging(false)} />
      )}
      <DraftEditorDialogs editor={editor} no={batch?.batchNo} postTitle={t('prod.chargeTitle', { mill: chosenMill?.label ?? '' })}
        postText={t('prod.charge')} cancelText={t('prod.cancelBatch')} cancelHint={t('prod.cancelBatchHint')}
        postHint={(
          <>
            <p>{t('prod.chargeHint')}</p>
            <ul className="charge-list">
              {(lines ?? []).map((l, i) => {
                const m = l?.materialId ? materialById.get(l.materialId) : undefined
                return m ? <li key={i}><span>{m.code} · {m.name}</span><b>{qty(l.quantity, m.decimals)} {m.unit}</b></li> : null
              })}
            </ul>
          </>
        )} />
    </>
  )
}

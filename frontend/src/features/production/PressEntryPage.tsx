import { useEffect } from 'react'
import { Alert, Col, Form, Input, Row, Select, Space } from 'antd'
import { BuildOutlined } from '@ant-design/icons'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import PageHeader from '../../components/PageHeader'
import { FadeIn } from '../../components/motion'
import NumberInput from '../../components/NumberInput'
import { useAuth } from '../../auth/AuthContext'
import type { PressEntry, PressEntryRequest } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { qty, shortDate } from '../store/format'
import { pickMachine } from '../masters/machines/layout'
import { DocumentPlaceholder, DocumentStatusAlerts, DraftEditorButtons, DraftEditorDialogs } from '../documents/DraftEditorParts'
import { useDraftEditor } from '../documents/useDraftEditor'
import { useProdMachineLinks, useProdMachines } from './api'
import { useCancelEntry, useDeleteEntry, usePostEntry, usePressEntry, useSaveEntry, useSilos } from './pressApi'
import ShiftFields from './ShiftFields'
import { useStartInCurrentShift } from './useStartInCurrentShift'

const BASE = '/production/press-entries'

type FormValues = Omit<PressEntryRequest, 'plantId' | 'prodDate'> & { prodDate: Dayjs }

/** tiles x kg -> tonnes, rounded like the server (3 decimals). */
const autoPowder = (pressed?: number, weight?: number) =>
  pressed && weight ? Math.round(pressed * weight) / 1000 : undefined

const toForm = (e: PressEntry): FormValues => ({
  ...e,
  prodDate: dayjs(e.prodDate),
  // Only show the powder as "typed" when it differs from tiles x weight - otherwise leave it to the server.
  powderTon: autoPowder(e.pressedCount, e.greenWeightKg) === e.powderTon ? undefined : e.powderTon,
})

export default function PressEntryPage() {
  const { id } = useParams()
  return <EntryEditor key={id} entryId={id && id !== 'new' ? Number(id) : undefined} />
}

function EntryEditor({ entryId }: { entryId?: number }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { can, currentPlant } = useAuth()
  const isNew = entryId === undefined

  const entryQuery = usePressEntry(entryId)
  const entry = entryQuery.data
  const plantId = entry?.plantId ?? currentPlant?.id
  const canEntry = can('PRESS_ENTRY')
  const editable = canEntry && (isNew || entry?.status === 'DRAFT')

  const machines = useProdMachines(plantId)
  const links = useProdMachineLinks(editable ? plantId : undefined)
  const silos = useSilos(plantId)

  const [form] = Form.useForm<FormValues>()
  const pressId = Form.useWatch('pressId', form) as number | undefined
  const pressed = Form.useWatch('pressedCount', form) as number | undefined
  const pressRejects = Form.useWatch('pressRejects', form) as number | undefined
  const dryerRejects = Form.useWatch('dryerRejects', form) as number | undefined
  const weight = Form.useWatch('greenWeightKg', form) as number | undefined

  useStartInCurrentShift(form, isNew)
  useEffect(() => {
    if (entry) form.setFieldsValue(toForm(entry))
  }, [entry, form])

  // New entry: the press it was opened for (?press=12 from a card on the press home), or the
  // plant's only press. No design: green tiles have none, the printer gives it.
  const presses = (machines.data ?? []).filter((m) => m.type === 'PRESS')
  const onlyPress = presses.length === 1 ? presses[0].id : undefined
  useEffect(() => {
    if (!isNew) return
    const fromUrl = Number(params.get('press')) || onlyPress
    if (fromUrl && !form.getFieldValue('pressId')) form.setFieldValue('pressId', fromUrl)
  }, [isNew, params, onlyPress, form])

  // New entry: the dryer after this press in the layout (or the plant's only dryer), until the supervisor picks.
  useEffect(() => {
    if (!isNew || !machines.data || form.isFieldTouched('dryerId')) return
    const dryer = pickMachine(links.data, machines.data, pressId, 'DRYER', 'down')
    if (dryer) form.setFieldValue('dryerId', dryer)
  }, [isNew, links.data, machines.data, pressId, form])

  const siloTonnes = new Map((silos.data ?? []).map((s) => [s.siloId, s.tonnes]))
  const ofType = (type: string, keep?: { id?: number; code?: string }) => {
    const opts = (machines.data ?? []).filter((m) => m.type === type).map((m) => ({
      value: m.id,
      label: type === 'SILO' ? `${m.code} · ${t('press.siloHas', { t: qty(siloTonnes.get(m.id) ?? 0, 1) })}` : `${m.code} · ${m.name}`,
    }))
    if (keep?.id && !opts.some((o) => o.value === keep.id)) opts.push({ value: keep.id, label: keep.code ?? '' })
    return opts
  }

  // Live figures while typing (the server works them out again).
  const good = pressed ? pressed - (pressRejects ?? 0) - (dryerRejects ?? 0) : undefined
  const loss = pressed ? (((pressRejects ?? 0) + (dryerRejects ?? 0)) * 100) / pressed : undefined
  const auto = autoPowder(pressed, weight)

  const editor = useDraftEditor({
    id: entryId,
    base: BASE,
    form,
    current: entry,
    numberOf: (d) => d.entryNo,
    toBody: (v) => ({ ...v, plantId: plantId!, prodDate: v.prodDate.format('YYYY-MM-DD'), remarks: v.remarks?.trim() || undefined }),
    save: useSaveEntry(),
    post: usePostEntry(),
    remove: useDeleteEntry(),
    cancel: useCancelEntry(),
  })

  if (isNew && !currentPlant) return <NoPlant />
  if (entryQuery.isLoading || (!isNew && !entry)) return <DocumentPlaceholder loading={entryQuery.isLoading} base={BASE} />

  const required = { required: true, message: t('common.required') }
  const noPress = editable && machines.data !== undefined && presses.length === 0

  return (
    <>
      <PageHeader
        title={isNew ? t('press.newEntry') : (entry!.entryNo ?? t('press.draftEntry'))}
        subtitle={entry && (
          <Space size={10} wrap>
            <DocStatusTag status={entry.status} />
            <span><b>{entry.pressCode}</b> · {entry.pressName}</span>
            <span>{shortDate(entry.prodDate)} · {t('prod.shift')} {entry.shiftCode}</span>
          </Space>
        )}
        icon={<BuildOutlined />}
        extra={(
          <DraftEditorButtons editor={editor} editable={editable} cancelText={t('press.cancelEntry')}
            canCancel={entry?.status === 'POSTED' && can('PRODUCTION_CANCEL')} />
        )}
      />

      <FadeIn delay={0.04}>
        {noPress && <Alert className="doc-alert" type="warning" showIcon title={t('prod.noMachines', { type: t('machineType.PRESS') })} />}
        <DocumentStatusAlerts doc={entry} />
        {entry && entry.status === 'POSTED' && entry.untracedTon > 0 && (
          <Alert className="doc-alert" type="warning" showIcon title={`${t('press.untraced')}: ${qty(entry.untracedTon, 3)} T. ${t('press.untracedHint')}`} />
        )}
      </FadeIn>

      {entry?.status === 'POSTED' && entry.powders.length > 0 && (
        <FadeIn delay={0.06} className="panel doc-panel">
          <div className="form-section">{t('press.powderFrom')}</div>
          <div className="trace-list">
            {entry.powders.map((p) => (
              <div key={p.runId} className="trace-row">
                <span className="trace-tonnes">{qty(p.tonnes, 1)} T</span>
                <Link to={`/production/spray-runs/${p.runId}`} className="cell-title">{p.runNo}</Link>
              </div>
            ))}
          </div>
        </FadeIn>
      )}

      <Form<FormValues> form={form} layout="vertical" disabled={!editable} className={editable ? undefined : 'doc-readonly'}>
        <FadeIn delay={0.08} className="panel doc-panel">
          <div className="form-section">{t('store.details')}</div>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="pressId" label={t('press.press')} rules={[required]} extra={editable ? t('press.greenOnly') : undefined}>
                <Select options={ofType('PRESS', entry && { id: entry.pressId, code: entry.pressCode })} loading={machines.isLoading} />
              </Form.Item>
            </Col>
            <ShiftFields />
            <Col xs={12} md={6}>
              <Form.Item name="siloId" label={t('press.silo')} rules={[required]} extra={editable ? t('press.powderHint') : undefined}>
                <Select options={ofType('SILO', entry && { id: entry.siloId, code: entry.siloCode })} loading={machines.isLoading} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="dryerId" label={t('press.dryer')}>
                <Select allowClear options={ofType('DRYER', entry && { id: entry.dryerId, code: entry.dryerCode })} loading={machines.isLoading} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>

        <FadeIn delay={0.1} className="panel doc-panel">
          <div className="form-section">{t('press.tiles')}</div>
          <Row gutter={16}>
            <Col xs={8} md={4}>
              <Form.Item name="pressedCount" label={t('press.pressed')} rules={[required]}>
                <NumberInput whole min={1} />
              </Form.Item>
            </Col>
            <Col xs={8} md={4}>
              <Form.Item name="pressRejects" label={t('press.pressRejects')}>
                <NumberInput whole />
              </Form.Item>
            </Col>
            <Col xs={8} md={4}>
              <Form.Item name="dryerRejects" label={t('press.dryerRejects')}
                rules={[{
                  validator: async (_, v?: number | null) => {
                    if (pressed && (v ?? 0) + (pressRejects ?? 0) > pressed) throw new Error(t('press.rejectsTooMany'))
                  },
                }]}>
                <NumberInput whole />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <div className="entry-result">
                <div><span className="stat-label">{t('press.goodCount')}</span><b>{good !== undefined ? good.toLocaleString('en-IN') : '–'}</b></div>
                <div><span className="stat-label">{t('press.loss')}</span><b>{loss !== undefined ? `${loss.toFixed(1)} %` : '–'}</b></div>
              </div>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="greenWeightKg" label={t('press.greenWeight')}>
                <NumberInput max={200} step={0.1} suffix="kg" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="powderTon" label={t('press.powderTon')}
                extra={auto !== undefined ? t('press.powderAuto', { t: qty(auto, 3) }) : undefined}
                rules={[{
                  validator: async (_, v?: number | null) => {
                    if (v == null && !weight) throw new Error(t('common.required'))
                  },
                }]}>
                <NumberInput suffix="T"
                  placeholder={auto !== undefined ? qty(auto, 3) : undefined} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>

        <FadeIn delay={0.12} className="panel doc-panel">
          <div className="form-section">{t('press.readings')}</div>
          <Row gutter={16}>
            <Col xs={12} md={4}>
              <Form.Item name="pressure" label={t('press.pressure')}>
                <NumberInput suffix="kg/cm²" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="cyclesPerMin" label={t('press.cycles')}>
                <NumberInput max={99} step={0.1} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="thicknessMm" label={t('press.thickness')}>
                <NumberInput max={99} step={0.1} suffix="mm" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="dryerTemp" label={t('press.dryerTemp')}>
                <NumberInput max={999} suffix="°C" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="dryerMoisture" label={t('press.dryerMoisture')}>
                <NumberInput max={20} step={0.1} suffix="%" />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item name="remarks" label={t('store.remarks')}>
                <Input.TextArea maxLength={500} autoSize={{ minRows: 1, maxRows: 4 }} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>
      </Form>

      <DraftEditorDialogs editor={editor} no={entry?.entryNo} postTitle={t('press.postTitle')} postHint={t('press.postHint')}
        cancelText={t('press.cancelEntry')} cancelHint={t('press.cancelEntryHint')} />
    </>
  )
}

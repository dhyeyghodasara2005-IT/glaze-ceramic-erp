import { useEffect, useMemo } from 'react'
import { Alert, Col, Form, Input, Row, Select, Space } from 'antd'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import PageHeader from '../../components/PageHeader'
import { FadeIn } from '../../components/motion'
import NumberInput from '../../components/NumberInput'
import { useAuth } from '../../auth/AuthContext'
import type { LineEntryRequest, LineStage, MachineType } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { qty, shortDate } from '../store/format'
import { nearestFirst, pickMachine, reachable } from '../masters/machines/layout'
import { DocumentPlaceholder, DocumentStatusAlerts, DraftEditorButtons, DraftEditorDialogs } from '../documents/DraftEditorParts'
import { useDraftEditor } from '../documents/useDraftEditor'
import { useProdMachineLinks, useProdMachines } from './api'
import {
  LINE_PATHS, LINE_PERMISSION, useCancelLineEntry, useDeleteLineEntry, useLineEntry, useLineOverview,
  usePostLineEntry, useSaveLineEntry,
} from './lineApi'
import { useFinishingOverview } from './finishApi'
import { useSelectableLots } from './pressApi'
import LineStageIcon from './LineStageIcon'
import ShiftFields from './ShiftFields'
import { useStartInCurrentShift } from './useStartInCurrentShift'

type FormValues = Omit<LineEntryRequest, 'plantId' | 'stage' | 'prodDate'> & { prodDate: Dayjs }

const STAGE_MACHINE: Record<LineStage, MachineType> = { GLAZE: 'GLAZE_LINE', KILN: 'KILN', POLISH: 'POLISHING_LINE' }

/** /production/glaze-entries/new, /production/polish-entries/12 ... - one editor, the stage decides the fields. */
export default function LineEntryPage({ stage }: { stage: LineStage }) {
  const { id } = useParams()
  return <EntryEditor key={id} stage={stage} entryId={id && id !== 'new' ? Number(id) : undefined} />
}

function EntryEditor({ stage, entryId }: { stage: LineStage; entryId?: number }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { can, currentPlant } = useAuth()
  const base = LINE_PATHS[stage]
  const isNew = entryId === undefined
  const isGlaze = stage === 'GLAZE'
  const isPolish = stage === 'POLISH'

  const entryQuery = useLineEntry(entryId)
  const entry = entryQuery.data
  const plantId = entry?.plantId ?? currentPlant?.id
  const canEntry = can(LINE_PERMISSION[stage])
  const editable = canEntry && (isNew || entry?.status === 'DRAFT')

  const machines = useProdMachines(plantId)
  const links = useProdMachineLinks(editable ? plantId : undefined)
  const lots = useSelectableLots(editable ? plantId : undefined)
  // Polishing: fired tiles can wait in the cooling area for days, so its lots come from the finishing screen.
  const overview = useLineOverview(editable && !isPolish ? plantId : undefined)
  const finishing = useFinishingOverview(editable && isPolish ? plantId : undefined)

  const [form] = Form.useForm<FormValues>()
  const lotId = Form.useWatch('lotId', form) as number | undefined
  const tilesIn = Form.useWatch('tilesIn', form) as number | undefined
  const rejects = Form.useWatch('rejects', form) as number | undefined

  // useMemo: the same arrays between renders, so the effect below doesn't re-run on every keystroke.
  const stageMachines = useMemo(() => (machines.data ?? []).filter((m) => m.type === STAGE_MACHINE[stage]), [machines.data, stage])

  // Tiles waiting for this stage in the chosen lot (out of the stage before, not yet entered here). The glaze line
  // is where a lot starts - green tiles have no design - so its tiles in are counted, not worked out.
  const flow = (isPolish ? finishing.data : overview.data)?.lots.find((l) => l.lot.id === lotId)?.flow
  const waiting = flow && !isGlaze ? (isPolish ? flow.waitingPolish : flow.waitingKiln) : undefined

  useStartInCurrentShift(form, isNew)
  useEffect(() => {
    if (entry) form.setFieldsValue({ ...entry, prodDate: dayjs(entry.prodDate) })
  }, [entry, form])

  // New entry: the lot from ?lot=.
  useEffect(() => {
    if (!isNew) return
    const fromUrl = Number(params.get('lot'))
    if (fromUrl && !form.getFieldValue('lotId')) form.setFieldValue('lotId', fromUrl)
  }, [isNew, params, form])

  // ...and "tiles in" starts at what is waiting, until the supervisor types their own count.
  useEffect(() => {
    if (isNew && waiting !== undefined && waiting > 0 && !form.isFieldTouched('tilesIn')) form.setFieldValue('tilesIn', waiting)
  }, [isNew, waiting, form])

  // Running / recently closed lots, plus (polishing) older lots whose tiles are still in the cooling area.
  const allLots = useMemo(() => {
    const list = [...(lots.data ?? []), ...(finishing.data?.lots.map((l) => l.lot) ?? [])]
    return list.filter((l, i) => list.findIndex((o) => o.id === l.id) === i)
  }, [lots.data, finishing.data])
  const lotOptions = useMemo(() => {
    const opts = allLots.map((l) => ({
      value: l.id,
      label: `${l.lotNo} · ${l.designName} · ${l.printerCode}${l.status === 'CLOSED' ? ` (${t('press.lotStatus.CLOSED')})` : ''}`,
    }))
    if (entry && !opts.some((o) => o.value === entry.lotId)) opts.push({ value: entry.lotId, label: `${entry.lotNo} · ${entry.designName} · ${entry.printerOfLot}` })
    return opts
  }, [allLots, entry, t])
  // The printer the lot runs on. The layout says which glaze line it sits on (up the line) and which kiln or
  // polishing line comes after it (down the line).
  const chosenLot = allLots.find((l) => l.id === lotId)
  const printerId = chosenLot?.printerId
  const lotPrinter = chosenLot?.printerCode ?? entry?.printerOfLot
  const dir = isGlaze ? 'up' : 'down'
  const near = useMemo(
    () => reachable(links.data, machines.data, printerId, STAGE_MACHINE[stage], dir),
    [links.data, machines.data, printerId, stage, dir],
  )

  // New entry: that machine (or the plant's only one), until the supervisor picks another.
  useEffect(() => {
    if (!isNew || !machines.data) return
    const machine = pickMachine(links.data, machines.data, printerId, STAGE_MACHINE[stage], dir)
    if (machine && !form.isFieldTouched('machineId')) form.setFieldValue('machineId', machine)
  }, [isNew, stage, dir, links.data, machines.data, printerId, form])

  const machineOptions = nearestFirst(stageMachines, near).map((m) => ({ value: m.id, label: `${m.code} · ${m.name}` }))
  if (entry && !machineOptions.some((o) => o.value === entry.machineId)) machineOptions.push({ value: entry.machineId, label: `${entry.machineCode} · ${entry.machineName}` })

  const sqmPerTile = allLots.find((l) => l.id === lotId)?.sqmPerTile ?? entry?.sqmPerTile
  const out = tilesIn ? tilesIn - (rejects ?? 0) : undefined
  const loss = tilesIn ? ((rejects ?? 0) * 100) / tilesIn : undefined

  const editor = useDraftEditor({
    id: entryId,
    base: base,
    form,
    current: entry,
    numberOf: (d) => d.entryNo,
    toBody: (v) => ({ ...v, plantId: plantId!, stage, prodDate: v.prodDate.format('YYYY-MM-DD'), remarks: v.remarks?.trim() || undefined }),
    save: useSaveLineEntry(),
    post: usePostLineEntry(),
    remove: useDeleteLineEntry(),
    cancel: useCancelLineEntry(),
  })

  if (isNew && !currentPlant) return <NoPlant />
  if (entryQuery.isLoading || (!isNew && !entry)) return <DocumentPlaceholder loading={entryQuery.isLoading} base={base} />

  const required = { required: true, message: t('common.required') }
  const noMachine = editable && machines.data !== undefined && stageMachines.length === 0

  return (
    <>
      <PageHeader
        title={isNew ? t(`line.newEntry.${stage}`) : (entry!.entryNo ?? t(`line.draftEntry.${stage}`))}
        subtitle={entry && (
          <Space size={10} wrap>
            <DocStatusTag status={entry.status} />
            <span><b>{entry.designName}</b> · {entry.lotNo}</span>
            <span>{shortDate(entry.prodDate)} · {t('prod.shift')} {entry.shiftCode}</span>
          </Space>
        )}
        icon={<LineStageIcon stage={stage} />}
        extra={(
          <DraftEditorButtons editor={editor} editable={editable} cancelText={t('line.cancelEntry')}
            canCancel={entry?.status === 'POSTED' && can('PRODUCTION_CANCEL')} />
        )}
      />

      <FadeIn delay={0.04}>
        {noMachine && <Alert className="doc-alert" type="warning" showIcon title={t('prod.noMachines', { type: t(`line.machine.${stage}`) })} />}
        <DocumentStatusAlerts doc={entry} />
      </FadeIn>

      <Form<FormValues> form={form} layout="vertical" disabled={!editable} className={editable ? undefined : 'doc-readonly'}>
        <FadeIn delay={0.08} className="panel doc-panel">
          <div className="form-section">{t('store.details')}</div>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="lotId" label={t('press.lot')} rules={[required]}>
                <Select options={lotOptions} loading={lots.isLoading} showSearch={{ optionFilterProp: 'label' }} />
              </Form.Item>
            </Col>
            <ShiftFields />
            <Col xs={12} md={6}>
              <Form.Item name="machineId" label={t(`line.machine.${stage}`)} rules={[required]}>
                <Select options={machineOptions} loading={machines.isLoading} />
              </Form.Item>
            </Col>
            {isGlaze && (
              <Col xs={12} md={6}>
                <Form.Item label={t('line.printer')} extra={t('line.printerFromLot')}>
                  <Input value={lotPrinter ?? ''} disabled />
                </Form.Item>
              </Col>
            )}
          </Row>
        </FadeIn>

        <FadeIn delay={0.1} className="panel doc-panel">
          <div className="form-section">{t('press.tiles')}</div>
          <Row gutter={16}>
            <Col xs={12} md={6}>
              <Form.Item name="tilesIn" label={t('line.tilesIn')} rules={[required]}
                extra={editable && waiting !== undefined ? t('line.waitingHint', { n: waiting.toLocaleString('en-IN') }) : undefined}>
                <NumberInput whole min={1} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="rejects" label={t('line.rejects')}
                rules={[{
                  validator: async (_, v?: number | null) => {
                    if (tilesIn && (v ?? 0) > tilesIn) throw new Error(t('press.rejectsTooMany'))
                  },
                }]}>
                <NumberInput whole />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <div className="entry-result">
                <div><span className="stat-label">{t('line.tilesOut')}</span><b>{out !== undefined ? out.toLocaleString('en-IN') : '–'}</b></div>
                <div><span className="stat-label">{t('line.sqmOut')}</span><b>{out !== undefined && sqmPerTile ? `${qty(out * sqmPerTile, 0)} m²` : '–'}</b></div>
                <div><span className="stat-label">{t('press.loss')}</span><b>{loss !== undefined ? `${loss.toFixed(1)} %` : '–'}</b></div>
                {entry?.gasPerSqm != null && (
                  <div><span className="stat-label">{t('line.gasPerSqm')}</span><b>{qty(entry.gasPerSqm, 2)}</b></div>
                )}
              </div>
            </Col>
          </Row>
        </FadeIn>

        <FadeIn delay={0.12} className="panel doc-panel">
          <div className="form-section">{t('press.readings')}</div>
          <Row gutter={16}>
            {isGlaze ? (
              <>
                <Col xs={12} md={4}>
                  <Form.Item name="engobeGpt" label={t('line.engobe')}>
                    <NumberInput suffix="g/tile" />
                  </Form.Item>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Item name="glazeGpt" label={t('line.glaze')}>
                    <NumberInput suffix="g/tile" />
                  </Form.Item>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Item name="glazeDensity" label={t('line.glazeDensity')}>
                    <NumberInput max={3000} suffix="g/L" />
                  </Form.Item>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Item name="inkLitres" label={t('line.ink')}>
                    <NumberInput suffix="L" />
                  </Form.Item>
                </Col>
              </>
            ) : isPolish ? (
              <Col xs={12} md={4}>
                <Form.Item name="powerKwh" label={t('finishing.power')}>
                  <NumberInput suffix="kWh" />
                </Form.Item>
              </Col>
            ) : (
              <>
                <Col xs={12} md={4}>
                  <Form.Item name="maxTemp" label={t('line.maxTemp')}>
                    <NumberInput max={1500} suffix="°C" />
                  </Form.Item>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Item name="cycleMin" label={t('line.cycle')}>
                    <NumberInput max={999} suffix="min" />
                  </Form.Item>
                </Col>
                <Col xs={12} md={4}>
                  <Form.Item name="gasScm" label={t('line.gas')}>
                    <NumberInput suffix="SCM" />
                  </Form.Item>
                </Col>
              </>
            )}
            <Col xs={24} md={isGlaze ? 8 : isPolish ? 20 : 12}>
              <Form.Item name="remarks" label={t('store.remarks')}>
                <Input.TextArea maxLength={500} autoSize={{ minRows: 1, maxRows: 4 }} />
              </Form.Item>
            </Col>
          </Row>
        </FadeIn>
      </Form>

      <DraftEditorDialogs editor={editor} no={entry?.entryNo} postTitle={t('line.postTitle')} postHint={t('line.postHint')}
        cancelText={t('line.cancelEntry')} cancelHint={t('line.cancelHint')} />
    </>
  )
}

import { useEffect, useMemo } from 'react'
import { Alert, Button, DatePicker, Form, Input, Select, Space } from 'antd'
import { ArrowRightOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import dayjs, { type Dayjs } from 'dayjs'
import PageHeader from '../../components/PageHeader'
import { FadeIn } from '../../components/motion'
import LineCell from '../../components/LineCell'
import NumberInput from '../../components/NumberInput'
import { useAuth } from '../../auth/AuthContext'
import { BREAKAGE_REASONS, type BreakageReason, type FgDocType, type FgStockRow } from '../../api/types'
import NoPlant from '../store/NoPlant'
import DocStatusTag from '../store/DocStatusTag'
import { qty, shortDate } from '../store/format'
import { DocumentPlaceholder, DocumentStatusAlerts, DraftEditorButtons, DraftEditorDialogs } from '../documents/DraftEditorParts'
import { useDraftEditor } from '../documents/useDraftEditor'
import {
  useCancelFgDocument, useDeleteFgDocument, useFgDesigns, useFgDocument, useFgGrades, useFgPillars, useFgStock,
  usePostFgDocument, useSaveFgDocument,
} from './fgApi'
import { FG_DOC_TYPES } from './fgDocTypes'

interface RowValues {
  fromStockId?: number
  pillarId?: number
  designId?: number
  batchCode?: string
  gradeId?: number
  shade?: string
  caliber?: string
  boxes?: number
  reason?: BreakageReason
  remarks?: string
}
interface FormValues {
  docDate: Dayjs
  remarks?: string
  lines: RowValues[]
}

/** Shade / caliber / batch as printed on the stickers - the server checks the same rule. */
const SHORT = /^[A-Z0-9][A-Z0-9./-]{0,9}$/
const BATCH = /^[A-Z0-9][A-Z0-9./-]{0,39}$/
const tidy = (v?: string) => v?.toUpperCase().replace(/\s+/g, '')

/** /fg/opening/new, /fg/breakage/12, /fg/regrading/3 ... - one editor, the type decides the row's fields. */
export default function FgDocumentPage({ type }: { type: FgDocType }) {
  const { id } = useParams()
  return <DocEditor key={id} type={type} docId={id && id !== 'new' ? Number(id) : undefined} />
}

function DocEditor({ type, docId }: { type: FgDocType; docId?: number }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { can, currentPlant } = useAuth()
  const base = FG_DOC_TYPES[type].path
  const isNew = docId === undefined

  const docQuery = useFgDocument(docId)
  const doc = docQuery.data
  const plantId = doc?.plantId ?? currentPlant?.id
  const editable = can('FG_ENTRY') && (isNew || doc?.status === 'DRAFT')
  const takesFrom = type !== 'OPENING'          // breakage and regrade take boxes from a stock row
  const putsTo = type !== 'BREAKAGE'            // opening and regrade put boxes at a pillar

  const stock = useFgStock(editable && takesFrom && plantId ? { plantId } : null)
  const pillars = useFgPillars(editable && putsTo ? plantId : undefined)
  const grades = useFgGrades(editable && putsTo)
  const designs = useFgDesigns(editable && type === 'OPENING')

  const [form] = Form.useForm<FormValues>()
  const rows = Form.useWatch('lines', form) as RowValues[] | undefined

  // Every stock row the document can take from: the plant's stock now, plus (on a saved document) its own rows.
  const stockRows = useMemo(() => {
    const map = new Map<number, FgStockRow>()
    for (const r of stock.data ?? []) map.set(r.id, r)
    for (const l of doc?.lines ?? []) if (l.from && !map.has(l.from.id)) map.set(l.from.id, l.from)
    return map
  }, [stock.data, doc])
  const stockOptions = useMemo(() => [...stockRows.values()].map((r) => ({
    value: r.id,
    label: `${r.designName} · ${r.gradeName} ${r.shade}/${r.caliber} · ${r.pillarCode} (${r.boxes.toLocaleString('en-IN')})`,
  })), [stockRows])

  useEffect(() => {
    if (doc) {
      form.setFieldsValue({
        docDate: dayjs(doc.docDate),
        remarks: doc.remarks,
        lines: doc.lines.map((l) => ({
          fromStockId: l.fromStockId, pillarId: l.pillarId, designId: l.designId, batchCode: l.batchCode, gradeId: l.gradeId,
          shade: l.shade, caliber: l.caliber, boxes: l.boxes, reason: l.reason, remarks: l.remarks,
        })),
      })
    }
  }, [doc, form])

  // New document: today, one empty row - or, from a batch's "Breakage / Regrade" button (?stock=), that batch.
  useEffect(() => {
    if (!isNew || form.getFieldValue('lines')?.length) return
    form.setFieldValue('docDate', dayjs())
    const fromUrl = Number(params.get('stock'))
    const source = fromUrl ? stockRows.get(fromUrl) : undefined
    if (fromUrl && takesFrom && !source) return       // wait for the stock list
    form.setFieldValue('lines', [source ? fromSource(source) : {}])
  }, [isNew, params, stockRows, takesFrom, form])

  /** A regrade row starts as a copy of where the boxes are, so only what changes needs choosing. */
  function fromSource(s: FgStockRow): RowValues {
    return type === 'REGRADE'
      ? { fromStockId: s.id, gradeId: s.gradeId, shade: s.shade, caliber: s.caliber, pillarId: s.pillarId }
      : { fromStockId: s.id }
  }

  const pillarOptions = (pillars.data ?? []).map((p) => ({ value: p.id, label: `${p.godownCode} · ${p.code}` }))
  for (const l of doc?.lines ?? []) {
    if (l.pillarId && !pillarOptions.some((o) => o.value === l.pillarId)) pillarOptions.push({ value: l.pillarId, label: `${l.godownCode} · ${l.pillarCode}` })
  }
  const gradeOptions = (grades.data ?? []).map((g) => ({ value: g.id, label: g.name }))
  for (const l of doc?.lines ?? []) {
    if (l.gradeId && !gradeOptions.some((o) => o.value === l.gradeId)) gradeOptions.push({ value: l.gradeId, label: l.gradeName ?? '' })
  }
  const designOptions = (designs.data ?? []).map((d) => ({ value: d.id, label: `${d.name} · ${d.code}` }))
  for (const l of doc?.lines ?? []) {
    if (l.designId && !designOptions.some((o) => o.value === l.designId)) designOptions.push({ value: l.designId, label: l.designName ?? '' })
  }
  const totalBoxes = (rows ?? []).reduce((s, r) => s + (r?.boxes ?? 0), 0)

  const editor = useDraftEditor({
    id: docId,
    base: base,
    form,
    current: doc,
    numberOf: (d) => d.docNo,
    toBody: (v) => ({
      plantId: plantId!,
      docType: type,
      docDate: v.docDate.format('YYYY-MM-DD'),
      remarks: v.remarks?.trim() || undefined,
      lines: v.lines.map((r) => ({ ...r, boxes: r.boxes!, remarks: r.remarks?.trim() || undefined })),
    }),
    save: useSaveFgDocument(),
    post: usePostFgDocument(),
    closeOnSaveError: true,
    remove: useDeleteFgDocument(),
    cancel: useCancelFgDocument(),
  })

  if (isNew && !currentPlant) return <NoPlant />
  if (docQuery.isLoading || (!isNew && !doc)) return <DocumentPlaceholder loading={docQuery.isLoading} base={base} />

  const required = { required: true, message: t('common.required') }
  const shortRules = [required, { pattern: SHORT, message: t('finishing.codeInvalid') }]
  const noPillars = editable && putsTo && pillars.data !== undefined && pillars.data.length === 0

  return (
    <>
      <PageHeader
        title={isNew ? t(`fg.doc.new.${type}`) : (doc!.docNo ?? t(`fg.doc.draft.${type}`))}
        subtitle={doc && (
          <Space size={10} wrap>
            <DocStatusTag status={doc.status} />
            <span>{shortDate(doc.docDate)} · {t('finishing.boxesN', { n: doc.boxes.toLocaleString('en-IN') })}</span>
          </Space>
        )}
        icon={FG_DOC_TYPES[type].icon}
        extra={(
          <DraftEditorButtons editor={editor} editable={editable} cancelText={t('fg.doc.cancel')}
            canCancel={doc?.status === 'POSTED' && can('FG_CANCEL')} />
        )}
      />

      <FadeIn delay={0.04}>
        {editable && <Alert className="doc-alert" type="info" showIcon title={t(`fg.doc.hint.${type}`)} />}
        {noPillars && <Alert className="doc-alert" type="warning" showIcon title={t('fg.noPillarsForPack')} />}
        <DocumentStatusAlerts doc={doc} />
      </FadeIn>

      <Form<FormValues> form={form} layout="vertical" disabled={!editable} className={editable ? undefined : 'doc-readonly'}>
        <FadeIn delay={0.08} className="panel doc-panel">
          <div className="fg-doc-head">
            <Form.Item name="docDate" label={t('fg.doc.date')} rules={[required]}>
              <DatePicker format="DD-MM-YYYY" style={{ width: 180 }} disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
            </Form.Item>
            <Form.Item name="remarks" label={t('store.remarks')} style={{ flex: 1 }}>
              <Input maxLength={500} />
            </Form.Item>
          </div>
        </FadeIn>

        <FadeIn delay={0.1} className="panel doc-panel">
          <div className="form-section">{t('finishing.boxesSection')}</div>
          <Form.List name="lines" rules={[{ validator: async (_, v?: RowValues[]) => { if (!v?.length) throw new Error(t('fg.doc.noRows')) } }]}>
            {(fields, { add, remove: removeRow }, { errors }) => (
              <>
                <div className={`doc-lines cols-fg-${type.toLowerCase()}`}>
                  <div className="doc-lines-head" aria-hidden>
                    <span>#</span>
                    {type === 'OPENING' && <>
                      <span>{t('fg.pillar')}</span><span>{t('fg.design')}</span><span>{t('fg.batch')}</span>
                      <span>{t('finishing.grade')}</span><span>{t('finishing.shade')}</span><span>{t('finishing.caliber')}</span>
                      <span>{t('finishing.boxes')}</span>
                    </>}
                    {type === 'BREAKAGE' && <>
                      <span>{t('fg.doc.from')}</span><span>{t('finishing.boxes')}</span><span>{t('fg.doc.reason')}</span><span>{t('store.remarks')}</span>
                    </>}
                    {type === 'REGRADE' && <>
                      <span>{t('fg.doc.from')}</span><span>{t('finishing.boxes')}</span><span />
                      <span>{t('finishing.grade')}</span><span>{t('finishing.shade')}</span><span>{t('finishing.caliber')}</span><span>{t('fg.pillar')}</span>
                    </>}
                    <span />
                  </div>

                  {fields.map((field, index) => {
                    const row = rows?.[index]
                    const source = row?.fromStockId ? stockRows.get(row.fromStockId) : undefined
                    const fromCell = (
                      <LineCell label={t('fg.doc.from')} className="span-2">
                        <Form.Item name={[field.name, 'fromStockId']} rules={[required]}>
                          <Select options={stockOptions} loading={stock.isLoading} showSearch={{ optionFilterProp: 'label' }}
                            popupMatchSelectWidth={false} aria-label={t('fg.doc.from')}
                            onChange={(id: number) => {
                              // regrade: start the "to" side as a copy of where the boxes are now
                              const s = stockRows.get(id)
                              if (s && type === 'REGRADE') form.setFieldValue(['lines', field.name], { ...form.getFieldValue(['lines', field.name]), ...fromSource(s) })
                            }} />
                        </Form.Item>
                        {source && editable && <div className="line-hint">{t('fg.doc.thereNow', { n: source.boxes.toLocaleString('en-IN'), batch: source.batchCode })}</div>}
                      </LineCell>
                    )
                    const boxesCell = (
                      <LineCell label={t('finishing.boxes')}>
                        <Form.Item name={[field.name, 'boxes']} rules={[required, {
                          validator: async (_, v?: number | null) => {
                            if (editable && source && v && v > source.boxes) throw new Error(t('fg.doc.tooMany', { n: source.boxes }))
                          },
                        }]}>
                          <NumberInput whole min={1} aria-label={t('finishing.boxes')} />
                        </Form.Item>
                      </LineCell>
                    )
                    const target = (
                      <>
                        <LineCell label={t('finishing.grade')}>
                          <Form.Item name={[field.name, 'gradeId']} rules={[required]}>
                            <Select options={gradeOptions} loading={grades.isLoading} aria-label={t('finishing.grade')} />
                          </Form.Item>
                        </LineCell>
                        <LineCell label={t('finishing.shade')}>
                          <Form.Item name={[field.name, 'shade']} rules={shortRules} normalize={tidy}>
                            <Input maxLength={10} aria-label={t('finishing.shade')} />
                          </Form.Item>
                        </LineCell>
                        <LineCell label={t('finishing.caliber')}>
                          <Form.Item name={[field.name, 'caliber']} rules={shortRules} normalize={tidy}>
                            <Input maxLength={10} aria-label={t('finishing.caliber')} />
                          </Form.Item>
                        </LineCell>
                      </>
                    )
                    const pillarCell = (
                      <LineCell label={t('fg.pillar')}>
                        <Form.Item name={[field.name, 'pillarId']} rules={[required]}>
                          <Select options={pillarOptions} loading={pillars.isLoading} showSearch={{ optionFilterProp: 'label' }}
                            aria-label={t('fg.pillar')} />
                        </Form.Item>
                      </LineCell>
                    )
                    return (
                      <div key={field.key} className="doc-line">
                        <span className="line-no">{index + 1}</span>
                        {type === 'OPENING' && (
                          <>
                            {pillarCell}
                            <LineCell label={t('fg.design')} className="span-2">
                              <Form.Item name={[field.name, 'designId']} rules={[required]}>
                                <Select options={designOptions} loading={designs.isLoading} showSearch={{ optionFilterProp: 'label' }}
                                  popupMatchSelectWidth={false} aria-label={t('fg.design')} />
                              </Form.Item>
                            </LineCell>
                            <LineCell label={t('fg.batch')}>
                              <Form.Item name={[field.name, 'batchCode']} rules={[required, { pattern: BATCH, message: t('finishing.codeInvalid') }]} normalize={tidy}>
                                <Input maxLength={40} aria-label={t('fg.batch')} />
                              </Form.Item>
                            </LineCell>
                            {target}
                            {boxesCell}
                          </>
                        )}
                        {type === 'BREAKAGE' && (
                          <>
                            {fromCell}
                            {boxesCell}
                            <LineCell label={t('fg.doc.reason')}>
                              <Form.Item name={[field.name, 'reason']} rules={[required]}>
                                <Select options={BREAKAGE_REASONS.map((r) => ({ value: r, label: t(`fg.doc.reasons.${r}`) }))} aria-label={t('fg.doc.reason')} />
                              </Form.Item>
                            </LineCell>
                            <LineCell label={t('store.remarks')}>
                              <Form.Item name={[field.name, 'remarks']}>
                                <Input maxLength={255} aria-label={t('store.remarks')} />
                              </Form.Item>
                            </LineCell>
                          </>
                        )}
                        {type === 'REGRADE' && (
                          <>
                            {fromCell}
                            {boxesCell}
                            <span className="line-arrow" aria-hidden><ArrowRightOutlined /></span>
                            {target}
                            {pillarCell}
                          </>
                        )}
                        <div className="line-remove">
                          {editable && fields.length > 1 && (
                            <Button type="text" danger icon={<MinusCircleOutlined />} aria-label={t('common.delete')} onClick={() => removeRow(field.name)} />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <Form.ErrorList errors={errors} />
                {editable && (
                  <Button type="dashed" block icon={<PlusOutlined />}
                    onClick={() => {
                      // opening stock is entered pillar by pillar: a new row starts at the same pillar and design
                      const last = rows?.[rows.length - 1]
                      add(type === 'OPENING' ? { pillarId: last?.pillarId, designId: last?.designId } : {})
                    }}>
                    {t('finishing.addRow')}
                  </Button>
                )}
              </>
            )}
          </Form.List>
          <div className="doc-total">
            <span className="stat-label">{t('finishing.boxes')}</span>
            <span className="doc-total-value">{totalBoxes.toLocaleString('en-IN')}</span>
            {doc && doc.lines.some((l) => l.sqm != null) && (
              <span className="cell-sub">{qty(doc.lines.reduce((s, l) => s + (l.sqm ?? 0), 0), 0)} m²</span>
            )}
          </div>
        </FadeIn>
      </Form>

      <DraftEditorDialogs editor={editor} no={doc?.docNo} postTitle={t('fg.doc.postTitle')} postHint={t(`fg.doc.postHint.${type}`)}
        cancelText={t('fg.doc.cancel')} cancelHint={t('fg.doc.cancelHint')} />
    </>
  )
}

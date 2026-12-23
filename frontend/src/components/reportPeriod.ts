import dayjs from 'dayjs'

/** The periods a report can cover, all of them ending today. */
export type ReportPeriod = 'today' | 'week' | 'month30' | 'thisMonth' | 'quarter'

export function rangeOf(period: ReportPeriod) {
  const today = dayjs()
  const from = {
    today,
    week: today.subtract(6, 'day'),
    month30: today.subtract(29, 'day'),
    thisMonth: today.startOf('month'),
    quarter: today.subtract(89, 'day'),
  }[period]
  return { from: from.format('YYYY-MM-DD'), to: today.format('YYYY-MM-DD'), days: today.diff(from, 'day') + 1 }
}

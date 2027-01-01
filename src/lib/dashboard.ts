import { fetchComplete } from './complete-read'
import { getFinancialYearStartYear } from './financialYear'
import { dateValue, formatDateValue, monthBounds } from './productionReporting'
import { productionTons } from './productionWeight'
import { supabase } from './supabase'
import { isVisibleForDemoMode } from './permissions'

export type Period = 'today' | 'month' | 'lastMonth' | 'financialYear' | 'custom'
export type DateRange = { from: string; to: string }
export type Metric = 'mt' | 'bags' | 'amount'
export type Totals = Record<Metric, number>

export type DispatchRow = {
  id: number | string
  dispatch_date: string
  factory: string | null
  quantity: number | string | null
  dispatch_bags: number | string | null
  bag_name?: string | null
  customer_name?: string | null
  invoice_number?: string | null
  sales_amount?: number | string | null
  transporter_name?: string | null
  lr_transport?: string | null
  total_freight?: number | string | null
  vasuli?: number | string | null
  loading_amount?: number | string | null
  loading_pending?: boolean | null
}

export type SalesAdjustment = {
  adjustment_date: string
  invoice_number?: string | null
  factory?: string | null
  customer_name?: string | null
  adjustment_type: string
  amount?: number | string | null
}

export type StockRow = {
  factory: string
  month: number | string
  year: number | string
  empty_stock: number
  finished_stock: number
}

export type ChartRow = Totals & {
  label: string
  href?: string
  selected?: boolean
  future?: boolean
  inProgress?: boolean
  dispatch?: Totals & { href?: string }
}

export function dashboardRange(period: Period, custom: DateRange, now = new Date()): DateRange {
  if (period === 'custom') return custom
  if (period === 'lastMonth') return monthBounds(-1, now)
  const today = formatDateValue(now)
  if (period === 'today') return { from: today, to: today }
  if (period === 'financialYear') return { from: financialYearRange(now).from, to: today }
  return { from: monthBounds(0, now).from, to: today }
}

export function financialYearRange(date: Date) {
  const year = getFinancialYearStartYear(date)
  return { from: `${year}-04-01`, to: `${year + 1}-03-31` }
}

export function previousPeriod(period: Period, now = new Date()) {
  if (period === 'today') {
    const yesterday = formatDateValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
    return { from: yesterday, to: yesterday, label: 'vs yesterday' }
  }
  if (period === 'lastMonth') return { ...monthBounds(-2, now), label: 'vs prior month' }
  if (period !== 'month') return undefined
  const lastMonth = monthBounds(-1, now)
  const endDay = Math.min(now.getDate(), Number(lastMonth.to.slice(8)))
  if (endDay !== now.getDate()) return undefined
  return { from: lastMonth.from, to: lastMonth.from.slice(0, 8) + String(endDay).padStart(2, '0'), label: 'vs same days last month' }
}

export function inRange(value: string, range: DateRange) {
  const date = dateValue(value)
  return Boolean(date && (!range.from || date >= range.from) && (!range.to || date <= range.to))
}

export function overlaps(left: DateRange, right: DateRange) {
  return (!left.to || !right.from || left.to >= right.from) &&
    (!left.from || !right.to || left.from <= right.to)
}

export function totals<T>(rows: T[], getValues: (row: T) => Totals) {
  const result = { mt: 0, bags: 0, amount: 0 }
  for (const row of rows) {
    const values = getValues(row)
    result.mt += values.mt
    result.bags += values.bags
    result.amount += values.amount
  }
  return result
}

export function productionValues(row: Parameters<typeof productionTons>[0] & { amount?: number | string | null }) {
  return { mt: productionTons(row), bags: Number(row.quantity || 0), amount: Number(row.amount || 0) }
}

export function dispatchValues(row: DispatchRow) {
  return { mt: Number(row.quantity || 0), bags: Number(row.dispatch_bags || 0), amount: Number(row.sales_amount || 0) }
}

export function groupTotals<T>(
  rows: T[],
  group: (row: T) => string,
  getValues: (row: T) => Totals,
) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const key = group(row)
    const items = groups.get(key)
    if (items) items.push(row)
    else groups.set(key, [row])
  }
  return [...groups].map(([label, items]) => ({ label, ...totals(items, getValues) }))
}

export function reportLink(
  route: '/reports' | '/dispatch-reports',
  range: DateRange,
  filters: Record<string, string> = {},
) {
  const params = new URLSearchParams({ period: 'custom', ...range, ...filters })
  for (const [key, value] of Object.entries({ ...range, ...filters })) {
    if (!value) params.delete(key)
  }
  return params.size ? `${route}?${params}` : route
}

export function readReportLinkFilters() {
  // Called from the report's initial loading effect, after the browser URL is available.
  return new URLSearchParams(window.location.search)
}

export function adjustmentsForFactory<T extends { invoice_number?: string | null; factory?: string | null }>(
  rows: T[],
  dispatch: { invoice_number?: string | null }[],
  factory: string,
) {
  if (!factory) return rows
  const invoices = new Set(dispatch.map(row => row.invoice_number).filter(Boolean))
  return rows.filter(row => row.factory ? row.factory === factory : invoices.has(row.invoice_number))
}

export async function fetchDispatchRows(factory: string, role: string, fullDetails = false, signal?: AbortSignal) {
  const rows = await fetchComplete<DispatchRow>(() => {
    const table = supabase.from('dispatch_entries')
    const selection = fullDetails ? table.select('*', { count: 'exact' })
      : table.select('id,dispatch_date,factory,quantity,dispatch_bags,bag_name', { count: 'exact' })
    const query = selection.order('dispatch_date', { ascending: false }).order('id')
    return factory ? query.eq('factory', factory) : query
  }, row => row.id, signal)
  return rows.filter(row => isVisibleForDemoMode(row, role))
}

export async function fetchSalesAdjustments(role: string, signal?: AbortSignal) {
  const rows = await fetchComplete<SalesAdjustment & { id: string | number }>(() => supabase.from('sales_adjustments')
    .select('id,adjustment_date,invoice_number,factory,customer_name,adjustment_type,amount', { count: 'exact' })
    .order('id'),
  row => row.id, signal)
  return rows.filter(row => isVisibleForDemoMode(row, role))
}

export function fetchStockSnapshots(factory: string, signal?: AbortSignal) {
  return fetchComplete<StockRow & { bag_name: string }>(() => {
    const query = supabase.from('inventory_closing')
      .select('factory,month,year,bag_name,empty_stock,finished_stock', { count: 'exact' })
      .order('year', { ascending: false }).order('month', { ascending: false }).order('factory').order('bag_name')
    return factory ? query.eq('factory', factory) : query
  }, row => JSON.stringify([row.year, row.month, row.factory, row.bag_name]), signal)
}

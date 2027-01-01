import { formatBags, formatCurrency, formatDateDisplay, formatMT } from './formatters'
import { productionTons } from './productionWeight'

type Row = Record<string, unknown> & { id: string | number }
const label = (value: unknown) => String(value ?? '')
const money = (value: unknown) => formatCurrency(Number(value || 0))
const bags = (value: unknown) => formatBags(Number(value || 0))

export function productionRecord(row: Row) {
  return {
    key: row.id,
    title: label(row.bag_name) || 'Production entry',
    meta: [formatDateDisplay(label(row.production_date)), row.labour_name, row.machine].filter(Boolean).join(' · '),
    primary: [
      ['Bags', bags(row.quantity)],
      ['Goods produced', formatMT(productionTons({ quantity: Number(row.quantity || 0), bag_type: label(row.bag_type) }))],
      ['Amount', money(row.amount)],
    ] as [string, string][],
    details: [
      ['Factory', label(row.factory)], ['Shift', label(row.shift)], ['Mesh', label(row.mesh)],
      ['Bag type', label(row.bag_type)], ['Rate', money(row.rate)],
    ] as [string, string][],
  }
}

export function dispatchRecord(row: Row) {
  return {
    key: row.id,
    title: label(row.customer_name) || 'Dispatch entry',
    meta: [formatDateDisplay(label(row.dispatch_date)), row.invoice_number, row.factory].filter(Boolean).join(' · '),
    primary: [['Quantity', formatMT(Number(row.quantity || 0))], ['Bags dispatched', bags(row.dispatch_bags)], ['Sales', money(row.sales_amount)]] as [string, string][],
    details: [
      ['Bag name', label(row.bag_name)], ['Bag type', label(row.bag_type)], ['Mesh', label(row.mesh)],
      ['Sales rate', money(row.sales_rate)], ['Transporter name', label(row.transporter_name)], ['LR Transport', label(row.lr_transport)], ['Vehicle', label(row.vehicle_no)],
      ['LR number', label(row.lr_number)], ['Freight type', label(row.freight_type)], ['LR freight', money(row.lr_freight)],
      ['Freight per MT', money(row.freight_pmt)], ['Total freight', money(row.total_freight)],
      ['Loading amount', money(row.loading_amount)], ['Loading status', row.loading_pending ? 'Pending' : 'Cleared'],
      ['Vasuli', money(row.vasuli)], ['Remarks', label(row.remarks)],
    ] as [string, string][],
  }
}

export function adjustmentRecord(row: Row) {
  return {
    key: row.id,
    title: label(row.customer_name) || 'Sales adjustment',
    meta: [formatDateDisplay(label(row.adjustment_date)), row.invoice_number].filter(Boolean).join(' · '),
    primary: [['Type', label(row.adjustment_type)], ['Amount', money(row.amount)]] as [string, string][],
    details: [['Note number', label(row.note_number)], ['Reason', label(row.reason)], ['Remarks', label(row.remarks)]] as [string, string][],
  }
}

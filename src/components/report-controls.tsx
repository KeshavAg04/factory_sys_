'use client'

import { ChevronDown, Download } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FormField } from './erp-ui'
import { monthBounds } from '@/lib/productionReporting'
import { formatDateDisplay } from '@/lib/formatters'

export type ReportMode = 'detailed' | 'summary'
export type ReportPeriod = 'month' | 'lastMonth' | 'custom'

const subscribeToBrowser = () => () => {}
const isBrowser = () => true
const isServer = () => false

export function ReportModeSwitch({ mode, onChange }: { mode: ReportMode; onChange: (mode: ReportMode) => void }) {
  return <div className="dashboard-segmented" role="group" aria-label="Report view">
    <button type="button" aria-pressed={mode === 'detailed'} onClick={() => onChange('detailed')}>Detailed</button>
    <button type="button" aria-pressed={mode === 'summary'} onClick={() => onChange('summary')}>Summary</button>
  </div>
}

export function ReportSelect({ label, value, onChange, options, all, disabled }: {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  all: string
  disabled?: boolean
}) {
  return <FormField label={label}>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      <option value="">{all}</option>
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </FormField>
}

export function ReportFilters({ children, advanced, revealAdvanced = false, onReset }: {
  children: ReactNode
  advanced?: ReactNode
  revealAdvanced?: boolean
  onReset?: () => void
}) {
  return <section className="erp-filter-panel" aria-label="Report filters">
    <div className="erp-report-filter-grid">{children}</div>
    {advanced && <details className="erp-more-filters" open={revealAdvanced || undefined}>
      <summary>More filters {revealAdvanced && <span className="erp-filter-active">Active</span>} <ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="erp-report-filter-grid">{advanced}</div>
    </details>}
    {onReset && <button type="button" className="erp-reset-filters" onClick={onReset}>Reset filters</button>}
  </section>
}

export function ReportDates({ period, onPeriod, from, to, onFrom, onTo }: {
  period: ReportPeriod
  onPeriod: (period: ReportPeriod) => void
  from: string
  to: string
  onFrom: (from: string) => void
  onTo: (to: string) => void
}) {
  // These dates depend on the browser's local calendar, which may differ at build time.
  const hydrated = useSyncExternalStore(subscribeToBrowser, isBrowser, isServer)
  const range = monthBounds(period === 'lastMonth' ? -1 : 0)
  return <>
    <FormField label="Date period">
      <select value={period} onChange={event => onPeriod(event.target.value as ReportPeriod)}>
        <option value="month">This month</option>
        <option value="lastMonth">Last month</option>
        <option value="custom">Custom range</option>
      </select>
    </FormField>
    {period === 'custom'
      ? <DateRangeFields from={from} to={to} onFrom={onFrom} onTo={onTo} />
      : <p className="erp-effective-dates">Full calendar month{hydrated && ` · ${formatDateDisplay(range.from)} to ${formatDateDisplay(range.to)}`}</p>}
  </>
}

export function DateRangeFields({ from, to, onFrom, onTo }: {
  from: string; to: string; onFrom: (date: string) => void; onTo: (date: string) => void
}) {
  const reversed = Boolean(from && to && from > to)
  return <div className="erp-date-range">
    <FormField label="From"><input type="date" value={from} max={to || undefined} onChange={event => onFrom(event.target.value)} aria-invalid={reversed} /></FormField>
    <FormField label="To"><input type="date" value={to} min={from || undefined} onChange={event => onTo(event.target.value)} aria-invalid={reversed} /></FormField>
    {reversed && <p className="erp-date-invalid" role="alert">Enter an end date on or after the start date.</p>}
  </div>
}

export function ExcelButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button className="erp-btn-primary erp-export" type="button" disabled={disabled} onClick={onClick}><Download size={17} aria-hidden="true" /> Export Excel</button>
}

export function ReportReadFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="dashboard-notice" role="alert">
    {message} <button type="button" className="erp-btn-secondary" onClick={onRetry}>Try again</button>
  </div>
}

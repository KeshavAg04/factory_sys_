'use client'

import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { EmptyState } from './erp-ui'

export type MobileRecord = {
  key: string | number
  title: ReactNode
  meta?: ReactNode
  primary: [string, ReactNode][]
  details?: [string, ReactNode][]
  actions?: ReactNode
}

const compactResults = '(max-width: 900px)'
const isCompact = () => window.matchMedia(compactResults).matches
const isServerCompact = () => false
function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(compactResults)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function Facts({ fields }: { fields: [string, ReactNode][] }) {
  return <dl className="erp-record-facts">{fields.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>
  ))}</dl>
}

export function RecordResults({ records, children, label, controls, count, loading = false, unavailable = false }: {
  records: MobileRecord[]
  children: ReactNode | (() => ReactNode)
  label: string
  controls?: ReactNode
  count?: number
  loading?: boolean
  unavailable?: boolean
}) {
  const [table, setTable] = useState(false)
  const compact = useSyncExternalStore(subscribeToViewport, isCompact, isServerCompact)
  const expanded = useRef(new Set<MobileRecord['key']>())
  const showCards = compact && !table
  return <section className="erp-record-results" aria-label={label} data-table={table} aria-busy={loading || undefined}>
    <div className="erp-results-heading">
      <h2>{label} {!loading && !unavailable && <span>{(count ?? records.length).toLocaleString('en-IN')}</span>}</h2>
      <div className="erp-results-actions">
        {controls}
        {records.length > 0 && <button type="button" className="erp-btn-secondary erp-table-toggle" aria-pressed={table} onClick={() => setTable(value => !value)}>
          {table ? 'Record View' : 'Full Table View'}
        </button>}
      </div>
    </div>
    {loading && <p className="erp-results-loading" role="status">Loading records…</p>}
    {!loading && !unavailable && (records.length === 0 ? <EmptyState title="No matching records" description="Try a different date period or clear a filter." /> : showCards ? (
      <div className="erp-record-cards">{records.map(record => <article className="erp-record" key={record.key}>
        <h3>{record.title}</h3>
        {record.meta && <p className="erp-record-meta">{record.meta}</p>}
        <Facts fields={record.primary} />
        {record.details && <details ref={element => {
          if (element && expanded.current.has(record.key)) element.open = true
        }} onToggle={event => {
          if (event.currentTarget.open) expanded.current.add(record.key)
          else expanded.current.delete(record.key)
        }}>
          <summary>View Details</summary>
          <Facts fields={record.details} />
        </details>}
        {record.actions && <div className="erp-record-actions">{record.actions}</div>}
      </article>)}</div>
    ) : (
      <div className="erp-full-table">
        <p className="erp-scroll-hint">Scroll the table horizontally to see all columns.</p>
        {typeof children === 'function' ? children() : children}
      </div>
    ))}
  </section>
}

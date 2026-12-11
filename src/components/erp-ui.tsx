import type {
  ReactNode,
} from 'react'

type CardTone =
  'slate' |
  'blue' |
  'emerald' |
  'amber' |
  'rose'

function cx(
  ...classes: Array<string | false | null | undefined>
) {
  return classes.filter(Boolean).join(' ')
}

export function PageShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cx('erp-page', className)}>
      {children}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="erp-page-header">
      <div>
        {eyebrow && (
          <p className="erp-eyebrow">
            {eyebrow}
          </p>
        )}

        <h1 className="erp-page-title">
          {title}
        </h1>
        {description && <p className="erp-page-description">{description}</p>}
      </div>

      {actions && (
        <div className="erp-page-actions">
          {actions}
        </div>
      )}
    </div>
  )
}

export function SurfaceCard({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('erp-surface-card', className)}>
      {children}
    </section>
  )
}

export function FilterPanel({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('erp-filter-panel', className)}>
      {children}
    </section>
  )
}

export function FormSection({
  title,
  children,
  className,
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('erp-form-section', className)}>
      {title && (
        <h2 className="erp-section-title">
          {title}
        </h2>
      )}

      {children}
    </section>
  )
}

export function FormField({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cx('erp-form-field', className)}>
      <span>
        {label}
      </span>

      {children}
    </label>
  )
}

export function StatCard({
  label,
  value,
  unit,
  support,
  icon,
  tone = 'slate',
}: {
  label: string
  value: ReactNode
  unit?: string
  support?: ReactNode
  icon?: ReactNode
  tone?: CardTone
}) {
  return (
    <article className={`erp-stat-card erp-stat-${tone}`}>
      <div className="erp-stat-heading">
        {icon && <div className="erp-stat-icon" aria-hidden="true">{icon}</div>}
        <p className="erp-stat-label">{label}</p>
      </div>
      <div className="erp-stat-value">{value}{unit && <span>{unit}</span>}</div>

      {support && (
        <p className="erp-stat-support">
          {support}
        </p>
      )}
    </article>
  )
}

export function EmptyState({
  title = 'No data found',
  description = 'Try changing the filters or adding new entries.',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="erp-empty-state">
      <p className="font-semibold text-slate-800">
        {title}
      </p>

      <p className="text-sm text-slate-500">
        {description}
      </p>
    </div>
  )
}

export type TotalsStatus = 'loading' | 'ready' | 'unavailable'

export function MetricStrip({ items, label = 'Report totals', status = 'ready', className }: {
  items: { label: string; value: ReactNode; support?: ReactNode }[]
  label?: string
  status?: TotalsStatus
  className?: string
}) {
  return <dl className={className ? `erp-metric-strip ${className}` : 'erp-metric-strip'} aria-label={status === 'loading' ? `${label} loading` : label} aria-busy={status === 'loading' || undefined}>
    {items.map(item => <div key={item.label}>
      <dt>{item.label}</dt><dd className="erp-numeral">{status === 'ready' ? item.value : status === 'loading'
        ? <><span className="erp-metric-placeholder" aria-hidden="true" /><span className="sr-only">Loading</span></> : '—'}</dd>
      {status === 'ready' && item.support && <dd className="erp-metric-support">{item.support}</dd>}
    </div>)}
  </dl>
}

export function BusinessSummary({ title, value, support, secondary, dispatch = false }: {
  title: string; value: ReactNode; support?: ReactNode
  secondary: { label: string; value: ReactNode; support?: ReactNode }[]
  dispatch?: boolean
}) {
  return <section className="erp-business-summary" data-dispatch={dispatch}>
    <div className="erp-business-lead">
      <h2>{title}</h2>
      <p className="erp-numeral">{value}</p>
      {support}
    </div>
    <MetricStrip items={secondary} label={`${title} supporting totals`} />
  </section>
}

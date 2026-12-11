'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowUpRight, ChartNoAxesColumnIncreasing, ChevronDown } from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { type ChartRow, type Metric } from '@/lib/dashboard'
import { formatBags, formatCurrency, formatMT, formatNumber } from '@/lib/formatters'
import { EmptyState } from './erp-ui'

const blue = '#2563eb'
const blueLight = '#b6d3ff'
const teal = '#0d9488'
const metricLabels = { mt: 'MT', bags: 'Bags', amount: 'Amount' }
const axisStyle = { fill: '#475569', fontSize: 12 }
const initialChartSize = { width: 280, height: 240 }
const tooltipStyle = { border: '1px solid #e2e8f0', borderRadius: 12, boxShadow: '0 5px 20px #0f234713' }
const formatMetric = (value: number, metric: Metric) =>
  metric === 'mt' ? formatMT(value) : metric === 'bags' ? `${formatBags(value)} bags` : formatCurrency(value)
const touchQuery = '(hover: none) and (pointer: coarse)'
function subscribeToPointer(callback: () => void) {
  const media = window.matchMedia(touchQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const isTouch = () => window.matchMedia(touchQuery).matches
const serverHasTouch = () => false

export function ChartCard({ title, subtitle, icon, controls, href, children, wide, dispatch }: {
  title: string
  subtitle?: string
  icon: ReactNode
  controls?: ReactNode
  href?: string
  children: ReactNode
  wide?: boolean
  dispatch?: boolean
}) {
  return (
    <article className="dashboard-card" data-wide={wide || undefined} data-dispatch={dispatch || undefined}>
      <div className="dashboard-card-header">
        <div className="dashboard-card-title">
          <span className="dashboard-chart-icon">{icon}</span>
          <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
        </div>
        {controls && <div className="dashboard-card-controls">{controls}</div>}
      </div>
      {children}
      {href && <Link href={href} className="dashboard-chart-link">View report <ArrowUpRight size={15} aria-hidden="true" /></Link>}
    </article>
  )
}

function MetricSwitch({ metric, choices, onChange }: {
  metric: Metric
  choices: Metric[]
  onChange: (metric: Metric) => void
}) {
  return (
    <div role="group" aria-label="Chart metric" className="dashboard-segmented">
      {choices.map(value => (
        <button key={value} type="button" aria-pressed={metric === value} onClick={() => onChange(value)}>
          {metricLabels[value]}
        </button>
      ))}
    </div>
  )
}

function ExactValues({ rows, metric, comparison, shares }: {
  rows: ChartRow[]
  metric: Metric
  comparison?: boolean
  shares?: boolean
}) {
  const total = rows.reduce((sum, row) => sum + row[metric], 0)
  return (
    <details className="dashboard-exact">
      <summary>Data breakdown <ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="erp-table-scroll">
        <table>
          <thead><tr>
            <th scope="col">Category</th>
            {comparison
              ? <><th scope="col" className="text-right">Production</th><th scope="col" className="text-right">Dispatch</th></>
              : <th scope="col" className="text-right">{metricLabels[metric]}</th>}
            {shares && <th scope="col" className="text-right">Share</th>}
          </tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.label}>
                <th scope="row">
                  {!comparison && row.href ? <Link href={row.href}>{row.label}</Link> : row.label}
                  {row.inProgress && <small className="dashboard-month-status"> In progress</small>}
                </th>
                <td className="text-right">{comparison && row.href
                  ? <Link href={row.href} aria-label={`Production records for ${row.label}`}>{formatMetric(row[metric], metric)}</Link>
                  : formatMetric(row[metric], metric)}</td>
                {comparison && <td className="text-right">{row.dispatch?.href
                  ? <Link href={row.dispatch.href} aria-label={`Dispatch records for ${row.label}`}>{formatMetric(row.dispatch[metric], metric)}</Link>
                  : formatMetric(row.dispatch?.[metric] ?? 0, metric)}</td>}
                {shares && <td className="text-right">{total > 0 ? `${(row[metric] / total * 100).toFixed(1)}%` : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function TrendChart({
  title, subtitle, monthly, daily, mode = 'bars', href, icon, hasData, resetKey = '',
}: {
  title: string
  subtitle: string
  monthly: ChartRow[]
  daily?: ChartRow[]
  mode?: 'bars' | 'area' | 'comparison'
  href?: string
  icon: ReactNode
  hasData: boolean
  resetKey?: string
}) {
  const router = useRouter()
  const touch = useSyncExternalStore(subscribeToPointer, isTouch, serverHasTouch)
  const [metric, setMetric] = useState<Metric>('mt')
  const [showDaily, setShowDaily] = useState(false)
  const graph = useRef<HTMLDivElement>(null)
  const useDaily = showDaily && Boolean(daily?.length)
  const rows = useDaily ? daily! : monthly
  const scope = `${resetKey}:${metric}:${useDaily}`
  const [selection, setSelection] = useState<{ scope: string; label: string }>()
  const [dismissed, setDismissed] = useState(false)
  const selected = selection?.scope === scope ? rows.find(row => row.label === selection.label) : undefined
  useEffect(() => {
    const dismiss = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !graph.current?.contains(event.target as Node)) {
        setSelection(undefined)
        setDismissed(true)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [])
  const total = rows.reduce((sum, row) => sum + row[metric], 0)
  const dispatchTotal = rows.reduce((sum, row) => sum + (row.dispatch?.[metric] || 0), 0)
  const comparison = mode === 'comparison'
  const incomplete = rows.find(row => row.inProgress)
  const tickLabel = (label: string) => label === incomplete?.label ? `${label}*` : label
  const data = rows.map(row => ({
    ...row,
    value: row.future && !row[metric] ? null : row[metric],
    dispatchValue: row.future && !row.dispatch?.[metric] ? null : row.dispatch?.[metric] || 0,
  }))
  const visit = (label?: string | number, series?: 'production' | 'dispatch') => {
    const row = rows.find(row => row.label === label)
    if (touch && row && (!row.future || row[metric] || row.dispatch?.[metric])) {
      setSelection({ scope, label: row.label })
    } else if (!touch) {
      const destination = series === 'dispatch' ? row?.dispatch?.href : row?.href
      if (destination) router.push(destination)
    }
  }
  const xAxis = <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={8} tickFormatter={tickLabel} />
  const yAxis = <YAxis width={48} tick={axisStyle} tickLine={false} axisLine={false} tickFormatter={number => formatNumber(number, { notation: 'compact' })} />
  const tooltip = <Tooltip trigger={touch ? 'click' : 'hover'} active={touch || dismissed ? false : undefined}
    contentStyle={tooltipStyle} cursor={touch ? false : { fill: '#e2edff' }} formatter={value => formatMetric(Number(value), metric)}
    labelFormatter={label => label === incomplete?.label ? `${label} · In progress` : label} />
  const grid = <CartesianGrid stroke="#e8eef6" vertical={false} />

  return (
    <ChartCard title={title} subtitle={useDaily ? 'Daily values for the selected dates' : subtitle} icon={icon} href={href} dispatch={mode === 'area'} controls={<>
      {daily && daily.length > 0 && (
        <button type="button" className="dashboard-granularity" onClick={() => setShowDaily(!useDaily)}>
          {useDaily ? 'Show months' : 'Show days'}
        </button>
      )}
      <MetricSwitch metric={metric} choices={['mt', 'bags']} onChange={setMetric} />
    </>}>
      {hasData ? (
        <>
          {comparison ? <ul className="dashboard-series" aria-label="Financial-year chart series and totals">
            <li><span aria-hidden="true" /> Production <strong>{formatMetric(total, metric)}</strong></li>
            <li><span aria-hidden="true" /> Dispatch <strong>{formatMetric(dispatchTotal, metric)}</strong></li>
          </ul> : <p className="dashboard-chart-total">
            <strong>{formatMetric(total, metric)}</strong> {useDaily ? 'in selected dates' : 'financial-year total'}
          </p>}
          <div ref={graph} onPointerMove={() => { if (!touch && dismissed) setDismissed(false) }}>
            {selected && <div className="erp-chart-selection" aria-live="polite">
              <span><strong>{selected.label}{selected.inProgress ? ' · In progress' : ''}</strong> {formatMetric(selected[metric], metric)}
                {comparison && ` / ${formatMetric(selected.dispatch?.[metric] ?? 0, metric)} dispatched`}</span>
              {selected.href && <Link href={selected.href}>{comparison ? 'Production records' : 'View records'}</Link>}
              {comparison && selected.dispatch?.href && <Link href={selected.dispatch.href}>Dispatch records</Link>}
              <button type="button" onClick={() => setSelection(undefined)}>Dismiss</button>
            </div>}
            <div className="dashboard-trend">
            <ResponsiveContainer key={scope} width="100%" height="100%" minWidth={0} initialDimension={initialChartSize}>
              {mode === 'area' ? (
                <AreaChart data={data} onClick={event => visit(event?.activeLabel)}>
                  <defs><linearGradient id="dispatch-area-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={teal} stopOpacity={0.15} />
                    <stop offset="100%" stopColor={teal} stopOpacity={0.02} />
                  </linearGradient></defs>
                  {grid}{xAxis}{yAxis}{tooltip}
                  <Area type="monotone" dataKey="value" name="Dispatch" stroke={teal} strokeWidth={2.5}
                    fill="url(#dispatch-area-fill)" isAnimationActive={false}
                    dot={({ cx, cy, payload }) => payload.value === null
                      ? <g key={payload.label} />
                      : <circle key={payload.label} cx={cx} cy={cy} r={payload.selected ? 4.5 : 2.7}
                          stroke={teal} strokeWidth={2} fill={payload.selected ? teal : 'white'} />}
                  />
                </AreaChart>
              ) : (
                <BarChart data={data} onClick={event => visit(event?.activeLabel)} barGap={4}>
                  {grid}{xAxis}{yAxis}{tooltip}
                  <Bar dataKey="value" name="Production" fill={blue} radius={[5, 5, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                    {!comparison && data.map(row => <Cell key={row.label} fill={row.selected ? blue : blueLight} />)}
                  </Bar>
                  {comparison && <Bar dataKey="dispatchValue" name="Dispatch" fill={teal} radius={[5, 5, 0, 0]} maxBarSize={44} isAnimationActive={false}
                    onClick={(bar, _, event) => { event.stopPropagation(); visit(bar.payload?.label, 'dispatch') }} />}
                </BarChart>
              )}
            </ResponsiveContainer>
            </div>
          </div>
          {incomplete && <p className="dashboard-month-status">* {incomplete.label} in progress. Monthly totals include saved future-dated records.</p>}
          <ExactValues rows={rows} metric={metric} comparison={comparison} />
        </>
      ) : <EmptyState title="No records in this period" description="Choose a different date range or factory." />}
    </ChartCard>
  )
}

export function RankingChart({ title, subtitle, rows, icon, href, allowAmount = false, shares = false, dispatch = false, allowExpand = true, wide }: {
  title: string
  subtitle: string
  rows: ChartRow[]
  icon?: ReactNode
  href?: string
  allowAmount?: boolean
  shares?: boolean
  dispatch?: boolean
  allowExpand?: boolean
  wide?: boolean
}) {
  const [metric, setMetric] = useState<Metric>('mt')
  const [all, setAll] = useState(false)
  const sorted = [...rows].sort((a, b) => b[metric] - a[metric] || a.label.localeCompare(b.label))
  const visible = all ? sorted : sorted.slice(0, 5)
  const total = rows.reduce((sum, row) => sum + row[metric], 0)
  const maximum = Math.max(1, ...visible.map(row => Math.abs(row[metric])))

  return (
    <ChartCard title={title} subtitle={subtitle} icon={icon ?? <ChartNoAxesColumnIncreasing size={21} />} href={href} wide={wide} dispatch={dispatch}
      controls={<MetricSwitch metric={metric} choices={allowAmount ? ['mt', 'bags', 'amount'] : ['mt', 'bags']} onChange={setMetric} />}>
      {rows.length ? (
        <>
          {shares && <p className="dashboard-chart-total"><strong>{formatMetric(total, metric)}</strong> in selected dates</p>}
          <ul className="erp-ranking" data-dispatch={dispatch}>
            {visible.map(row => <li key={row.label}>
              {row.href ? <Link href={row.href}>{row.label}</Link> : <span>{row.label}</span>}
              <strong className="erp-numeral">{formatMetric(row[metric], metric)}
                {shares && total > 0 && <small>{(row[metric] / total * 100).toFixed(1)}%</small>}
              </strong>
              <span className="erp-ranking-track" aria-hidden="true"><span style={{ width: `${Math.abs(row[metric]) / maximum * 100}%` }} /></span>
            </li>)}
          </ul>
          {sorted.length > 5 && (allowExpand
            ? <button className="dashboard-chart-link" type="button" onClick={() => setAll(!all)}>{all ? 'Show top five' : 'View all'}</button>
            : href && <Link href={href} className="dashboard-chart-link">View all customers <ArrowUpRight size={15} aria-hidden="true" /></Link>)}
          <ExactValues rows={sorted} metric={metric} shares={shares} />
        </>
      ) : <EmptyState title="No records in the selected dates" description="Try a different period or factory." />}
    </ChartCard>
  )
}

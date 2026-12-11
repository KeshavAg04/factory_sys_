'use client'

import Link from 'next/link'
import { fetchComplete } from '@/lib/complete-read'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CalendarDays, ChartColumnIncreasing, CirclePlus,
  CircleAlert, Factory, Minus, Package, Truck, Users, Weight,
} from 'lucide-react'
import { ChartCard, RankingChart, TrendChart } from '@/components/dashboard-charts'
import { BusinessSummary, EmptyState, FormField, MetricStrip, PageHeader, PageShell } from '@/components/erp-ui'
import {
  adjustmentsForFactory, dashboardRange, dispatchValues, fetchDispatchRows, fetchSalesAdjustments, fetchStockSnapshots,
  financialYearRange, groupTotals, inRange, overlaps, previousPeriod, productionValues, reportLink, totals,
  type ChartRow, type DispatchRow, type Period, type SalesAdjustment, type StockRow,
} from '@/lib/dashboard'
import { formatBags, formatCurrency, formatDateDisplay, formatNumber } from '@/lib/formatters'
import { DateRangeFields } from '@/components/report-controls'
import { canAccessDispatch, canAccessProduction, isDemoRole, isMobileDevice, isVisibleForDemoMode } from '@/lib/permissions'
import { dateValue, fetchProductionEntries, formatDateValue, type ProductionEntry } from '@/lib/productionReporting'
import { supabase } from '@/lib/supabase'

const periods = {
  today: 'Today',
  month: 'Month to date',
  lastMonth: 'Last month',
  financialYear: 'FY to date',
  custom: 'Custom range',
}
const monthName = new Intl.DateTimeFormat('en-IN', { month: 'short' })
const longMonth = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
const sortNames = new Intl.Collator('en-IN', { numeric: true, sensitivity: 'base' })
const productionIcon = <Factory size={21} aria-hidden="true" />
const dispatchIcon = <Truck size={21} aria-hidden="true" />

type DashboardData = {
  role: string
  userFactory: string
  factories: string[]
  production: ProductionEntry[]
  dispatch: DispatchRow[]
  adjustments: SalesAdjustment[]
  stock: StockRow[]
  failures: string[]
}

function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function PercentageComparison({ current, previous, label }: { current?: number; previous: number; label?: string }) {
  if (!label) return null
  const delta = current !== undefined && previous > 0 ? (current - previous) / previous * 100 : NaN
  if (!Number.isFinite(delta)) return <span className="erp-comparison">Comparison unavailable</span>

  const direction = delta > 0 ? 'increase' : delta < 0 ? 'decrease' : 'no change'
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  return (
    <span className="erp-comparison">
      <span className="erp-comparison-value" data-direction={direction}>
        <Icon size={14} aria-hidden="true" />
        <span className="sr-only">{direction} </span>
        {delta > 0 ? '+' : ''}{delta.toFixed(1)}%
      </span>{' '}
      <span>{label}</span>
    </span>
  )
}

function headlineQuantity(mt: number, ready: boolean) {
  return ready ? <>{formatNumber(mt, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="dashboard-headline-unit">MT</span></> : '—'
}

export default function DashboardPage() {
  const router = useRouter()
  const [period, setPeriod] = useState<Period>('month')
  const [custom, setCustom] = useState({ from: '', to: '' })
  const [selectedFactory, setSelectedFactory] = useState('')
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [now] = useState(() => new Date())

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    async function load() {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (!user) {
          if (active) router.replace('/login')
          return
        }
        if (authError) throw authError
        const { data: profile, error: profileError } = await supabase.from('profiles')
          .select('factory,role').eq('id', user.id).single()
        if (profileError) throw profileError
        const role = profile?.role || ''
        const factory = profile?.factory || ''
        if (!role) throw new Error('Profile role unavailable')
        if (role === 'accounts' && isMobileDevice(navigator.userAgent)) {
          await supabase.auth.signOut()
          if (active) {
            window.alert('Accounts users can access the ERP only from desktop devices.')
            router.replace('/login')
          }
          return
        }
        const showProduction = canAccessProduction(role)
        const showDispatch = canAccessDispatch(role, factory)
        const showStock = showProduction && !isDemoRole(role)
        const [production, dispatch, adjustments, factories, stock] = await Promise.allSettled([
          fetchProductionEntries(factory, role, showProduction, controller.signal),
          fetchDispatchRows(factory, role, showDispatch, controller.signal),
          showDispatch ? fetchSalesAdjustments(role, controller.signal) : Promise.resolve([]),
          fetchComplete(() => supabase.from('factory_master').select('factory_name', { count: 'exact' })
            .order('factory_name'), row => row.factory_name, controller.signal),
          showStock ? fetchStockSnapshots(factory, controller.signal) : Promise.resolve([]),
        ])
        if (!active) return
        const failures: string[] = []
        if (production.status === 'rejected') failures.push('production')
        if (dispatch.status === 'rejected') failures.push('dispatch')
        if (adjustments.status === 'rejected') failures.push('sales adjustments')
        if (stock.status === 'rejected') failures.push('stock snapshots')
        if (factories.status === 'rejected') failures.push('factories')
        const factoryNames = factories.status === 'fulfilled'
          ? factories.value.filter(row => isVisibleForDemoMode(row, role)).map(row => row.factory_name as string)
          : []
        const productionRows = production.status === 'fulfilled' ? production.value : []
        const dispatchRows = dispatch.status === 'fulfilled' ? dispatch.value : []
        setData({
          role,
          userFactory: factory,
          factories: [...new Set([...factoryNames, ...productionRows.map(row => row.factory), ...dispatchRows.map(row => row.factory)])]
            .filter((value): value is string => Boolean(value)).sort(sortNames.compare),
          production: productionRows,
          dispatch: dispatchRows,
          adjustments: adjustments.status === 'fulfilled' ? adjustments.value : [],
          stock: stock.status === 'fulfilled' ? stock.value : [],
          failures,
        })
      } catch {
        if (active) setError('The dashboard could not load. Check your connection and try again.')
      }
    }
    void load()
    return () => { active = false; controller.abort() }
  }, [router, attempt])

  function retry() {
    setError('')
    setData(null)
    setAttempt(value => value + 1)
  }

  const range = dashboardRange(period, custom, now)
  const invalidRange = Boolean(range.from && range.to && range.from > range.to)
  const previous = previousPeriod(period, now)
  const factory = data?.userFactory || selectedFactory
  const scope: Record<string, string> = factory ? { factory } : {}
  const dateDescription = range.from === range.to && range.from ? formatDateDisplay(range.from)
    : range.from && range.to ? `${formatDateDisplay(range.from)} to ${formatDateDisplay(range.to)}`
    : range.from ? `Since ${formatDateDisplay(range.from)}`
    : range.to ? `Through ${formatDateDisplay(range.to)}` : 'All dates'
  const filters = (
    <div className="dashboard-filters">
      {data && (data.userFactory || data.factories.length > 1) && (
        <FormField label="Factory">
          <select value={factory} title={factory || undefined} disabled={Boolean(data.userFactory)} onChange={event => setSelectedFactory(event.target.value)}>
            {!data.userFactory && <option value="">All factories</option>}
            {(data.userFactory ? [data.userFactory] : data.factories).map(name => <option key={name}>{name}</option>)}
          </select>
        </FormField>
      )}
      <FormField label="Date period">
        <span className="dashboard-period-control">
          <CalendarDays size={19} aria-hidden="true" />
          <select value={period} onChange={event => setPeriod(event.target.value as Period)}>
            {Object.entries(periods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </span>
      </FormField>
      {period === 'custom' && <DateRangeFields from={custom.from} to={custom.to}
        onFrom={from => setCustom(current => ({ ...current, from }))}
        onTo={to => setCustom(current => ({ ...current, to }))} />}
      {factory.length > 20 && <p className="dashboard-selected-factory">{factory}</p>}
      {data && !invalidRange && <p className="dashboard-date" aria-live="polite">{dateDescription}</p>}
    </div>
  )

  return (
    <PageShell className="dashboard">
      <PageHeader eyebrow="Manufacturing operations" title="Dashboard" description="Production, dispatch and stock at a glance" actions={filters} />
      {error ? (
        <div className="dashboard-notice" role="alert"><CircleAlert size={20} />{error}<button className="erp-btn-secondary" onClick={retry}>Try again</button></div>
      ) : !data ? (
        <div className="dashboard-kpis" role="status" aria-label="Loading dashboard">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="dashboard-skeleton" />)}
        </div>
      ) : !invalidRange && (
        <DashboardOverview data={data} factory={factory} range={range} previous={previous} scope={scope}
          anchor={range.to || range.from ? dateFromKey(range.to || range.from) : now} retry={retry} />
      )}
    </PageShell>
  )
}

function DashboardOverview({ data, factory, range, previous, scope, anchor, retry }: {
  data: DashboardData
  factory: string
  range: ReturnType<typeof dashboardRange>
  previous: ReturnType<typeof previousPeriod>
  scope: Record<string, string>
  anchor: Date
  retry: () => void
}) {
  const [view, setView] = useState<'Overview' | 'Production' | 'Dispatch'>('Overview')
  const showProduction = canAccessProduction(data.role)
  const showDispatch = canAccessDispatch(data.role, data.userFactory)
  const productionReady = !data.failures.includes('production')
  const dispatchReady = !data.failures.includes('dispatch')
  const scopedProduction = data.production.filter(row => !factory || row.factory === factory)
  const scopedDispatch = data.dispatch.filter(row => !factory || row.factory === factory)
  const production = scopedProduction.filter(row => inRange(row.production_date, range))
  const dispatch = scopedDispatch.filter(row => inRange(row.dispatch_date, range))
  const currentProduction = totals(production, productionValues)
  const currentDispatch = totals(dispatch, dispatchValues)
  const priorProduction = totals(previous ? scopedProduction.filter(row => inRange(row.production_date, previous)) : [], productionValues)
  const priorDispatch = totals(previous ? scopedDispatch.filter(row => inRange(row.dispatch_date, previous)) : [], dispatchValues)
  const adjustments = adjustmentsForFactory(data.adjustments, scopedDispatch, factory)
    .filter(row => inRange(row.adjustment_date, range))
  const credits = adjustments.filter(row => row.adjustment_type === 'Credit Note').reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const debits = adjustments.filter(row => row.adjustment_type === 'Debit Note').reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const netSalesReady = showDispatch && dispatchReady && !data.failures.includes('sales adjustments')
  const productionReport = showProduction ? reportLink('/reports', range, scope) : undefined
  const dispatchReport = showDispatch ? reportLink('/dispatch-reports', range, scope) : undefined
  const fy = financialYearRange(anchor)
  const fyStart = Number(fy.from.slice(0, 4))
  const today = formatDateValue(new Date())
  const fyLabel = `FY ${fyStart}–${String(fyStart + 1).slice(-2)} · Apr to Mar`
  const hasProduction = scopedProduction.some(row => inRange(row.production_date, fy))
  const hasDispatch = scopedDispatch.some(row => inRange(row.dispatch_date, fy))
  const groupedProduction = new Map(groupTotals(scopedProduction, row => dateValue(row.production_date).slice(0, 7), productionValues).map(row => [row.label, row]))
  const groupedDispatch = new Map(groupTotals(scopedDispatch, row => dateValue(row.dispatch_date).slice(0, 7), dispatchValues).map(row => [row.label, row]))
  const empty = { mt: 0, bags: 0, amount: 0 }
  const months = Array.from({ length: 12 }, (_, index) => {
    const first = new Date(fyStart, 3 + index, 1)
    const month = { from: formatDateValue(first), to: formatDateValue(new Date(fyStart, 4 + index, 0)) }
    const key = month.from.slice(0, 7)
    return {
      month,
      label: monthName.format(first),
      selected: overlaps(month, range),
      future: month.from > today,
      inProgress: month.from <= today && today <= month.to,
      production: groupedProduction.get(key) ?? empty,
      dispatch: groupedDispatch.get(key) ?? empty,
    }
  })
  const productionMonths: ChartRow[] = months.map(row => ({
    ...row.production, label: row.label, selected: row.selected, future: row.future, inProgress: row.inProgress,
    href: showProduction ? reportLink('/reports', row.month, scope) : undefined,
  }))
  const dispatchMonths: ChartRow[] = months.map(row => ({
    ...row.dispatch, label: row.label, selected: row.selected, future: row.future, inProgress: row.inProgress,
    href: showDispatch ? reportLink('/dispatch-reports', row.month, scope) : undefined,
  }))
  const comparisonMonths = productionMonths.map((row, index) => ({ ...row, dispatch: dispatchMonths[index] }))
  const daily: ChartRow[] = []
  if (range.from && range.to) {
    const start = dateFromKey(range.from)
    const end = dateFromKey(range.to)
    if (end.getTime() - start.getTime() < 31 * 86_400_000) {
      const grouped = new Map(groupTotals(dispatch, row => dateValue(row.dispatch_date), dispatchValues).map(row => [row.label, row]))
      for (const day = start; day <= end; day.setDate(day.getDate() + 1)) {
        const key = formatDateValue(day)
        daily.push({
          ...(grouped.get(key) ?? empty), label: `${day.getDate()} ${monthName.format(day)}`, selected: true,
          href: showDispatch ? reportLink('/dispatch-reports', { from: key, to: key }, scope) : undefined,
        })
      }
    }
  }
  const labourRows = groupTotals(production, row => row.labour_name || 'No labour name', productionValues)
    .map(row => ({ ...row, href: row.label !== 'No labour name' ? reportLink('/reports', range, { ...scope, labour: row.label }) : undefined }))
  const machines = groupTotals(production, row => JSON.stringify([row.factory || '', row.machine || '']), productionValues)
    .map(row => {
      const [machineFactory, machine] = JSON.parse(row.label) as [string, string]
      return {
        ...row, label: (machine || 'No machine recorded') + (machineFactory && !factory ? ` · ${machineFactory}` : ''),
        href: machine ? reportLink('/reports', range, { factory: machineFactory || factory, machine }) : undefined,
      }
    })
  const productionBags = groupTotals(production, row => row.bag_name || 'No bag name', productionValues)
    .map(row => ({ ...row, href: row.label === 'No bag name' ? undefined : reportLink('/reports', range, { ...scope, bagName: row.label }) }))
  const factories = groupTotals(production, row => row.factory || 'No factory recorded', productionValues)
    .map(row => ({ ...row, href: row.label === 'No factory recorded' ? undefined : reportLink('/reports', range, { factory: row.label }) }))
  const dispatchBags = groupTotals(dispatch, row => row.bag_name || 'No bag name', dispatchValues)
    .map(row => ({ ...row, href: !showDispatch || row.label === 'No bag name' ? undefined : reportLink('/dispatch-reports', range, { ...scope, bagName: row.label }) }))
  const customers = showDispatch ? groupTotals(dispatch, row => row.customer_name || 'No customer name', dispatchValues)
    .map(row => ({ ...row, href: row.label === 'No customer name' ? undefined : reportLink('/dispatch-reports', range, { ...scope, customer: row.label }) })) : []
  const factoryCount = !data.userFactory && !factory && data.factories.length > 1 ? factories.length : 0
  const chartScope = JSON.stringify([factory, range.from, range.to])
  const trendScope = fyLabel + ' · Calendar-month totals'
  const snapshotRows = data.stock.filter(row => (!factory || row.factory === factory) && isVisibleForDemoMode(row, data.role))
  const latestSnapshot = snapshotRows.reduce((latest, row) => Math.max(latest, Number(row.year) * 12 + Number(row.month) - 1), 0)
  const latestRows = snapshotRows.filter(row => Number(row.year) * 12 + Number(row.month) - 1 === latestSnapshot)

  return (
    <>
      {data.failures.length > 0 && (
        <div className="dashboard-notice" role="alert">
          <CircleAlert size={20} /> Could not load {data.failures.join(', ')}.
          <button type="button" className="erp-btn-secondary" onClick={retry}>Retry</button>
        </div>
      )}
      <div className="erp-dashboard-toolbar">
        <div className="dashboard-segmented erp-dashboard-tabs" role="group" aria-label="Dashboard analytics">
          {(['Overview', 'Production', 'Dispatch'] as const).map(tab => <button
            key={tab} type="button" aria-pressed={view === tab} onClick={() => setView(tab)}>{tab}</button>)}
        </div>
        <div className="erp-quick-entry">
          {showProduction && <Link className="erp-btn-secondary" href="/production-entry"><CirclePlus size={17} /> Production Entry</Link>}
          {showDispatch && <Link className="erp-btn-secondary" href="/dispatch"><CirclePlus size={17} /> Dispatch Entry</Link>}
        </div>
      </div>
      <div className="erp-business-grid" data-view={view}>
        {view !== 'Dispatch' && <BusinessSummary title="Goods produced"
          value={headlineQuantity(currentProduction.mt, productionReady)}
          support={<PercentageComparison current={productionReady ? currentProduction.mt : undefined} previous={priorProduction.mt} label={previous?.label} />}
          secondary={[
            { label: 'Bags produced', value: productionReady ? formatBags(currentProduction.bags) : '—', support: previous && <PercentageComparison current={productionReady ? currentProduction.bags : undefined} previous={priorProduction.bags} label={previous.label} /> },
            ...(showProduction ? [{ label: 'Production amount', value: productionReady ? formatCurrency(currentProduction.amount) : '—' }] : []),
          ]} />}
        {view !== 'Production' && <BusinessSummary title="Goods dispatched" dispatch
          value={headlineQuantity(currentDispatch.mt, dispatchReady)}
          support={<PercentageComparison current={dispatchReady ? currentDispatch.mt : undefined} previous={priorDispatch.mt} label={previous?.label} />}
          secondary={[
            { label: 'Bags dispatched', value: dispatchReady ? formatBags(currentDispatch.bags) : '—', support: previous && <PercentageComparison current={dispatchReady ? currentDispatch.bags : undefined} previous={priorDispatch.bags} label={previous.label} /> },
            ...(showDispatch ? [
              { label: 'Gross sales', value: dispatchReady ? formatCurrency(currentDispatch.amount) : '—' },
              { label: 'Net sales', value: netSalesReady ? formatCurrency(currentDispatch.amount - credits + debits) : '—' },
            ] : []),
          ]} />}
      </div>

      {view === 'Overview' && <>
      <section className="dashboard-section dashboard-comparison" aria-label="Production and dispatch comparison">
        <TrendChart resetKey={chartScope} title="Production vs Dispatch" subtitle={trendScope} monthly={comparisonMonths}
          icon={<ChartColumnIncreasing size={21} />} mode="comparison" hasData={productionReady && dispatchReady && (hasProduction || hasDispatch)} />
      </section>

      {showProduction && !isDemoRole(data.role) && (
        <section className="dashboard-section" aria-labelledby="inventory-overview">
          <div className="dashboard-section-heading"><h2 id="inventory-overview">Inventory overview</h2><Link href="/inventory">Inventory dashboard <ArrowRight size={16} /></Link></div>
          <ChartCard title="Saved closing stock" subtitle={latestSnapshot
            ? `${longMonth.format(new Date(Math.floor(latestSnapshot / 12), latestSnapshot % 12, 1))} · latest saved month`
            : 'Latest monthly snapshot for the selected factory scope'} icon={<Boxes size={21} />}>
            {latestRows.length > 0 ? (
              <dl className="dashboard-stock">
                <div><dt><Package size={18} /> Empty bags</dt><dd>{formatBags(latestRows.reduce((sum, row) => sum + Number(row.empty_stock || 0), 0))} bags</dd></div>
                <div><dt><Weight size={18} /> Finished goods</dt><dd>{formatBags(latestRows.reduce((sum, row) => sum + Number(row.finished_stock || 0), 0))} bags</dd></div>
              </dl>
            ) : <EmptyState title="No saved stock snapshot" description="Open Inventory Dashboard to see current balances." />}
          </ChartCard>
        </section>
      )}
      </>}

      {view === 'Production' && <>
        <TrendChart resetKey={chartScope} title="Monthly Production" subtitle={trendScope} monthly={productionMonths} href={productionReport}
          icon={productionIcon} hasData={productionReady && hasProduction} />
      <section className="dashboard-section" aria-labelledby="production-analytics">
        <div className="dashboard-section-heading"><h2 id="production-analytics">Production analytics</h2>{productionReport && <Link href={productionReport}>Production reports <ArrowRight size={16} /></Link>}</div>
        <div className="dashboard-chart-grid">
          {showProduction && <>
            <RankingChart title="Labour Output" subtitle="Production by worker in the selected dates" rows={labourRows}
              icon={<Users size={21} />} href={productionReport} allowAmount />
            <RankingChart title="Machine Output" subtitle="Production by machine in the selected dates" rows={machines}
              icon={<Factory size={21} />} href={productionReport} />
            <RankingChart wide={factoryCount < 2} title="Bag-wise Production" subtitle="Contribution by bag name" rows={productionBags}
              icon={<Package size={21} />} href={productionReport} shares />
          </>}
          {factoryCount > 1 && (
            <RankingChart title="Production by Factory" subtitle="Output by site in the selected dates" rows={factories}
              icon={<Factory size={21} />} href={productionReport} />
          )}
          {!showProduction && <p className="dashboard-muted">Use the monthly trend to review production totals.</p>}
        </div>
      </section>

      </>}

      {view === 'Dispatch' && <>
        <TrendChart resetKey={chartScope} title="Dispatch Trend" subtitle={trendScope} monthly={dispatchMonths} daily={daily}
          href={dispatchReport} icon={dispatchIcon} mode="area" hasData={dispatchReady && (hasDispatch || dispatch.length > 0)} />
      <section className="dashboard-section" aria-labelledby="dispatch-analytics">
        <div className="dashboard-section-heading"><h2 id="dispatch-analytics">Dispatch analytics</h2>{dispatchReport && <Link href={dispatchReport}>Dispatch reports <ArrowRight size={16} /></Link>}</div>
        <div className="dashboard-chart-grid">
          {showDispatch && <RankingChart title="Customer-wise Dispatch" subtitle="Top five customers in the selected dates" rows={customers}
            icon={<Users size={21} />} href={reportLink('/dispatch-reports', range, { ...scope, group: 'customer' })}
            dispatch allowAmount allowExpand={false} />}
          <RankingChart wide={!showDispatch} title="Bag-wise Dispatch" subtitle="Contribution by bag name" rows={dispatchBags}
            icon={<Boxes size={21} />} href={dispatchReport} dispatch shares />
        </div>
        {showDispatch && dispatchReady && (
          <details className="dashboard-card dashboard-dispatch-details">
            <summary>Freight and sales breakdown</summary>
            <MetricStrip items={[
              { label: "Total freight", value: formatCurrency(dispatch.reduce((sum, row) => sum + Number(row.total_freight || 0), 0)) },
              { label: "Total vasuli", value: formatCurrency(dispatch.reduce((sum, row) => sum + Number(row.vasuli || 0), 0)) },
              { label: "Gross sales", value: formatCurrency(currentDispatch.amount) },
              { label: "Credit notes", value: netSalesReady ? formatCurrency(credits) : '—' },
              { label: "Debit notes", value: netSalesReady ? formatCurrency(debits) : '—' },
              { label: "Loading amount", value: formatCurrency(dispatch.reduce((sum, row) => sum + Number(row.loading_amount || 0), 0)) },
              { label: "Loading pending", value: formatBags(dispatch.filter(row => row.loading_pending).length) },
            ]} />
          </details>
        )}
      </section>

      </>}
    </>
  )
}

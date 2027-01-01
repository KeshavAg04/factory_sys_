'use client'

import { RecordResults } from '@/components/record-results'
import { dispatchRecord } from '@/lib/record-display'

import { FormField, MetricStrip, PageHeader } from '@/components/erp-ui'
import { ExcelButton, ReportDates, ReportFilters, ReportModeSwitch, ReportReadFailure, ReportSelect, type ReportPeriod } from '@/components/report-controls'
import { adjustmentsForFactory, fetchDispatchRows, fetchSalesAdjustments, readReportLinkFilters, type SalesAdjustment } from '@/lib/dashboard'
import {
Fragment,
useEffect,
useMemo,
useState
} from 'react'

import * as XLSX from 'xlsx'

import {
groupByFinancialYearAndMonth
} from '@/lib/financialYear'
import {
formatBags,
formatCurrency,
formatDateDisplay,
formatMT,
} from '@/lib/formatters'
import { dateValue, monthBounds } from '@/lib/productionReporting'
import RoleGuard from '@/components/RoleGuard'
import ReportSortHeader from '@/components/ReportSortHeader'
import { compareReportNames, sortReportSummary, useReportSummarySort } from '@/lib/reportSorting'

const summaryColumns = [
  ['name', 'Category'],
  ['qty', 'Dispatch Qty (MT)'],
  ['bags', 'Dispatch Bags'],
  ['freight', 'Freight'],
  ['vasuli', 'Vasuli'],
] as const

type DispatchSummaryRow = {
  name: string | null | undefined
  qty: number
  bags: number
  freight: number
  vasuli: number
}

function isInPeriod(value: unknown, from: string, to: string) {
  const date = dateValue(value)
  return (!from || date >= from) && (!to || date <= to)
}

export default function DispatchReportsPage() {
  return <RoleGuard allowedRoles={['Admin', 'accounts', 'demo']} allowDadiFactory>
    {profile => <DispatchReport role={profile.role || ''} userFactory={profile.factory || ''} />}
  </RoleGuard>
}

function DispatchReport({ role, userFactory }: { role: string; userFactory: string }) {
const [query] = useState(readReportLinkFilters)

const [entries,setEntries]=
useState<any[]>([])

const [mode,setMode]=
useState<'detailed'|'summary'>(
query.get('group') === 'customer' ? 'summary' : 'detailed'
)

const [summaryBy,setSummaryBy]=
useState('customer')

const { sort, changeSort } = useReportSummarySort<Exclude<keyof DispatchSummaryRow, 'name'>>()

const [search,setSearch]=
useState('')

const [customer,setCustomer]=
useState(query.get('customer') || '')

const [factory,setFactory]=
useState(userFactory || query.get('factory') || '')

const [bagType,setBagType]=
useState('')

const [bagName,setBagName]=
useState(query.get('bagName') || '')

const [mesh,setMesh]=
useState('')

const [transporter,setTransporter] =
useState('')

const [freightType,setFreightType] =
useState('')

const [vehicle,setVehicle]=
useState('')

const [period,setPeriod]=
useState<ReportPeriod>(query.get('period') === 'custom' ? 'custom' : 'month')
const [fromDate,setFromDate] = useState(period === 'custom' ? query.get('from') || '' : '')
const [toDate,setToDate] = useState(period === 'custom' ? query.get('to') || '' : '')
const [loaded, setLoaded] = useState(false)
const [loadError, setLoadError] = useState(false)
const [adjustmentsError, setAdjustmentsError] = useState(false)
const [attempt, setAttempt] = useState(0)
const retry = () => {
  setLoaded(false)
  setLoadError(false)
  setAdjustmentsError(false)
  setAttempt(value => value + 1)
}

const [loadingStatus,setLoadingStatus] =
useState('')

const [adjustments,setAdjustments] =
useState<SalesAdjustment[]>([])


const [expandedFinancialYears,setExpandedFinancialYears] =
useState<Record<string,boolean>>({})

useEffect(() => {
  const controller = new AbortController()
  async function load() {
    const [dispatch, salesAdjustments] = await Promise.allSettled([
      fetchDispatchRows(userFactory, role, true, controller.signal),
      fetchSalesAdjustments(role, controller.signal),
    ])
    if (controller.signal.aborted) return
    if (dispatch.status === 'fulfilled') {
      setEntries(dispatch.value)
      setLoaded(true)
    } else {
      setLoadError(true)
    }
    if (salesAdjustments.status === 'fulfilled') {
      setAdjustments(salesAdjustments.value)
    } else {
      setAdjustmentsError(true)
    }
  }
  void load()
  return () => controller.abort()
}, [role, userFactory, attempt])

const values=
(key:string)=>

[
...new Set(
entries
.map(
e=>e[key]
)
.filter(Boolean)
)
]

const { from, to } = period === 'custom'
  ? { from: fromDate, to: toDate }
  : monthBounds(period === 'month' ? 0 : -1)
const invalidRange = Boolean(from && to && from > to)

const periodEntries = useMemo(
  () => entries.filter(entry => isInPeriod(entry.dispatch_date, from, to)),
  [entries, from, to]
)
const customerNames = [...new Set(periodEntries.map(entry => entry.customer_name).filter(Boolean))]
  .sort(compareReportNames)
const transporterNames = [...new Set(periodEntries.map(entry => entry.transporter_name).filter(name => name?.trim()))]
  .sort(compareReportNames)

if (loaded && customer && !customerNames.includes(customer)) {
  setCustomer('')
}

if (loaded && transporter && !transporterNames.includes(transporter)) {
  setTransporter('')
}

const filtered = useMemo(() => periodEntries.filter(e=>{

if(
search &&
!JSON.stringify(e)
.toLowerCase()
.includes(
search.toLowerCase()
)
)
return false

if(
customer &&
e.customer_name!==customer
)
return false

if(
factory &&
e.factory!==factory
)
return false

if(
bagType &&
e.bag_type!==bagType
)
return false

if(
bagName &&
e.bag_name!==bagName
)
return false

if(
mesh &&
e.mesh!==mesh
)
return false

if(
    transporter &&
    e.transporter_name !== transporter
    )
    return false

    if(
        freightType &&
        e.freight_type !== freightType
        )
        return false

if(
vehicle &&
e.vehicle_no!==vehicle
)
return false

if(
    loadingStatus === 'pending' &&
    !e.loading_pending
    )
    return false
    
    if(
    loadingStatus === 'cleared' &&
    e.loading_pending
    )
    return false

return true

}), [
  periodEntries,
  search,
  customer,
  factory,
  bagType,
  bagName,
  mesh,
  transporter,
  freightType,
  vehicle,
  loadingStatus,
])

const filteredAdjustments =
adjustmentsForFactory(adjustments, entries.filter(entry => !factory || entry.factory === factory), factory).filter(adjustment =>
  isInPeriod(adjustment.adjustment_date, from, to) &&
  (!customer || adjustment.customer_name === customer)
)

const totalQty=
filtered.reduce(
(a,b)=>
a+
Number(
b.quantity||0
),
0
)

const totalEntries=
filtered.length

const totalCustomers=
new Set(
filtered.map(
e=>e.customer_name
)
).size

const totalFreight =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.total_freight || 0
),
0
)

const totalLoadingAmount =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.loading_amount || 0
),
0
)

const totalLoadingPending =
filtered.filter(
e => e.loading_pending
).length

const totalVasuli =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.vasuli || 0
),
0
)

const totalDispatchBags =
filtered.reduce(
(sum,e)=>

sum +
Number(
e.dispatch_bags || 0
),

0
)

const totalCreditNotes =
filteredAdjustments
.filter(
a =>
a.adjustment_type ===
'Credit Note'
)
.reduce(
(sum,a)=>
sum +
Number(
a.amount || 0
),
0
)

const totalDebitNotes =
filteredAdjustments
.filter(
a =>
a.adjustment_type ===
'Debit Note'
)
.reduce(
(sum,a)=>
sum +
Number(
a.amount || 0
),
0
)

const netAdjustment =
totalDebitNotes -
totalCreditNotes

const totalSales =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.sales_amount || 0
),
0
)

const netSales =
totalSales
-
totalCreditNotes
+
totalDebitNotes



const summaryGroups = new Map<string | null, DispatchSummaryRow>()

for (const entry of filtered) {
  let name: DispatchSummaryRow['name']

  switch (summaryBy) {
    case 'factory': name = entry.factory; break
    case 'bag_type': name = entry.bag_type; break
    case 'bag_name': name = entry.bag_name; break
    case 'mesh': name = entry.mesh; break
    case 'vehicle': name = entry.vehicle_no; break
    case 'transporter': name = entry.transporter_name; break
    case 'freight_type': name = entry.freight_type; break
    default: name = entry.customer_name
  }

  const key = summaryBy === 'transporter' && !name?.trim() ? null : String(name)
  let row = summaryGroups.get(key)

  if (!row) {
    row = { name: key === null ? 'No transporter recorded' : name, qty: 0, bags: 0, freight: 0, vasuli: 0 }
    summaryGroups.set(key, row)
  }

  row.qty += Number(entry.quantity || 0)
  row.bags += Number(entry.dispatch_bags || 0)
  row.freight += Number(entry.total_freight || 0)
  row.vasuli += Number(entry.vasuli || 0)
}

const missingTransporter = summaryGroups.get(null)
const placeMissingTransporterLast = sort.column === 'name' && missingTransporter

if (placeMissingTransporterLast) {
  summaryGroups.delete(null)
}

const summary = sortReportSummary([...summaryGroups.values()], sort)

if (placeMissingTransporterLast) {
  summary.push(missingTransporter)
}

const financialYearGroups =
useMemo(
()=>groupByFinancialYearAndMonth(
filtered,
(entry:any)=>entry.dispatch_date,
'newestFirst'
),
[
filtered
]
)

function isFinancialYearExpanded(
key:string
){
return expandedFinancialYears[key] ?? true
}

function exportExcel(
data:any[],
name:string
){

const ws=
XLSX.utils.json_to_sheet(
data
)

const wb=
XLSX.utils.book_new()

XLSX.utils.book_append_sheet(
wb,
ws,
'Dispatch Report'
)

let fileName=name

if(customer){

fileName+=
`-${customer}`

}

if(factory){

fileName+=
`-${factory}`

}

if(fromDate){

fileName+=
`-${fromDate}`

}

if(toDate){

fileName+=
`-to-${toDate}`

}

fileName=
fileName.replaceAll(
' ',
'-'
)

XLSX.writeFile(
wb,
`${fileName}.xlsx`
)

}
return (

    <div className='p-4 md:p-6 space-y-6'>
    
    <PageHeader eyebrow="Dispatch" title="Dispatch Reports" actions={<><ReportModeSwitch mode={mode} onChange={setMode} /><ExcelButton disabled={!loaded || loadError || adjustmentsError || invalidRange} onClick={() => exportExcel(mode === 'detailed' ? filtered : summary, 'dispatch-report')} /></>} />
{(loadError || adjustmentsError) && <ReportReadFailure
  message={loadError ? 'Could not load all dispatch records.' : 'Could not load all sales adjustments. Net sales and Excel export are unavailable.'}
  onRetry={retry} />}
<ReportFilters onReset={() => { setSearch(''); setCustomer(''); setFactory(userFactory); setTransporter(''); setBagType(''); setBagName(''); setMesh(''); setFreightType(''); setVehicle(''); setLoadingStatus(''); setFromDate(''); setToDate(''); setPeriod('month') }} revealAdvanced={Boolean(transporter || bagType || bagName || mesh || freightType || vehicle || loadingStatus)} advanced={<>
  <ReportSelect label="Transporter" value={transporter} onChange={setTransporter} options={transporterNames} all="All transporters" />
  <ReportSelect label="Bag type" value={bagType} onChange={setBagType} options={values('bag_type')} all="All bag types" />
  <ReportSelect label="Bag name" value={bagName} onChange={setBagName} options={values('bag_name')} all="All bag names" />
  <ReportSelect label="Mesh" value={mesh} onChange={setMesh} options={values('mesh')} all="All meshes" />
  <ReportSelect label="Freight type" value={freightType} onChange={setFreightType} options={['Advance', 'To be Paid']} all="All freight types" />
  <ReportSelect label="Vehicle" value={vehicle} onChange={setVehicle} options={values('vehicle_no')} all="All vehicles" />
  <FormField label="Loading status"><select value={loadingStatus} onChange={event => setLoadingStatus(event.target.value)}>
    <option value="">All statuses</option><option value="pending">Pending</option><option value="cleared">Cleared</option>
  </select></FormField>
</>}>
  <FormField label="Search"><input type="search" value={search} onChange={event => setSearch(event.target.value)} /></FormField>
  <ReportSelect label="Customer" value={customer} onChange={setCustomer} options={customerNames} all="All customers" />
  <ReportSelect label="Factory" value={factory} onChange={setFactory} disabled={Boolean(userFactory)}
    options={userFactory ? [userFactory] : values('factory')} all="All factories" />
  <ReportDates period={period} from={fromDate} to={toDate} onPeriod={setPeriod}
    onFrom={value => { setFromDate(value); setPeriod('custom') }}
    onTo={value => { setToDate(value); setPeriod('custom') }} />
</ReportFilters>
<MetricStrip className="erp-dispatch-report-totals" status={loadError || invalidRange ? 'unavailable' : loaded ? 'ready' : 'loading'} items={[
  { label: "Dispatch quantity", value: formatMT(totalQty) },
  { label: "Dispatch bags", value: formatBags(totalDispatchBags) },
  { label: "Dispatch entries", value: formatBags(totalEntries) },
  { label: "Gross sales", value: formatCurrency(totalSales) },
  { label: "Net sales", value: loadError || adjustmentsError ? "—" : formatCurrency(netSales) },
]} />
<details className="erp-breakdown"><summary>Freight, Loading and Sales Breakdown</summary>
  <div className="erp-breakdown-groups">
    {[
      { title: 'Dispatch & Loading', items: [
        { label: 'Customers served', value: formatBags(totalCustomers) },
        { label: 'Loading amount', value: formatCurrency(totalLoadingAmount) },
        { label: 'Loading pending', value: formatBags(totalLoadingPending) },
      ] },
      { title: 'Freight & Sales', items: [
        { label: 'Total freight', value: formatCurrency(totalFreight) },
        { label: 'Total vasuli', value: formatCurrency(totalVasuli) },
        { label: 'Gross sales', value: formatCurrency(totalSales) },
      ] },
      { title: 'Sales Adjustments', items: [
        { label: 'Credit notes', value: adjustmentsError ? '—' : formatCurrency(totalCreditNotes) },
        { label: 'Debit notes', value: adjustmentsError ? '—' : formatCurrency(totalDebitNotes) },
        { label: 'Net adjustment', value: adjustmentsError ? '—' : formatCurrency(netAdjustment) },
      ] },
    ].map(({ title, items }) => (
      <section className="erp-breakdown-group" key={title}>
        <h2>{title}</h2>
        <MetricStrip label={title} status={loadError || invalidRange ? 'unavailable' : loaded ? 'ready' : 'loading'} items={items} />
      </section>
    ))}
  </div>
</details>
<RecordResults label={mode === 'summary' ? 'Dispatch groups' : 'Dispatch records'} loading={!loaded && !loadError} unavailable={loadError || invalidRange}
  records={mode === 'summary' ? summary.map(row => ({
    key: row === missingTransporter ? 'missing-transporter' : 'group:' + row.name,
    title: row.name || 'Uncategorised',
    primary: [['Dispatch quantity', formatMT(row.qty)], ['Bags', formatBags(row.bags)]],
    details: [['Freight', formatCurrency(row.freight)], ['Vasuli', formatCurrency(row.vasuli)]],
  })) : financialYearGroups.flatMap(year => year.months.flatMap(month => month.items.map(dispatchRecord)))}
  controls={mode === 'summary' && <>
    <FormField label="Group by"><select value={summaryBy} onChange={event => setSummaryBy(event.target.value)}>
      {Object.entries({customer:'Customer',factory:'Factory',bag_type:'Bag Type',bag_name:'Bag Name',mesh:'Mesh',vehicle:'Vehicle',transporter:'Transporter',freight_type:'Freight Type'}).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
    </select></FormField>
    <FormField label="Sort mobile records" className="erp-mobile-sort"><select value={sort.column} onChange={event => changeSort(event.target.value as keyof DispatchSummaryRow)}>
      {summaryColumns.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></FormField>
    <button type="button" className="erp-btn-secondary erp-mobile-sort" onClick={() => changeSort(sort.column)}>
      {sort.direction === 'ascending' ? 'Ascending' : 'Descending'}
    </button>
  </>}>
    {() => <>
    {mode==='summary' &&
    
    <div className='bg-white rounded-3xl p-4 md:p-6 erp-report-table'>
    
    <table className='min-w-[700px] w-full text-sm'>
    
    <thead className='bg-slate-100'>
    
    <tr className='text-left'>
    
    {summaryColumns.map(([column, label]) => (
      <ReportSortHeader
        key={column}
        direction={sort.column === column ? sort.direction : undefined}
        numeric={column !== 'name'}
        onSort={() => changeSort(column)}
      >
        {label}
      </ReportSortHeader>
    ))}
    
    </tr>
    
    </thead>
    
    <tbody>
    
    {summary.map(
    r=>
    
    <tr
    key={r === missingTransporter ? 'missing-transporter' : `group:${r.name}`}
    className='border-b'
    >
    
    <td className='p-4'>
    {r.name}
    </td>
    
    <td className='p-4 text-right'>
{formatMT(r.qty)}
</td>

<td className='p-4 text-right'>
{formatBags(r.bags)}
</td>

<td className='p-4 text-right'>
{formatCurrency(r.freight)}
</td>

<td className='p-4 text-right text-green-700 font-semibold'>
{formatCurrency(r.vasuli)}
</td>
    
    </tr>
    
    )}
    
    </tbody>
    
    </table>
    
    </div>
    
    }
    
    {mode==='detailed' &&
    
    <div className='bg-white rounded-3xl erp-report-table'>
    
    <table className='min-w-[2600px] w-full text-sm'>
    
    <thead className='bg-slate-100'>
    
    <tr className='text-left'>
    
    <th className='p-4'>Date</th>
<th className='p-4'>Invoice</th>
<th className='p-4'>Customer</th>
<th className='p-4'>Factory</th>

<th className='p-4'>Bag Type</th>
<th className='p-4'>Bag Name</th>
<th className='p-4'>Mesh</th>

<th className='p-4 text-right'>Qty (MT)</th>

<th className='p-4'>
Sales Rate
</th>

<th className='p-4'>
Sales Amount
</th>

<th className='p-4'>
Dispatch Bags
</th>

<th className='p-4'>Transporter name</th>
<th className='p-4'>LR Transport</th>
<th className='p-4'>Vehicle</th>

<th className='p-4'>LR No</th>
<th className='p-4'>Freight Type</th>
<th className='p-4'>LR Freight</th>

<th className='p-4'>Freight PMT</th>
<th className='p-4'>Total Freight</th>

<th className='p-4'>Loading</th>
<th className='p-4'>Status</th>

<th className='p-4'>Vasuli</th>

<th className='p-4'>Remarks</th>
    
    </tr>
    
    </thead>
    
    <tbody>
    
    {
financialYearGroups.map(
(fy:any)=>{
const expanded =
isFinancialYearExpanded(
fy.key
)

return (
<Fragment key={fy.key}>

<tr className='bg-slate-200'>
<td colSpan={24} className='p-4'>
<button
onClick={()=>
setExpandedFinancialYears(
prev=>({
...prev,
[fy.key]:
!expanded
})
)
}
className='font-bold text-slate-900'
>
{expanded ? 'v' : '>'} {fy.label}
</button>
</td>
</tr>

{expanded &&
fy.months.map(
(month:any)=>(
<Fragment key={month.key}>

<tr className='bg-slate-50'>
<td colSpan={24} className='p-4 font-semibold text-slate-700'>
{month.label}
</td>
</tr>

{month.items.map(
(e:any,index:number)=>(

<tr
key={e.id || index}
>
    <td className='p-4'>
{formatDateDisplay(e.dispatch_date)}
</td>

<td className='p-4'>
{e.invoice_number}
</td>

<td className='p-4'>
{e.customer_name}
</td>

<td className='p-4'>
{e.factory}
</td>

<td className='p-4'>
{e.bag_type}
</td>

<td className='p-4'>
{e.bag_name}
</td>

<td className='p-4'>
{e.mesh}
</td>

<td className='p-4 text-right font-semibold'>
{formatMT(e.quantity)}
</td>

<td className='p-4 text-right'>
{formatCurrency(e.sales_rate)}
</td>

<td className='p-4 text-right font-semibold text-blue-700'>
{formatCurrency(e.sales_amount)}
</td>

<td className='p-4 text-right font-semibold'>
{formatBags(e.dispatch_bags)}
</td>

<td className='p-4'>
{e.transporter_name}
</td>
<td className='p-4'>{e.lr_transport || '—'}</td>

<td className='p-4'>
{e.vehicle_no}
</td>

<td className='p-4'>
{e.lr_number}
</td>

<td className='p-4'>
{e.freight_type}
</td>

<td className='p-4 text-right'>
{formatCurrency(e.lr_freight)}
</td>


<td className='p-4 text-right'>
{formatCurrency(e.freight_pmt)}
</td>

<td className='p-4 text-right font-semibold'>
{formatCurrency(e.total_freight)}
</td>

<td className='p-4 text-right'>
{formatCurrency(e.loading_amount)}
</td>

<td className='p-4'>
{
e.loading_pending
? 'Pending'
: 'Cleared'
}
</td>

<td className='p-4 text-right text-green-700 font-semibold'>
{formatCurrency(e.vasuli)}
</td>

<td className='p-4'>
{e.remarks}
</td>
    
    </tr>
)
)}

</Fragment>
)
)}

</Fragment>
)
}
    
    )}
    
    </tbody>
    
    </table>
    
    </div>
    
    }
    
    </>}
</RecordResults>
    </div>
    
    )
    
    }

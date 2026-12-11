'use client'

import { RecordResults } from '@/components/record-results'
import { adjustmentRecord } from '@/lib/record-display'

import { FormField, MetricStrip, PageHeader, type TotalsStatus } from '@/components/erp-ui'
import { ExcelButton, ReportDates, ReportFilters, ReportReadFailure, ReportSelect, type ReportPeriod } from '@/components/report-controls'
import { fetchComplete } from '@/lib/complete-read'

import {
Fragment,
useEffect,
useMemo,
useState
} from 'react'

import * as XLSX from 'xlsx'

import {
supabase
} from '@/lib/supabase'
import {
groupByFinancialYearAndMonth
} from '@/lib/financialYear'
import {
formatCurrency,
formatDateDisplay,
} from '@/lib/formatters'

import RoleGuard
from '@/components/RoleGuard'
import { monthBounds } from '@/lib/productionReporting'
import { inRange } from '@/lib/dashboard'

export default function CreditDebitReportsPage() {
  return <RoleGuard allowedRoles={['Admin', 'accounts', 'demo']} allowDadiFactory>
    {profile => <CreditDebitReport userFactory={profile.factory || ''} />}
  </RoleGuard>
}

function CreditDebitReport({ userFactory }: { userFactory: string }) {

const [entries,setEntries] =
useState<any[]>([])
const [status, setStatus] = useState<TotalsStatus>('loading')
const [attempt, setAttempt] = useState(0)

const [search,setSearch] =
useState('')

const [customer,setCustomer] =
useState('')

const [type,setType] =
useState('')

const [fromDate,setFromDate] =
useState('')

const [toDate,setToDate] =
useState('')

const [period,setPeriod] =
useState<ReportPeriod>('month')

const [expandedFinancialYears,setExpandedFinancialYears] =
useState<Record<string,boolean>>({})

useEffect(() => {
  const controller = new AbortController()

  async function loadEntries() {
    try {
      const [invoices, adjustments] = await Promise.all([
        userFactory ? fetchComplete(() => supabase.from('dispatch_entries').select('id,invoice_number', { count: 'exact' })
          .eq('factory', userFactory).order('id'), row => row.id, controller.signal) : [],
        fetchComplete(() => supabase.from('sales_adjustments').select('*', { count: 'exact' })
          .order('adjustment_date', { ascending: false }).order('id'), row => row.id, controller.signal),
      ])
      if (!controller.signal.aborted) {
        const allowedInvoices = new Set(invoices.map(row => row.invoice_number).filter(Boolean))
        setEntries(userFactory ? adjustments.filter(row => allowedInvoices.has(row.invoice_number)) : adjustments)
        setStatus('ready')
      }
    } catch {
      if (!controller.signal.aborted) setStatus('unavailable')
    }
  }

  void loadEntries()
  return () => controller.abort()
}, [userFactory, attempt])

const values =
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

const { from, to } = period === 'custom' ? { from: fromDate, to: toDate } : monthBounds(period === 'lastMonth' ? -1 : 0)
const invalidRange = Boolean(from && to && from > to)

const filtered =
useMemo(
()=>entries.filter(e=>{
if (!inRange(e.adjustment_date, { from, to })) return false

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
e.customer_name !== customer
)
return false

if(
type &&
e.adjustment_type !== type
)
return false

return true

}),
[
entries,
search,
customer,
type,
from,
to
]
)

const totalCreditNotes =
filtered
.filter(
e =>
e.adjustment_type ===
'Credit Note'
)
.reduce(
(sum,e)=>
sum +
Number(
e.amount || 0
),
0
)

const totalDebitNotes =
filtered
.filter(
e =>
e.adjustment_type ===
'Debit Note'
)
.reduce(
(sum,e)=>
sum +
Number(
e.amount || 0
),
0
)

const netAdjustment =
totalDebitNotes -
totalCreditNotes

const totalEntries =
filtered.length

const financialYearGroups =
useMemo(
()=>groupByFinancialYearAndMonth(
filtered,
(entry:any)=>entry.adjustment_date,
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
    
    const ws =
    XLSX.utils.json_to_sheet(
    data
    )
    
    const wb =
    XLSX.utils.book_new()
    
    XLSX.utils.book_append_sheet(
    wb,
    ws,
    'Credit Debit Report'
    )
    
    let fileName =
    name
    
    if(customer){
    
    fileName +=
    `-${customer}`
    
    }
    
    if(type){
    
    fileName +=
    `-${type}`
    
    }
    
    if(fromDate){
    
    fileName +=
    `-${fromDate}`
    
    }
    
    if(toDate){
    
    fileName +=
    `-to-${toDate}`
    
    }
    
    fileName =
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
    
    <PageHeader eyebrow="Sales adjustments" title="Credit / Debit Reports"
      actions={<ExcelButton disabled={status !== 'ready' || invalidRange} onClick={() => exportExcel(filtered, 'credit-debit-report')} />} />
    {status === 'unavailable' && <ReportReadFailure message="Could not load all credit and debit records."
      onRetry={() => { setStatus('loading'); setAttempt(value => value + 1) }} />}
    <ReportFilters onReset={() => { setSearch(''); setCustomer(''); setType(''); setFromDate(''); setToDate(''); setPeriod('month') }}>
      <FormField label="Search"><input type="search" value={search} onChange={event => setSearch(event.target.value)} /></FormField>
      <ReportSelect label="Customer" value={customer} onChange={setCustomer} options={values('customer_name')} all="All customers" />
      <ReportSelect label="Note type" value={type} onChange={setType} options={['Credit Note', 'Debit Note']} all="All notes" />
      <ReportDates period={period} from={fromDate} to={toDate} onPeriod={setPeriod}
        onFrom={value => { setFromDate(value); setPeriod('custom') }} onTo={value => { setToDate(value); setPeriod('custom') }} />
    </ReportFilters>
    <MetricStrip status={invalidRange ? 'unavailable' : status} items={[
  { label: "Credit notes", value: formatCurrency(totalCreditNotes) },
  { label: "Debit notes", value: formatCurrency(totalDebitNotes) },
  { label: "Net adjustment", value: formatCurrency(netAdjustment) },
  { label: "Total entries", value: totalEntries },
]} />
<RecordResults label="Adjustment records" count={filtered.length} loading={status === 'loading'} unavailable={status === 'unavailable' || invalidRange} records={financialYearGroups.flatMap(year => year.months.flatMap(month => month.items)).map(row => adjustmentRecord(row))}>
<div className='bg-white rounded-3xl erp-report-table'>

<table className='min-w-[1200px] w-full text-sm'>

<thead className='bg-slate-100'>

<tr className='text-left'>

<th className='p-4'>
Note No
</th>

<th className='p-4'>
Date
</th>

<th className='p-4'>
Customer
</th>

<th className='p-4'>
Invoice No
</th>

<th className='p-4'>
Type
</th>

<th className='p-4'>
Amount
</th>

<th className='p-4'>
Reason
</th>

<th className='p-4'>
Remarks
</th>

</tr>

</thead>

<tbody>

{financialYearGroups.map(
(fy:any)=>{
const expanded =
isFinancialYearExpanded(
fy.key
)

return (
<Fragment key={fy.key}>

<tr className='bg-slate-200'>
<td colSpan={8} className='p-4'>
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
<td colSpan={8} className='p-4 font-semibold text-slate-700'>
{month.label}
</td>
</tr>

{month.items.map(
(e:any)=>(

<tr
key={e.id}
className='border-b'
>

<td className='p-4 font-semibold'>
{e.note_number}
</td>

<td className='p-4'>
{formatDateDisplay(e.adjustment_date)}
</td>

<td className='p-4'>
{e.customer_name}
</td>

<td className='p-4'>
{e.invoice_number}
</td>

<td className='p-4'>
{e.adjustment_type}
</td>

<td className='p-4 font-semibold'>
{formatCurrency(e.amount)}
</td>

<td className='p-4'>
{e.reason}
</td>

<td className='p-4'>
{e.remarks}
</td>

</tr>

))
}

</Fragment>
)
)}

</Fragment>
)
}
)
}

</tbody>

</table>

</div>
</RecordResults>

</div>


)

}

'use client'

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
formatBags,
formatCurrency,
formatDateDisplay,
formatMT,
} from '@/lib/formatters'
import {
isVisibleForDemoMode,
} from '@/lib/permissions'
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

export default function DispatchReportsPage(){

const [entries,setEntries]=
useState<any[]>([])

const [mode,setMode]=
useState<'detailed'|'summary'>(
'detailed'
)

const [summaryBy,setSummaryBy]=
useState('customer')

const { sort, changeSort } = useReportSummarySort<Exclude<keyof DispatchSummaryRow, 'name'>>()

const [search,setSearch]=
useState('')

const [customer,setCustomer]=
useState('')

const [factory,setFactory]=
useState('')

const [bagType,setBagType]=
useState('')

const [bagName,setBagName]=
useState('')

const [mesh,setMesh]=
useState('')

const [transporter,setTransporter] =
useState('')

const [freightType,setFreightType] =
useState('')

const [vehicle,setVehicle]=
useState('')

const [fromDate,setFromDate]=
useState('')

const [toDate,setToDate]=
useState('')

const [period,setPeriod]=
useState('month')

const [loadingStatus,setLoadingStatus] =
useState('')

const [adjustments,setAdjustments] =
useState<any[]>([])

const [userFactory,setUserFactory] =
useState('')

const [expandedFinancialYears,setExpandedFinancialYears] =
useState<Record<string,boolean>>({})

useEffect(()=>{

const factory =
localStorage.getItem(
'userFactory'
) || ''

setUserFactory(
factory
)

if(factory){

setFactory(
factory
)

}

loadEntries(
factory
)

},[])

async function loadEntries(
factoryFilter = ''
){
    const role =
    localStorage.getItem(
    'userRole'
    ) || ''

    let dispatchQuery =
    supabase
    .from('dispatch_entries')
    .select('*')
    .order(
    'dispatch_date',
    {
    ascending:false
    }
    )

    if(factoryFilter){

    dispatchQuery =
    dispatchQuery.eq(
    'factory',
    factoryFilter
    )

    }

    const [
    dispatchRes,
    adjustmentRes
    ] = await Promise.all([
    
    dispatchQuery,
    
    supabase
    .from('sales_adjustments')
    .select('*')
    
    ])
    
    if(dispatchRes.error){
    
    console.log(
    dispatchRes.error
    )
    
    return
    
    }
    
    setEntries(
    factoryFilter
    ? dispatchRes.data || []
    : (dispatchRes.data || [])
      .filter((item:any)=>
      isVisibleForDemoMode(
      item,
      role
      )
      )
    )
    
    const dispatchInvoices =
    new Set(
    (dispatchRes.data || [])
    .map(
    (entry:any)=>
    entry.invoice_number
    )
    .filter(Boolean)
    )
    
    setAdjustments(
    factoryFilter
    ? (adjustmentRes.data || [])
    .filter(
    (adjustment:any)=>
    dispatchInvoices.has(
    adjustment.invoice_number
    )
    )
    : adjustmentRes.data || []
    )
    
    }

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

const periodEntries = useMemo(
  () => entries.filter(entry => isInPeriod(entry.dispatch_date, from, to)),
  [entries, from, to]
)
const customerNames = [...new Set(periodEntries.map(entry => entry.customer_name).filter(Boolean))]
  .sort(compareReportNames)
const transporterNames = [...new Set(periodEntries.map(entry => entry.transporter_name).filter(name => name?.trim()))]
  .sort(compareReportNames)

if (customer && !customerNames.includes(customer)) {
  setCustomer('')
}

if (transporter && !transporterNames.includes(transporter)) {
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
adjustments.filter(adjustment =>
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
    <RoleGuard
allowedRoles={[
'Admin',
'accounts',
'demo'
]}
allowDadiFactory
>

    <div className='p-4 md:p-6 space-y-6'>
    
    <div className='flex flex-col md:flex-row justify-between gap-4'>
    
    <div>
    
    <p className='text-slate-500'>
    Production Management
    </p>
    
    <h1 className='text-4xl font-bold'>
    Dispatch Reports
    </h1>
    
    </div>
    
    <div className='space-y-3'>

<div className='flex gap-3'>

<button
onClick={()=>
setMode('detailed')
}
className={`px-5 py-3 rounded-xl transition ${
mode==='detailed'
?'bg-slate-900 text-white'
:'bg-white border'
}`}
>
Detailed
</button>

<button
onClick={()=>
setMode('summary')
}
className={`px-5 py-3 rounded-xl transition ${
mode==='summary'
?'bg-slate-900 text-white'
:'bg-white border'
}`}
>
Summary
</button>

</div>

<div className='flex gap-3'>

<button
onClick={()=>
setPeriod('month')
}
className={`px-5 py-3 rounded-xl transition ${
period==='month'
?'bg-blue-600 text-white'
:'bg-white border'
}`}
>
This Month
</button>

<button
onClick={()=>
setPeriod('lastMonth')
}
className={`px-5 py-3 rounded-xl transition ${
period==='lastMonth'
?'bg-blue-600 text-white'
:'bg-white border'
}`}
>
Last Month
</button>

<button
onClick={()=>
setPeriod('custom')
}
className={`px-5 py-3 rounded-xl transition ${
period==='custom'
?'bg-blue-600 text-white'
:'bg-white border'
}`}
>
Custom Range
</button>

</div>

</div>
    
    </div>
    
    <div className='bg-white rounded-3xl p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3'>
    
    <input
    placeholder='Search'
    value={search}
    onChange={e=>
    setSearch(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    />
    
    <select
    value={customer}
    onChange={e=>
    setCustomer(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    >
    <option value=''>
    All Customers
    </option>
    
    {customerNames.map(
    (v:any)=>(
    <option
    key={v}
    >
    {v}
    </option>
    )
    )}
    
    </select>
    
    <select
    value={factory}
    onChange={e=>
    setFactory(
    e.target.value
    )
    }
    disabled={userFactory !== ''}
    className='border rounded-xl p-3'
    >
    <option value=''>
    {userFactory || 'All Factories'}
    </option>
    
    {values(
    'factory'
    ).map(
    (v:any)=>(
    <option
    key={v}
    >
    {v}
    </option>
    )
    )}
    
    </select>
    
    <select
    value={bagType}
    onChange={e=>
    setBagType(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    >
    <option value=''>
    All Bag Types
    </option>
    
    {values(
    'bag_type'
    ).map(
    (v:any)=>(
    <option
    key={v}
    >
    {v}
    </option>
    )
    )}
    
    </select>
    
    <select
    value={bagName}
    onChange={e=>
    setBagName(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    >
    <option value=''>
    All Bag Names
    </option>
    
    {values(
    'bag_name'
    ).map(
    (v:any)=>(
    <option
    key={v}
    >
    {v}
    </option>
    )
    )}
    
    </select>
    
    <select
    value={mesh}
    onChange={e=>
    setMesh(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    >
    <option value=''>
    All Mesh
    </option>
    
    {values(
    'mesh'
    ).map(
    (v:any)=>(
    <option
    key={v}
    >
    {v}
    </option>
    )
    )}
    
    </select>

    <select
value={transporter}
onChange={e=>
setTransporter(
e.target.value
)
}
className='border rounded-xl p-3'
>

<option value=''>
All Transporters
</option>

{transporterNames.map(
(v:any)=>(
<option
key={v}
>
{v}
</option>
)
)}

</select>

<select
value={freightType}
onChange={e=>
setFreightType(
e.target.value
)
}
className='border rounded-xl p-3'
>

<option value=''>
All Freight Types
</option>

<option value='Advance'>
Advance
</option>

<option value='To be Paid'>
To be Paid
</option>

</select>

    <select
value={loadingStatus}
onChange={e=>
setLoadingStatus(
e.target.value
)
}
className='border rounded-xl p-3'
>

<option value=''>
All Loading Status
</option>

<option value='pending'>
Pending
</option>

<option value='cleared'>
Cleared
</option>
</select>
    
    
    <input
    type='date'
    value={fromDate}
    onChange={e=>
    {
    setFromDate(
    e.target.value
    )
    setPeriod(
    'custom'
    )
    }
    }
    className='border rounded-xl p-3'
    />

    
    <input
    type='date'
    value={toDate}
    onChange={e=>
    {
    setToDate(
    e.target.value
    )
    setPeriod(
    'custom'
    )
    }
    }
    className='border rounded-xl p-3'
    />
    
    </div>
    
    <h2 className='text-xl font-bold text-slate-800 mb-2'>
Dispatch Overview
</h2>

<div className='grid grid-cols-1 md:grid-cols-4 gap-4'>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>
    
    <p>
    Total Dispatch Qty
    </p>
    
    <h1 className='text-4xl font-bold mt-2'>
    {formatMT(totalQty)}
    </h1>
    
    </div>
    
    <div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>
    
    <p>
    Dispatch Entries
    </p>
    
    <h1 className='text-4xl font-bold mt-2'>
    {totalEntries}
    </h1>
    
    </div>
    
    <div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>
    
    <p>
    Customers Served
    </p>
    
    <h1 className='text-4xl font-bold mt-2'>
    {totalCustomers}
    </h1>
    
    </div>

    <div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Dispatch Bags
</p>

<h1 className='text-4xl font-bold mt-2'>
{formatBags(totalDispatchBags)}
</h1>

</div>

</div>

<h2 className='text-lg font-bold mt-8'>
Freight & Loading
</h2>

<div className='grid grid-cols-1 md:grid-cols-4 gap-4'>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Total Freight
</p>

<h1 className='text-4xl font-bold mt-2'>
{formatCurrency(totalFreight)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Loading Amount
</p>

<h1 className='text-4xl font-bold mt-2'>
{formatCurrency(totalLoadingAmount)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Loading Pending
</p>

<h1 className='text-4xl font-bold mt-2'>
{totalLoadingPending}
</h1>

</div>


<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Total Vasuli
</p>

<h1 className='text-3xl font-bold text-green-700'>
{formatCurrency(totalVasuli)}
</h1>

</div>

</div>


<h2 className='text-lg font-bold mt-8'>
Sales Summary
</h2>

<div className='grid grid-cols-1 md:grid-cols-5 gap-4'>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Gross Sales
</p>

<h1 className='text-3xl font-bold text-blue-600'>
{formatCurrency(totalSales)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Credit Notes
</p>

<h1 className='text-3xl font-bold text-red-600'>
{formatCurrency(totalCreditNotes)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Debit Notes
</p>

<h1 className='text-3xl font-bold text-green-600'>
{formatCurrency(totalDebitNotes)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Net Adjustment
</p>

<h1 className='text-4xl font-bold mt-2'>
{formatCurrency(netAdjustment)}
</h1>

</div>

<div className='bg-white p-6 rounded-3xl shadow-sm border min-h-[140px] flex flex-col justify-center'>

<p>
Net Sales
</p>

<h1 className='text-3xl font-bold text-purple-700'>
{formatCurrency(netSales)}
</h1>

</div>

</div>




    <div className='flex flex-col md:flex-row justify-between gap-3'>
    
    {mode==='summary' &&
    
    <select
    value={summaryBy}
    onChange={e=>
    setSummaryBy(
    e.target.value
    )
    }
    className='border rounded-xl p-3'
    >
    
    <option value='customer'>
    Customer
    </option>
    
    <option value='factory'>
    Factory
    </option>
    
    <option value='bag_type'>
    Bag Type
    </option>
    
    <option value='bag_name'>
    Bag Name
    </option>
    
    <option value='mesh'>
    Mesh
    </option>
    
    <option value='vehicle'>
    Vehicle
    </option>
    <option value='transporter'>
Transporter
</option>

<option value='freight_type'>
Freight Type
</option>
    
    </select>
    
    }
    
    <button
    onClick={()=>
    exportExcel(
    mode==='detailed'
    ?filtered
    :summary,
    'dispatch-report'
    )
    }
    className='bg-slate-900 text-white px-5 py-3 rounded-xl'
    >
    Export Excel
    </button>
    
    </div>
    
    {mode==='summary' &&
    
    <div className='bg-white rounded-3xl p-4 md:p-6 overflow-x-auto'>
    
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
    
    <div className='bg-white rounded-3xl overflow-x-auto'>
    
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

<th className='p-4'>Transporter</th>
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
<td colSpan={23} className='p-4'>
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
<td colSpan={23} className='p-4 font-semibold text-slate-700'>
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
    
    </div>
    </RoleGuard>
    
    )
    
    }

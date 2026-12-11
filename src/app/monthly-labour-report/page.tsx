'use client'

import { EmptyState, FormField, MetricStrip, PageHeader, type TotalsStatus } from '@/components/erp-ui'
import { ExcelButton, ReportFilters, ReportReadFailure } from '@/components/report-controls'
import { fetchComplete } from '@/lib/complete-read'

import {
useEffect,
useMemo,
useState
} from 'react'

import * as XLSX
from 'xlsx'

import RoleGuard
from '@/components/RoleGuard'

import { supabase }
from '@/lib/supabase'
import {
formatCurrency,
} from '@/lib/formatters'
import {
isVisibleForDemoMode,
} from '@/lib/permissions'

export default function MonthlyLabourReportPage() {
  return <RoleGuard allowedRoles={['Admin', 'production', 'demo']}>
    {profile => <MonthlyLabourReport userFactory={profile.factory || ''} role={profile.role || ''} />}
  </RoleGuard>
}

function MonthlyLabourReport({ userFactory, role }: { userFactory: string; role: string }) {

const [entries,setEntries] =
useState<any[]>([])
const [status, setStatus] = useState<TotalsStatus>('loading')
const [attempt, setAttempt] = useState(0)

const [factories,setFactories] =
useState<any[]>([])

const [factory,setFactory] =
useState(userFactory)

const currentDate =
new Date()

const [month,setMonth] =
useState(
String(
currentDate.getMonth()+1
).padStart(2,'0')
)

const [year,setYear] =
useState(
String(
currentDate.getFullYear()
)
)

useEffect(() => {
  const controller = new AbortController()

  async function loadReport() {
    try {
      const [factoryRows, entryRows] = await Promise.all([
        fetchComplete(() => supabase.from('factory_master').select('factory_name', { count: 'exact' })
          .order('factory_name'), row => row.factory_name, controller.signal),
        fetchComplete(() => {
          const query = supabase.from('production_entries')
            .select('id,production_date,factory,labour_name,bag_type,mesh,quantity,rate,amount', { count: 'exact' })
            .order('production_date', { ascending: false }).order('id')
          return userFactory ? query.eq('factory', userFactory) : query
        }, row => row.id, controller.signal),
      ])
      if (!controller.signal.aborted) {
        setFactories(factoryRows.filter(row => isVisibleForDemoMode(row, role)))
        setEntries(entryRows.filter(row => isVisibleForDemoMode(row, role)))
        setStatus('ready')
      }
    } catch {
      if (!controller.signal.aborted) setStatus('unavailable')
    }
  }

  void loadReport()
  return () => controller.abort()
}, [role, userFactory, attempt])


    const filtered =
useMemo(()=>entries.filter(e=>{

const entryDate =
new Date(
e.production_date
)

const selectedDate =
new Date(
Number(year),
Number(month)-1,
1
)

if(
entryDate.getMonth() !== selectedDate.getMonth() ||
entryDate.getFullYear() !== selectedDate.getFullYear()
){
return false
}

const selectedFactory =
userFactory || factory

if(
selectedFactory &&
e.factory !== selectedFactory
){
return false
}

return true

}),[
entries,
factory,
userFactory,
month,
year
])


const reportData =
useMemo(()=>{

const grouped:any = {}

filtered.forEach(
    (entry:any)=>{

const key =

`${entry.labour_name}__${entry.bag_type}__${entry.rate}`

if(
!grouped[key]
){

grouped[key] = {

labour_name:
entry.labour_name,

bag_type:
entry.bag_type,

rate:
Number(
entry.rate || 0
),

quantity:0,

amount:0,

meshes:
new Set()

}

}

grouped[key]
.quantity +=
Number(
entry.quantity || 0
)

grouped[key]
.amount +=
Number(
entry.amount || 0
)

grouped[key]
.meshes.add(
entry.mesh
)

}
)

return Object.values(
grouped
).map(
(item:any)=>({

...item,

meshes:
Array.from(
item.meshes
)
.sort()
.join(', ')

})
)
.sort(
(a:any,b:any)=>

b.amount -
a.amount
)

},[
filtered
])
const totalAmount =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.amount || 0
),
0
)

const labourGroups =
useMemo(()=>{

const groups:any = {}

reportData.forEach(
(row:any)=>{

if(
!groups[
row.labour_name
]
){

groups[
row.labour_name
] = []

}

groups[
row.labour_name
].push(row)

}
)

return groups

},[
reportData
])

const totalQuantity =
filtered.reduce(
(sum,e)=>
sum +
Number(
e.quantity || 0
),
0
)

const totalLabours =

new Set(

reportData.map(
(row:any)=>
row.labour_name
)

).size

function exportExcel(){

    const rows:any[] = []
    
    rows.push([
    'MONTHLY LABOUR REPORT'
    ])
    
    rows.push([
    `Factory : ${factory || userFactory}`
    ])
    
    rows.push([
    `Month : ${month}`
    ])
    
    rows.push([
    `Year : ${year}`
    ])
    
    rows.push([])
    
    Object.entries(
    labourGroups
    ).forEach(
    ([labour,data]:any)=>{
    
    rows.push([
    labour
    ])
    
    rows.push([
    'Bag Type',
    'Meshes',
    'Rate',
    'Quantity',
    'Amount'
    ])
    
    data.forEach(
    (row:any)=>{
    
    rows.push([
    
    row.bag_type,
    
    row.meshes,
    
    row.rate,
    
    row.quantity,
    
    row.amount
    
    ])
    
    }
    )
    
    rows.push([
    
    'TOTAL',
    
    '',
    
    '',
    
    data.reduce(
    (a:any,b:any)=>
    a+b.quantity,
    0
    ),
    
    data.reduce(
    (a:any,b:any)=>
    a+b.amount,
    0
    )
    
    ])
    
    rows.push([])
    
    }
    )
    
    const ws =
    XLSX.utils.aoa_to_sheet(
    rows
    )
    
    const wb =
    XLSX.utils.book_new()
    
    XLSX.utils.book_append_sheet(
    wb,
    ws,
    'Labour Report'
    )
    
    XLSX.writeFile(
    
    wb,
    
    `Labour_Report_${month}_${year}.xlsx`
    
    )
    
    }

return (

<div className="min-h-screen p-4 md:p-6">

<div className="max-w-7xl mx-auto">

<PageHeader eyebrow="Production" title="Monthly Labour Report" actions={<ExcelButton disabled={status !== 'ready' || !year} onClick={exportExcel} />} />
{status === 'unavailable' && <ReportReadFailure message="Could not load all labour records."
  onRetry={() => { setStatus('loading'); setAttempt(value => value + 1) }} />}
<ReportFilters>
  <FormField label="Month"><select value={month} onChange={event => setMonth(event.target.value)}>
    {Array.from({ length: 12 }, (_, index) => {
      const value = String(index + 1).padStart(2, '0')
      return <option key={value} value={value}>{new Date(2024, index, 1).toLocaleDateString('en-IN', { month: 'long' })}</option>
    })}
  </select></FormField>
  <FormField label="Year"><input type="number" value={year} onChange={event => setYear(event.target.value)} /></FormField>
  <FormField label="Factory"><select value={factory} disabled={Boolean(userFactory)} onChange={event => setFactory(event.target.value)}>
    <option value="">Select factory</option>
    {factories.map(item => <option key={item.factory_name} value={item.factory_name}>{item.factory_name}</option>)}
  </select></FormField>
</ReportFilters>
<div className="mt-5"><MetricStrip status={year ? status : 'unavailable'} items={[
  { label: "Total labour amount", value: formatCurrency(totalAmount) },
  { label: "Total bags", value: totalQuantity.toLocaleString('en-IN') },
  { label: "Workers", value: totalLabours },
]} /></div>
<div className="mt-5">
{status === 'loading' && <p className="erp-results-loading" role="status">Loading records…</p>}
{status === 'ready' && year && filtered.length === 0 && <EmptyState title="No matching records" description="Try a different month or factory." />}
{
Object.entries(
labourGroups
).map(
([labour,rows]:any)=>(

<div
key={labour}
className="
bg-white
rounded-3xl
border
border-slate-200
overflow-hidden
mb-8
shadow-sm
"
>

<div className="p-5 bg-slate-50">

<h2 className="text-2xl font-bold">
{labour}
</h2>

</div>

<div className="erp-report-table"><table className="min-w-[580px] w-full">

<thead>

<tr>

<th className="p-4 text-left">
Bag Type
</th>

<th className="p-4 text-left">
Meshes
</th>

<th className="p-4 text-right">
Rate
</th>

<th className="p-4 text-right">
Qty
</th>

<th className="p-4 text-right">
Amount
</th>

</tr>

</thead>

<tbody>

{
rows.map(
(row:any,index:number)=>(

<tr
key={index}
className="
border-t
border-slate-100
"
>

<td className="p-4">
{row.bag_type}
</td>

<td className="p-4">
{row.meshes}
</td>

<td className="p-4 text-right">
{formatCurrency(row.rate)}
</td>

<td className="p-4 text-right">
{
row.quantity
.toLocaleString('en-IN')
}
</td>

<td className="p-4 text-right font-semibold">
{formatCurrency(row.amount)}
</td>

</tr>

)
)
}

<tr className="bg-slate-50 font-bold">

<td
colSpan={3}
className="p-4"
>
TOTAL
</td>

<td className="p-4 text-right">

{
rows.reduce(
(a:any,b:any)=>

a+b.quantity,

0
).toLocaleString('en-IN')
}

</td>

<td className="p-4 text-right">

₹{
rows.reduce(
(a:any,b:any)=>

a+b.amount,

0
).toLocaleString('en-IN')
}

</td>

</tr>

</tbody>

</table></div>

</div>

)
)
}
</div>
</div>
</div>


)

}


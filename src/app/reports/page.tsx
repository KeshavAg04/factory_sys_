'use client'

import { RecordResults } from '@/components/record-results'
import { productionRecord } from '@/lib/record-display'

import { FormField, MetricStrip, PageHeader } from '@/components/erp-ui'
import { ExcelButton, ReportDates, ReportFilters, ReportModeSwitch, ReportReadFailure, ReportSelect, type ReportPeriod } from '@/components/report-controls'
import { readReportLinkFilters } from '@/lib/dashboard'
import { Fragment, useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import {
groupByFinancialYearAndMonth
} from '@/lib/financialYear'
import {
dateValue,
fetchProductionEntries,
monthBounds,
productionTons,
sumProductionQuantity,
sumProductionTons,
type ProductionEntry,
} from '@/lib/productionReporting'
import {
formatBags,
formatCurrency,
formatDateDisplay,
formatMT,
} from '@/lib/formatters'
import RoleGuard
from '@/components/RoleGuard'
import ReportSortHeader from '@/components/ReportSortHeader'
import { compareReportNames, sortReportSummary, useReportSummarySort } from '@/lib/reportSorting'

const summaryColumns = [
  ['name', 'Category'],
  ['qty', 'Bags'],
  ['tons', 'Goods (MT)'],
  ['amount', 'Amount'],
] as const

type ProductionSummaryRow = {
  name: string | null | undefined
  qty: number
  tons: number
  amount: number
}

export default function ReportsPage() {
  return <RoleGuard allowedRoles={['Admin', 'production', 'demo']}>
    {profile => <ProductionReport role={profile.role || ''} userFactory={profile.factory || ''} />}
  </RoleGuard>
}

function ProductionReport({ role, userFactory }: { role: string; userFactory: string }) {
const [query] = useState(readReportLinkFilters)
const [entries,setEntries]=useState<ProductionEntry[]>([])
const [mode,setMode]=useState<'detailed'|'summary'>('detailed')
const [summaryBy,setSummaryBy]=useState('bag_name')
const { sort, changeSort } = useReportSummarySort<Exclude<keyof ProductionSummaryRow, 'name'>>()
const [search,setSearch]=useState('')
const [factory,setFactory]=useState(userFactory || query.get('factory') || '')
const [machine,setMachine]=useState(query.get('machine') || '')
const [labour,setLabour]=useState(query.get('labour') || '')
const [shift,setShift]=useState('')
const [mesh,setMesh]=useState('')
const [bagType,setBagType]=useState('')
const [bagName,setBagName]=useState(query.get('bagName') || '')
const [period,setPeriod]=useState<ReportPeriod>(query.get('period') === 'custom' ? 'custom' : 'month')
const [fromDate,setFromDate]=useState(period === 'custom' ? query.get('from') || '' : '')
const [toDate,setToDate]=useState(period === 'custom' ? query.get('to') || '' : '')
const [labourExact, setLabourExact] = useState(Boolean(query.get('labour')))
const [loadError, setLoadError] = useState(false)
const [loaded, setLoaded] = useState(false)
const [attempt, setAttempt] = useState(0)
const retry = () => { setLoaded(false); setLoadError(false); setAttempt(value => value + 1) }
const [expandedFinancialYears,setExpandedFinancialYears] =
useState<Record<string,boolean>>({})

useEffect(() => {
  const controller = new AbortController()
  async function load() {
    try {
      const data = await fetchProductionEntries(userFactory, role, true, controller.signal)
      if (!controller.signal.aborted) setEntries(data)
    } catch {
      if (!controller.signal.aborted) setLoadError(true)
    } finally {
      if (!controller.signal.aborted) setLoaded(true)
    }
  }
  void load()
  return () => controller.abort()
}, [role, userFactory, attempt])

const invalidRange = period === 'custom' && Boolean(fromDate && toDate && fromDate > toDate)

const values = (key: keyof ProductionEntry) => [...new Set(entries.map(entry => entry[key]).filter((value): value is string => typeof value === 'string' && Boolean(value)))]

const periodEntries=useMemo(()=>{
 const bounds =
 period==='custom'
 ? {
  from:fromDate,
  to:toDate
 }
 : period==='month'
 ? monthBounds(0)
 : monthBounds(-1)

 return entries.filter(e=>{
    const entryDate = dateValue(e.production_date)
    return (!bounds.from || entryDate >= bounds.from) &&
      (!bounds.to || entryDate <= bounds.to)
   })
},[entries,period,fromDate,toDate])

const labourNames = [...new Set(periodEntries.map(e=>e.labour_name).filter(Boolean))]
  .sort(compareReportNames)

const filtered=useMemo(()=>periodEntries.filter(e=>{
    if(search && !JSON.stringify(e).toLowerCase().includes(search.toLowerCase())) return false
    if(factory && e.factory!==factory) return false
    if(machine && e.machine!==machine) return false
    if(labour && (labourExact ? e.labour_name !== labour : !(e.labour_name||'').toLowerCase().includes(labour.toLowerCase()))) return false
    if(shift && e.shift!==shift) return false
    if(mesh && e.mesh!==mesh) return false
    if(bagType && e.bag_type!==bagType) return false
    if(bagName && e.bag_name!==bagName) return false
   
    return true
   
   }),[
    periodEntries,
    search,
    factory,
    machine,
    labour,
    labourExact,
    shift,
    mesh,
    bagType,
    bagName
   ])

const totalQty=sumProductionQuantity(filtered)
const totalMt=sumProductionTons(filtered)
const totalAmount=filtered.reduce((a,b)=>a+Number(b.amount||0),0)
const totalEntries = filtered.length

const financialYearGroups =
useMemo(
()=>groupByFinancialYearAndMonth(
filtered,
(entry:any)=>entry.production_date,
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

const summary = sortReportSummary(Object.values(filtered.reduce<Record<string, ProductionSummaryRow>>((acc,e)=>{
 let key: string | null | undefined
 switch(summaryBy){
 case 'bag_type': key=e.bag_type; break
 case 'bag_type_name': key=`${e.bag_type}-${e.bag_name}`; break
 case 'bag_mesh': key=`${e.bag_type} (${e.mesh})`; break
 case 'labour': key=e.labour_name; break
 case 'machine': key=e.machine; break
 case 'factory': key=e.factory; break
 case 'shift': key=e.shift; break
 case 'mesh': key=e.mesh; break
 default:key=e.bag_name
 }
 const group = String(key)
 const row = acc[group] ??= { name:key,qty:0,tons:0,amount:0 }
 row.qty+=Number(e.quantity||0)
 row.tons+=productionTons(e)
 row.amount+=Number(e.amount||0)
 return acc
},Object.create(null))), sort)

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
    'Report'
    )
    
    let fileName=name
    
    // add summary mode name
    
    if(
    mode==='summary'
    ){
    
    fileName+=
    `-${summaryBy}`
    
    }
    
    // add labour
    
    if(labour){
    
    fileName+=
    `-${labour}`
    
    }
    
    // add factory
    
    if(factory){
    
    fileName+=
    `-${factory}`
    
    }
    
    // add machine
    
    if(machine){
    
    fileName+=
    `-${machine}`
    
    }
    
    // add dates
    
    if(fromDate){
    
    fileName+=
    `-${fromDate}`
    
    }
    
    if(toDate){
    
    fileName+=
    `-to-${toDate}`
    
    }
    
    fileName=
    fileName
    .replaceAll(
    ' ',
    '-'
    )
    
    XLSX.writeFile(
    wb,
    `${fileName}.xlsx`
    )
    
    }

return <div className='p-4 md:p-6 space-y-6'>
<PageHeader eyebrow="Production" title="Production Reports" actions={<><ReportModeSwitch mode={mode} onChange={setMode} /><ExcelButton disabled={!loaded || loadError || invalidRange} onClick={() => exportExcel(mode === 'detailed' ? filtered : summary, mode)} /></>} />
{loadError && <ReportReadFailure message="Could not load all production entries." onRetry={retry} />}
<ReportFilters onReset={() => { setSearch(''); setLabour(''); setLabourExact(false); setFactory(userFactory); setMachine(''); setShift(''); setMesh(''); setBagType(''); setBagName(''); setFromDate(''); setToDate(''); setPeriod('month') }} revealAdvanced={Boolean(machine || shift || mesh || bagType || bagName)} advanced={<>
  <ReportSelect label="Machine" value={machine} onChange={setMachine} options={values('machine')} all="All machines" />
  <ReportSelect label="Shift" value={shift} onChange={setShift} options={['Day', 'Night']} all="All shifts" />
  <ReportSelect label="Mesh" value={mesh} onChange={setMesh} options={values('mesh')} all="All meshes" />
  <ReportSelect label="Bag type" value={bagType} onChange={setBagType} options={values('bag_type')} all="All bag types" />
  <ReportSelect label="Bag name" value={bagName} onChange={setBagName} options={values('bag_name')} all="All bag names" />
</>}>
  <FormField label="Search"><input type="search" value={search} onChange={event => setSearch(event.target.value)} /></FormField>
  <FormField label="Labour"><input list="labours" value={labour} onChange={event => { setLabour(event.target.value); setLabourExact(false) }} /></FormField>
  <datalist id="labours">{labourNames.map(name => <option key={name} value={name ?? ''} />)}</datalist>
  <ReportSelect label="Factory" value={userFactory || factory} onChange={setFactory} options={userFactory ? [userFactory] : values('factory')} all="All factories" disabled={Boolean(userFactory)} />
  <ReportDates period={period} from={fromDate} to={toDate} onPeriod={value => {
    setPeriod(value)
    if (value !== 'custom') {
      const bounds = monthBounds(value === 'month' ? 0 : -1)
      setFromDate(bounds.from)
      setToDate(bounds.to)
    }
  }} onFrom={value => { setFromDate(value); setPeriod('custom') }} onTo={value => { setToDate(value); setPeriod('custom') }} />
</ReportFilters>

<MetricStrip status={loadError || invalidRange ? 'unavailable' : loaded ? 'ready' : 'loading'} items={[
  { label: "Total bags", value: formatBags(totalQty) },
  { label: "Goods produced", value: formatMT(totalMt) },
  { label: "Total amount", value: formatCurrency(totalAmount) },
  { label: "Production entries", value: formatBags(totalEntries) },
]} />
<RecordResults label={mode === 'summary' ? 'Production groups' : 'Production records'} loading={!loaded} unavailable={loadError || invalidRange}
  records={mode === 'summary' ? summary.map(row => ({
    key: String(row.name),
    title: row.name || 'Uncategorised',
    primary: [['Bags', formatBags(row.qty)], ['Goods', formatMT(row.tons)], ['Amount', formatCurrency(row.amount)]],
  })) : financialYearGroups.flatMap(year => year.months.flatMap(month => month.items.map(productionRecord)))}
  controls={mode === 'summary' && <>
<FormField label="Group by">
    <select value={summaryBy} onChange={event => setSummaryBy(event.target.value)}>
      <option value="bag_name">Bag Name</option><option value="bag_type">Bag Type</option>
      <option value="bag_type_name">Bag+Name</option><option value="bag_mesh">Bag+Mesh</option>
      <option value="labour">Labour</option><option value="machine">Machine</option>
      {!userFactory && <option value="factory">Factory</option>}
      <option value="shift">Shift</option><option value="mesh">Mesh</option>
    </select>
  </FormField>
    <FormField label="Sort mobile records" className="erp-mobile-sort"><select value={sort.column} onChange={event => changeSort(event.target.value as keyof ProductionSummaryRow)}>
      {summaryColumns.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></FormField>
    <button type="button" className="erp-btn-secondary erp-mobile-sort" onClick={() => changeSort(sort.column)}>
      {sort.direction === 'ascending' ? 'Ascending' : 'Descending'}
    </button>
  </>}>
{() => <>
{mode === 'summary' && (
  <div className='bg-white rounded-3xl p-4 md:p-6 erp-report-table'>
    <table className='min-w-[900px] w-full text-sm'>
      <thead className='bg-slate-100'>
        <tr>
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
        {summary.map(row => (
          <tr key={row.name} className='border-b'>
            <td className='p-4'>{row.name}</td>
            <td className='p-4 text-right'>{formatBags(row.qty)}</td>
            <td className='p-4 text-right'>{formatMT(row.tons)}</td>
            <td className='p-4 text-right'>{formatCurrency(row.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)}

{mode==='detailed' && <div className='bg-white rounded-3xl erp-report-table'><table className='min-w-[1200px] w-full text-sm'><thead className='bg-slate-100'><tr className='text-left'><th className='p-4'>Date</th><th className='p-4'>Factory</th><th className='p-4'>Machine</th><th className='p-4'>Labour</th><th className='p-4'>Shift</th><th className='p-4'>Mesh</th><th className='p-4'>Bag Name</th><th className='p-4 text-right'>Bags</th><th className='p-4 text-right'>Goods (MT)</th><th className='p-4 text-right'>Rate</th><th className='p-4 text-right'>Amount</th></tr></thead><tbody>{financialYearGroups.map((fy:any)=>{const expanded=isFinancialYearExpanded(fy.key);return <Fragment key={fy.key}><tr className='bg-slate-200'><td colSpan={11} className='p-4'><button onClick={()=>setExpandedFinancialYears(prev=>({...prev,[fy.key]:!expanded}))} className='font-bold text-slate-900'>{expanded?'v':'>'} {fy.label}</button></td></tr>{expanded && fy.months.map((month:any)=><Fragment key={month.key}><tr className='bg-slate-50'><td colSpan={11} className='p-4 font-semibold text-slate-700'>{month.label}</td></tr>{month.items.map((e:any)=><tr key={e.id} className='border-b'><td className='p-4'>{formatDateDisplay(e.production_date)}</td><td className='p-4'>{e.factory}</td><td className='p-4'>{e.machine}</td><td className='p-4'>{e.labour_name}</td><td className='p-4'>{e.shift}</td><td className='p-4'>{e.mesh}</td><td className='p-4'>{e.bag_name}</td><td className='p-4 text-right'>{formatBags(e.quantity)}</td><td className='p-4 text-right'>{formatMT(productionTons(e))}</td><td className='p-4 text-right'>{formatCurrency(e.rate)}</td><td className='p-4 text-right'>{formatCurrency(e.amount)}</td></tr>)}</Fragment>)}</Fragment>})}</tbody></table></div>}
</>}
</RecordResults>
</div>

}


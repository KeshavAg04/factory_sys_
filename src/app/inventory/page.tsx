'use client'
import { readComplete } from '@/lib/complete-read'
import { ReportReadFailure } from '@/components/report-controls'

import { RecordResults, type MobileRecord } from '@/components/record-results'

import { useEffect, useMemo, useState } from 'react'

import { FormField, MetricStrip, PageHeader, type TotalsStatus } from '@/components/erp-ui'
import { inRange } from '@/lib/dashboard'
import { monthBounds } from '@/lib/productionReporting'
import { formatBags, formatMT } from '@/lib/formatters'
import { getUserProfile } from '@/lib/getUserRole'
import { supabase } from '@/lib/supabase'

export default function InventoryPage(){

const [factories,setFactories] =
useState<string[]>([])

const [selectedFactory,setSelectedFactory] =
useState('All Factories')

const [openingStock,setOpeningStock] =
useState<any[]>([])

const [inwardEntries,setInwardEntries] =
useState<any[]>([])

const [transfers,setTransfers] =
useState<any[]>([])

const [productionEntries,setProductionEntries] =
useState<any[]>([])

const [dispatchEntries,setDispatchEntries] =
useState<any[]>([])

const [bagNames,setBagNames] =
useState<any[]>([])

const [closingData,setClosingData] =
useState<any[]>([])

const [userFactory,setUserFactory] =
useState('')

const [status, setStatus] = useState<TotalsStatus>('loading')
const [attempt, setAttempt] = useState(0)

useEffect(() => {
  const controller = new AbortController()

  async function loadData() {
    try {
      const profile = await getUserProfile()
      if (controller.signal.aborted) return
      if (!profile?.role) throw new Error('Profile unavailable')

      const [factories, names, opening, inward, transfers, production, dispatch, closing] = await Promise.all([
        readComplete(() => supabase.from('factory_master').select("factory_name", { count: 'exact' }).order('factory_name'), row => row.factory_name, controller.signal),
        readComplete(() => supabase.from('bag_name_master').select('id,bag_name', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('opening_stock').select('id,bag_name,opening_quantity,minimum_stock', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('empty_bag_inward').select('id,bag_name,factory,quantity', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('factory_transfers').select('id,bag_name,from_factory,to_factory,quantity', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('production_entries').select('id,bag_name,factory,production_date,quantity', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('dispatch_entries').select('id,bag_name,factory,dispatch_date,dispatch_bags,quantity', { count: 'exact' }).order('id'), row => row.id, controller.signal),
        readComplete(() => supabase.from('inventory_closing').select('year,month,factory,bag_name,empty_stock,finished_stock', { count: 'exact' }).order('year').order('month').order('factory').order('bag_name'), row => JSON.stringify([row.year, row.month, row.factory, row.bag_name]), controller.signal),
      ])
      if (controller.signal.aborted) return
      if ([factories, names, opening, inward, transfers, production, dispatch, closing].some(result => result.error)) {
        throw new Error('Inventory sources unavailable')
      }

      const assignedFactory = profile.factory || ''
      setUserFactory(assignedFactory)
      if (assignedFactory) setSelectedFactory(assignedFactory)
      setFactories(['All Factories', ...(factories.data || []).map(row => row.factory_name)])
      setBagNames(names.data || [])
      setOpeningStock(opening.data || [])
      setInwardEntries(inward.data || [])
      setTransfers(transfers.data || [])
      setProductionEntries(production.data || [])
      setDispatchEntries(dispatch.data || [])
      setClosingData(closing.data || [])
      setStatus('ready')
    } catch {
      if (!controller.signal.aborted) setStatus('unavailable')
    }
  }

  void loadData()
  return () => controller.abort()
}, [attempt])

const previousMonth =
new Date()

previousMonth.setMonth(
previousMonth.getMonth()-1
)

const closingMonth =
previousMonth.getMonth()+1

const closingYear =
previousMonth.getFullYear()

const inventoryData =
useMemo(()=>{

const result:any = {}

bagNames.forEach(bag=>{

    const closingRow =
closingData.find(
(item:any)=>

item.bag_name ===
bag.bag_name

&&

(
selectedFactory ===
'All Factories'

||

item.factory ===
selectedFactory
)

&&

item.month ===
closingMonth

&&

item.year ===
closingYear
)

const openingRow =
openingStock.find(
item =>
item.bag_name ===
bag.bag_name
)
    
    result[
    bag.bag_name
    ] = {
    
    bag_name:
    bag.bag_name,
    
    minimum_stock:
    Number(
    openingRow?.minimum_stock || 0
    ),
    
    opening:

closingRow

?

Number(
closingRow.empty_stock || 0
)

:

Number(
openingRow?.opening_quantity || 0
),
    
    inward:0,
    
    transferIn:0,
    
    transferOut:0,
    
    consumed:0,
    
    balance:0,
    
    openingFinished:

    Number(
    closingRow
    ?.finished_stock || 0
    ),
    
    produced:0,
    
    dispatched:0,
    
    finishedBalance:0
    
    }
    
    });
(Object.values(result) as any []).forEach(
    (item:any)=>{
    
    const bagName =
    item.bag_name
    
    const inward =
    inwardEntries.filter(
    entry=>{
    
    if(
    selectedFactory !==
    'All Factories'
    ){
    
    return (
    entry.bag_name === bagName &&
    entry.factory === selectedFactory
    )
    
    }
    
    return (
    entry.bag_name === bagName
    )
    
    }
    )
    
    item.inward =
    inward.reduce(
    (sum:number,row:any)=>
    sum +
    Number(
    row.quantity || 0
    ),
    0
    )
    
    const transferIn =
    transfers.filter(
    transfer=>{
    
    if(
    selectedFactory !==
    'All Factories'
    ){
    
    return (
    transfer.bag_name === bagName &&
    transfer.to_factory === selectedFactory
    )
    
    }
    
    return (
    transfer.bag_name === bagName
    )
    
    }
    )
    
    item.transferIn =
    transferIn.reduce(
    (sum:number,row:any)=>
    sum +
    Number(
    row.quantity || 0
    ),
    0
    )
    
    const transferOut =
    transfers.filter(
    transfer=>{
    
    if(
    selectedFactory !==
    'All Factories'
    ){
    
    return (
    transfer.bag_name === bagName &&
    transfer.from_factory === selectedFactory
    )
    
    }
    
    return (
    transfer.bag_name === bagName
    )
    
    }
    )
    
    item.transferOut =
    transferOut.reduce(
    (sum:number,row:any)=>
    sum +
    Number(
    row.quantity || 0
    ),
    0
    )
    
    const production =
    productionEntries.filter(
    entry=>{
    
    if(
    selectedFactory !==
    'All Factories'
    ){
    
    return (
    entry.bag_name === bagName &&
    entry.factory === selectedFactory
    )
    
    }
    
    return (
    entry.bag_name === bagName
    )
    
    }
    )
    
    item.consumed =
    production.reduce(
    (sum:number,row:any)=>
    sum +
    Number(
    row.quantity || 0
    ),
    0
    )
    
    item.produced =
    item.consumed
    
    const dispatch =
    dispatchEntries.filter(
    entry=>{
    
    if(
    selectedFactory !==
    'All Factories'
    ){
    
    return (
    entry.bag_name === bagName &&
    entry.factory === selectedFactory
    )
    
    }
    
    return (
    entry.bag_name === bagName
    )
    
    }
    )
    
    item.dispatched =
dispatch.reduce(
(sum:number,row:any)=>
sum +
Number(
row.dispatch_bags || 0
),
0
)
    
    item.balance =
    
    item.opening +
    item.inward +
    item.transferIn -
    item.transferOut -
    item.consumed
    
    item.finishedBalance =

item.openingFinished +

item.produced -

item.dispatched
    
    }
    )
    
    return Object.values(result) as any []
    
    },[
    bagNames,
    openingStock,
    inwardEntries,
    transfers,
    productionEntries,
    dispatchEntries,
    closingData,
    selectedFactory
    ])
    
    const totalEmptyStock =
    inventoryData.reduce(
    (sum:any,row:any)=>
    sum +
    row.balance,
    0
    )
    
    const totalFinishedStock =
    inventoryData.reduce(
    (sum:any,row:any)=>
    sum +
    row.finishedBalance,
    0
    )
    
    
    const { from, to } = monthBounds(0)
    const monthlyProduction = productionEntries
      .filter(row => (selectedFactory === 'All Factories' || row.factory === selectedFactory) && inRange(row.production_date, { from, to }))
      .reduce((sum, row) => sum + Number(row.quantity || 0), 0)
    const monthlyDispatch = dispatchEntries
      .filter(row => (selectedFactory === 'All Factories' || row.factory === selectedFactory) && inRange(row.dispatch_date, { from, to }))
      .reduce((sum, row) => sum + Number(row.quantity || 0), 0)

    const records: MobileRecord[] = inventoryData.map(row => ({
      key: row.bag_name,
      title: row.bag_name,
      meta: row.balance < row.minimum_stock ? 'Low empty packaging stock' : undefined,
      primary: [
        ['Empty bags', formatBags(row.balance)],
        ['Finished bags', formatBags(row.finishedBalance)],
        ['Minimum empty stock', formatBags(row.minimum_stock)],
      ],
      details: [
        ['Opening empty', formatBags(row.opening)], ['Inward', formatBags(row.inward)],
        ['Transfer in', formatBags(row.transferIn)], ['Transfer out', formatBags(row.transferOut)],
        ['Empty bags consumed', formatBags(row.consumed)], ['Opening finished', formatBags(row.openingFinished)],
        ['Produced', formatBags(row.produced)], ['Dispatched', formatBags(row.dispatched)],
      ],
    }))

    return (
      <div className="erp-page space-y-6">
        <PageHeader eyebrow="Inventory" title="Inventory Dashboard" description="Review empty packaging, finished bags and stock movements." actions={
          <FormField label="Factory">
            <select value={selectedFactory} onChange={event => setSelectedFactory(event.target.value)} disabled={Boolean(userFactory)}>
              {factories.map(factory => <option key={factory}>{factory}</option>)}
            </select>
          </FormField>
        } />
        {status === 'unavailable' && <ReportReadFailure message="Could not load all inventory sources."
          onRetry={() => { setStatus('loading'); setAttempt(value => value + 1) }} />}
        <MetricStrip status={status} label="Inventory totals" items={[
          { label: 'Empty packaging', value: formatBags(totalEmptyStock) + ' bags' },
          { label: 'Finished goods', value: formatBags(totalFinishedStock) + ' bags' },
          { label: 'Monthly production', value: formatBags(monthlyProduction) + ' bags' },
          { label: 'Monthly dispatch', value: formatMT(monthlyDispatch) },
        ]} />

        {status === 'ready' && <div className="bg-white rounded-3xl p-6">
        
        <h2 className="text-2xl font-bold mb-4">
        Low Stock Alerts
        </h2>
        
        <div className="space-y-3">
        
        {inventoryData
        .filter(
        (item:any)=>
        item.balance <
        item.minimum_stock
        )
        .map(
        (item:any)=>(
        <div
        key={item.bag_name}
        className="border border-red-200 bg-red-50 rounded-xl p-4"
        >
        
        <p className="font-semibold text-red-700">
        
        ⚠ {item.bag_name}
        
        </p>
        
        <p className="text-sm text-red-600">
        
        Balance:
        {' '}
        {item.balance}
        
        {' | '}
        
        Minimum:
        {' '}
        {item.minimum_stock}
        
        </p>
        
        </div>
        )
        )}
        
        {inventoryData.filter(
        (item:any)=>
        item.balance <
        item.minimum_stock
        ).length === 0 && (
        
        <p className="text-green-600">
        No Low Stock Items
        </p>
        
        )}
        
        </div>
        
        </div>}
        
        <RecordResults label="Stock by bag" loading={status === 'loading'} unavailable={status === 'unavailable'} records={records}>
<div className="bg-white rounded-3xl erp-report-table">
        
        <div className="p-6">
        
        <h2 className="text-2xl font-bold">
        Empty Bags Inventory
        </h2>
        
        </div>
        
        <table className="min-w-[1200px] w-full text-sm">
        
        <thead className="bg-slate-100">
        
        <tr>
        
        <th className="p-4 text-left">
        Bag Name
        </th>
        
        <th className="p-4 text-left">
        Opening
        </th>
        
        <th className="p-4 text-left">
        Inward
        </th>
        
        <th className="p-4 text-left">
        Transfer In
        </th>
        
        <th className="p-4 text-left">
        Transfer Out
        </th>
        
        <th className="p-4 text-left">
        Consumed
        </th>
        
        <th className="p-4 text-left">
        Balance
        </th>
        
        <th className="p-4 text-left">
        Min Stock
        </th>

        <th className="p-4 text-left">
        Status
        </th>
        
        </tr>
        
        </thead>
        
        <tbody>
        
        {inventoryData
.filter(
(item:any)=>

item.opening > 0 ||
item.inward > 0 ||
item.transferIn > 0 ||
item.transferOut > 0 ||
item.consumed > 0
)
.map(
        (item:any)=>(
        
        <tr
        key={item.bag_name}
        className="border-b"
        >
        
        <td className="p-4">
        {item.bag_name}
        </td>
        
        <td className="p-4">
        {item.opening}
        </td>
        
        <td className="p-4">
        {item.inward}
        </td>
        
        <td className="p-4">
        {item.transferIn}
        </td>
        
        <td className="p-4">
        {item.transferOut}
        </td>
        
        <td className="p-4">
        {item.consumed}
        </td>
        
        <td className="p-4 font-semibold">
        {item.balance}
        </td>
        
        <td className="p-4">
        {item.minimum_stock}
        </td>

        <td className="p-4">

        {item.balance <
        item.minimum_stock ? (

            <span className="text-red-600 font-semibold">
            LOW
            </span>

        ) : (

            <span className="text-green-600 font-semibold">
            OK
            </span>

        )}

        </td>
        
        </tr>
        
        )
        )}
        
        </tbody>
        
        </table>
        
        </div>
        
        <div className="bg-white rounded-3xl erp-report-table">
        
        <div className="p-6">
        
        <h2 className="text-2xl font-bold">
        Finished Goods Inventory
        </h2>
        
        </div>
        
        <table className="min-w-[900px] w-full text-sm">
        
        <thead className="bg-slate-100">
        
        <tr>
        
        <th className="p-4 text-left">
        Bag Name
        </th>

        <th className="p-4 text-left">
Opening Finished
</th>
        
        <th className="p-4 text-left">
        Produced
        </th>
        
        <th className="p-4 text-left">
        Dispatched Bags
        </th>
        
        <th className="p-4 text-left">
        Balance
        </th>
        
        </tr>
        
        </thead>
        
        <tbody>
        
        {inventoryData
.filter(
(item:any)=>

item.produced > 0 ||
item.dispatched > 0 ||
item.finishedBalance > 0
)
.map(
        (item:any)=>(
        
        <tr
        key={item.bag_name}
        className="border-b"
        >
        
        <td className="p-4">
        {item.bag_name}
        </td>

        <td className="p-4">
{item.openingFinished}
</td>
        
        <td className="p-4">
        {item.produced}
        </td>
        
        <td className="p-4">
        {item.dispatched}
        </td>
        
        <td className="p-4 font-semibold">
        {item.finishedBalance}
        </td>
        
        </tr>
        
        )
        )}
        
        </tbody>
        
        </table>
        
        </div>
</RecordResults>
        
        </div>
        
        )
        
        }

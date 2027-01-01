'use client'
import { LRTransport } from '@/components/lr-transport'
import { readComplete } from '@/lib/complete-read'

import { RecordResults } from '@/components/record-results'
import { dispatchRecord } from '@/lib/record-display'

import { FormField, PageHeader } from '@/components/erp-ui'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import {
  formatBags,
  formatCurrency,
  formatDateDisplay,
  formatMT,
} from '@/lib/formatters'
import {
  isVisibleForDemoMode,
} from '@/lib/permissions'
import RoleGuard from '@/components/RoleGuard'


export default function RecentDispatchPage() {

  const [entries,setEntries] =
    useState<any[]>([])

  const [loading,setLoading] =
    useState(true)

  const [visibleCount,setVisibleCount] =
    useState(25)

  const [customerFilter,setCustomerFilter] =
    useState('')

    const [customer,setCustomers]=useState<any[]>([])
    const [bagTypes,setBagTypes]=useState<any[]>([])
    const [bagNames,setBagNames]=useState<any[]>([])
    const [meshes,setMeshes]=useState<any[]>([])
    const [transporters,setTransporters]=useState<any[]>([])
    const [factories,setFactories]=useState<any[]>([])

  const [fromDate,setFromDate] =
    useState('')

  const [toDate,setToDate] =
    useState('')

  const [search,setSearch] =
    useState('')

  const [editingId,setEditingId] =
    useState<string | null>(null)

  const [editData,setEditData] =
    useState<any>({})

  const [savingEdit, setSavingEdit] = useState(false)
  const originalEntry = entries.find(entry => entry.id === editingId)
  const quantityChanged = originalEntry && editData.quantity !== originalEntry.quantity
  const salesChanged = quantityChanged || (originalEntry && editData.sales_rate !== originalEntry.sales_rate)
  const freightChanged = quantityChanged || (originalEntry && editData.freight_pmt !== originalEntry.freight_pmt)
  const salesAmount = salesChanged
    ? Number(editData.quantity || 0) * Number(editData.sales_rate || 0)
    : editData.sales_amount
  const totalFreight = freightChanged
    ? Number(editData.quantity || 0) * Number(editData.freight_pmt || 0)
    : editData.total_freight
  const storedFreightType = String(editData.freight_type ?? '').trim()
  const freightType = storedFreightType.toLowerCase() === 'advance' ? 'Advance'
    : storedFreightType.toLowerCase() === 'to be paid' ? 'To be Paid' : storedFreightType

  const [userFactory,setUserFactory] =
    useState('')

  useEffect(()=>{

    const factory =
      localStorage.getItem(
        'userFactory'
      ) || ''

    setUserFactory(factory)

    loadMasters(factory)

    fetchEntries(factory)

  },[])

  async function fetchEntries(
    factoryFilter = userFactory
  ){

    setLoading(true)
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const { data, error } = await readComplete(() => {
      const query = supabase
      .from('dispatch_entries')
      .select('*', { count: 'exact' })
      .order(
        'created_at',
        {
          ascending:false
        }
      ).order('id')
      return factoryFilter ? query.eq('factory', factoryFilter) : query
    }, row => row.id)

    if(!error){

      setEntries(
        factoryFilter
          ? data || []
          : (data || [])
            .filter((item:any)=>
              isVisibleForDemoMode(
                item,
                role
              )
            )
      )

    } else {
      setEntries([])
      toast.error('Could not load all dispatch entries. Refresh to try again.')
    }

    setLoading(false)

  }

  async function loadMasters(
    factoryFilter = userFactory
  ){
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const [
      customerRes,
      factoryRes,
      bagTypeRes,
      bagNameRes,
      meshRes,
      transporterRes
    ] = await Promise.all([
      readComplete(() => supabase
        .from('dispatch_entries')
        .select("customer_name,factory,id", { count: 'exact' }).order('id'), row => row.id),
    
      readComplete(() => supabase
        .from('factory_master')
        .select("factory_name", { count: 'exact' }).order('factory_name'), row => row.factory_name),
    
      readComplete(() => supabase
        .from('bag_type_master')
        .select("bag_type", { count: 'exact' }).order('bag_type'), row => row.bag_type),
    
      readComplete(() => supabase
        .from('bag_name_master')
        .select("bag_name,factory,id", { count: 'exact' }).order('id'), row => row.id),
    
      readComplete(() => supabase
        .from('mesh_master')
        .select("mesh_name", { count: 'exact' })
        .order('mesh_name'), row => row.mesh_name),
    
      readComplete(() => supabase
        .from('transporter_master')
        .select("transporter_name,factory,id", { count: 'exact' }).order('id'), row => row.id)
    ])
    
    setCustomers([
      ...new Map(
        (customerRes.data || [])
          .filter((x:any) =>
            isVisibleForDemoMode(
              x,
              role
            )
          )
          .filter((x:any) => x.customer_name)
          .map((x:any) => [x.customer_name, x])
      ).values()
    ])
    setFactories(
      factoryFilter
      ? (factoryRes.data || [])
        .filter(
          (item:any)=>
            item.factory_name === factoryFilter
        )
      : (factoryRes.data||[])
        .filter((item:any)=>
          isVisibleForDemoMode(
            {
              factory_name:
                item.factory_name,
            },
            role
          )
        )
    )
    setBagTypes(bagTypeRes.data||[])
    setBagNames(
      (bagNameRes.data||[])
      .filter((item:any)=>
        isVisibleForDemoMode(
          item,
          role
        )
      )
    )
    setMeshes(meshRes.data||[])
    setTransporters(
      (transporterRes.data||[])
      .filter((item:any)=>
        isVisibleForDemoMode(
          item,
          role
        )
      )
    )
    
    }

  const customers =
    [...new Set(
      entries.map(
        e=>e.customer_name
      ).filter(Boolean)
    )]

  
  const filteredEntries =
    useMemo(()=>{

      return entries.filter(entry=>{

        const matchesCustomer =
          !customerFilter ||
          entry.customer_name ===
          customerFilter


        const matchesFromDate =
          !fromDate ||
          entry.dispatch_date >=
          fromDate

        const matchesToDate =
          !toDate ||
          entry.dispatch_date <=
          toDate

          const searchValue =
          search.toLowerCase()
          
          const matchesSearch =
          
          !search ||
          
          entry.customer_name
          ?.toLowerCase()
          .includes(searchValue)
          
          ||
          
          entry.invoice_number
          ?.toLowerCase()
          .includes(searchValue)
          
          ||
          
          entry.bag_name
          ?.toLowerCase()
          .includes(searchValue)
          
          ||
          
          entry.vehicle_no
          ?.toLowerCase()
          .includes(searchValue)
          
          ||
          
          entry.dispatch_bags
?.toString()
.includes(searchValue)

||

          entry.lr_number
          ?.toLowerCase()
          .includes(searchValue)
          
          ||
          
          entry.lr_transport?.toLowerCase().includes(searchValue) ||
          entry.transporter_name
          ?.toLowerCase()
          .includes(searchValue)

        return (

          matchesCustomer &&
          matchesFromDate &&
          matchesToDate &&
          matchesSearch

        )

      })

    },[
      entries,
      customerFilter,
      fromDate,
      toDate,
      search
    ])

  async function deleteEntry(
    id:string
  ){

    const typed =
      prompt(
        'Type DELETE to remove this dispatch entry'
      )

    if(
      typed !== 'DELETE'
    ){

      toast.error(
        'Delete cancelled'
      )

      return

    }

    let query =
      supabase
      .from(
        'dispatch_entries'
      )
      .delete()
      .eq(
        'id',
        id
      )

    if(userFactory){

      query =
        query.eq(
          'factory',
          userFactory
        )

    }

    const {error} =
      await query

    if(error){

      toast.error(
        'Delete failed'
      )

      return

    }

    toast.success(
      'Dispatch deleted'
    )

    fetchEntries()

  }

  function startEdit(
    entry:any
  ){

    if(
      userFactory &&
      entry.factory !== userFactory
    ){

      toast.error(
        'You can only edit dispatches for your assigned factory.'
      )

      return

    }

    setEditingId(
      entry.id
    )

    setEditData({
      ...entry
    })

  }

  async function saveEdit(){
    if (savingEdit || !originalEntry) return

    if(
      userFactory &&
      editData.factory !== userFactory
    ){

      toast.error(
        'You can only save dispatches for your assigned factory.'
      )

      return

    }

    if (editData.lr_transport != null && !('lr_transport' in originalEntry)) {
      toast.error('LR Transport needs the database update. Apply 09_dispatch_lr_transport.sql and reload.')
      return
    }
    if (editData.lr_transport != null && (!editData.lr_transport.trim() || !editData.transporter_name?.trim())) {
      toast.error('Enter both the vehicle sender and LR Transport.')
      return
    }

    const updates = Object.fromEntries(
      Object.entries(editData).filter(([field, value]) => value !== originalEntry[field])
    )
    if (typeof updates.lr_transport === 'string') updates.lr_transport = updates.lr_transport.trim()
    if (typeof updates.transporter_name === 'string') updates.transporter_name = updates.transporter_name.trim()
    if (salesChanged) updates.sales_amount = salesAmount
    if (freightChanged) updates.total_freight = totalFreight
    if (Object.keys(updates).length === 0) {
      setEditingId(null)
      return
    }

    setSavingEdit(true)
    try {
      let query = supabase.from('dispatch_entries').update(updates).eq('id', originalEntry.id)
      if (userFactory) query = query.eq('factory', userFactory)
      const { data, error } = await query.select('id').maybeSingle()
      if (error || !data) {
        toast.error(error?.message || 'This dispatch entry could not be updated. Check your factory access.')
        return
      }
      toast.success('Dispatch updated')
      setEditingId(null)
      void fetchEntries()
    } catch {
      toast.error('Update failed. Check your connection and try again.')
    } finally {
      setSavingEdit(false)
    }
  
  }

  if(loading){

    return (

      <main className="min-h-screen flex items-center justify-center text-slate-500 text-lg">

        Loading dispatch entries...

      </main>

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

    <main className="min-h-screen bg-slate-100 p-4 md:p-6">

      <div className="max-w-7xl mx-auto">

        {/* HEADER */}

        <PageHeader eyebrow="Dispatch" title="Recent Dispatch" description="Look up and correct saved shipments." />

        {/* FILTERS */}

        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 mb-6">

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">

            <FormField label="Customer"><select
              value={customerFilter}
              onChange={(e)=>
                setCustomerFilter(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
            >

              <option value="">
                All Customers
              </option>

              {customers.map(
                (customer)=>(
                  <option
                    key={customer}
                    value={customer}
                  >
                    {customer}
                  </option>
                )
              )}

            </select></FormField>


            <FormField label="From"><input
              type="date"
              value={fromDate}
              onChange={(e)=>
                setFromDate(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
            /></FormField>

            <FormField label="To"><input
              type="date"
              value={toDate}
              onChange={(e)=>
                setToDate(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
            /></FormField>

            <FormField label="Search"><input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e)=>
                setSearch(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
            /></FormField>

          </div>

        </div>

        {/* TABLE */}

        <RecordResults label="Dispatch entries" count={filteredEntries.length} records={filteredEntries.slice(0, visibleCount).map(row => ({ ...dispatchRecord(row), actions: <><button type="button" className="erp-btn-secondary" onClick={() => startEdit(row)}>Edit</button><button type="button" className="erp-btn-danger" onClick={() => deleteEntry(row.id)}>Delete</button></> }))}>
<div className="erp-report-table bg-white rounded-3xl shadow-sm border border-slate-200">

          <table className="w-full text-sm min-w-[2400px]">

            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">

              <tr>

                <th className="p-4 text-left">
                  Date
                </th>

                <th className="p-4 text-left">
                  Customer
                </th>

                <th className="p-4 text-left">
Invoice No
</th>

                <th className="p-4 text-left">
                  Factory
                </th>

                <th className="p-4 text-left">
                  Bag Type
                </th>

                <th className="p-4 text-left">
                  Bag Name
                </th>

                <th className="p-4 text-left">
                  Mesh
                </th>

                <th className="p-4 text-left">
                  Quantity (MT)
                </th>

                <th className="p-4 text-left">
Sales Rate
</th>

<th className="p-4 text-left">
Sales Amount
</th>

                <th className="p-4 text-left">
  Dispatch Bags
</th>

                <th className="p-4 text-left">
                  Vehicle No
                </th>

                <th className="p-4 text-left">
Transporter name
</th>
<th className="p-4 text-left">LR Transport</th>

<th className="p-4 text-left">
LR No
</th>

<th className="p-4 text-left">
LR Freight
</th>

<th className="p-4 text-left">
Freight Type
</th>

<th className="p-4 text-left">
Freight PMT
</th>

<th className="p-4 text-left">
Total Freight
</th>

<th className="p-4 text-left">
Loading Amount
</th>

<th className="p-4 text-left">
Loading Status
</th>

<th className="p-4 text-left">
Vasuli
</th>

                <th className="p-4 text-left">
                  Remarks
                </th>

                <th className="p-4 text-left">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody>

              {filteredEntries
                .slice(
                  0,
                  visibleCount
                )
                .map(
                  (entry)=>(
                    <tr
                      key={entry.id}
                      className="border-b border-slate-100"
                    >

                      <td className="p-4">
                        {formatDateDisplay(entry.dispatch_date)}
                      </td>

                      <td className="p-4">
                        {entry.customer_name}
                      </td>

                      <td className="p-4">
{entry.invoice_number}
</td>

                      <td className="p-4">
                        {entry.factory}
                      </td>

                      <td className="p-4">
                        {entry.bag_type}
                      </td>

                      <td className="p-4">
                        {entry.bag_name}
                      </td>

                      <td className="p-4">
                        {entry.mesh}
                      </td>

                      <td className="p-4">
                        {formatMT(entry.quantity)}
                      </td>

                      <td className="p-4">
{formatCurrency(entry.sales_rate)}
</td>

<td className="p-4 font-semibold text-blue-700">
{formatCurrency(entry.sales_amount)}
</td>

                      <td className="p-4 font-semibold">
  {formatBags(entry.dispatch_bags)}
</td>

                      <td className="p-4">
                        {entry.vehicle_no}
                      </td>

                      <td className="p-4">
{entry.transporter_name}
</td>
<td className="p-4">{entry.lr_transport || '—'}</td>

<td className="p-4">
{entry.lr_number}
</td>

<td className="p-4">
{formatCurrency(entry.lr_freight)}
</td>

<td className="p-4">
{entry.freight_type}
</td>

<td className="p-4">
{formatCurrency(entry.freight_pmt)}
</td>

<td className="p-4 font-semibold">
{formatCurrency(entry.total_freight)}
</td>

<td className="p-4">
{formatCurrency(entry.loading_amount)}
</td>

<td className="p-4">
{
entry.loading_pending
? 'Pending'
: 'Cleared'
}
</td>

<td className="p-4 font-semibold text-green-700">
{formatCurrency(entry.vasuli)}
</td>

                      <td className="p-4">
                        {entry.remarks}
                      </td>

                      <td className="p-4 flex gap-2">

                        <button
                          onClick={()=>
                            startEdit(
                              entry
                            )
                          }
                          className="erp-btn-secondary"
                        >
                          Edit
                        </button>

                        <button
                          onClick={()=>
                            deleteEntry(
                              entry.id
                            )
                          }
                          className="erp-btn-danger"
                        >
                          Delete
                        </button>

                      </td>

                    </tr>
                  )
                )}

            </tbody>

          </table>

        </div>
</RecordResults>

        {/* LOAD MORE */}

        <div className="flex justify-center mt-6">

          {visibleCount <
            filteredEntries.length && (

            <button
              onClick={()=>
                setVisibleCount(
                  visibleCount + 25
                )
              }
              className="bg-white border border-slate-200 px-5 py-3 rounded-2xl shadow-sm"
            >
              Load More
            </button>

          )}

        </div>

        {/* EDIT MODAL */}

        {editingId && (

          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">

<div className="bg-white rounded-3xl p-5 w-full max-w-5xl max-h-[85vh] overflow-y-auto">

              <h2 className="text-2xl font-bold mb-4">
                Edit Dispatch Entry
              </h2>

              <div className="space-y-8">

{/* Dispatch Details */}

<div>

<h3 className="text-lg font-semibold mb-4">
Dispatch Details
</h3>

<div className="grid grid-cols-1 md:grid-cols-4 gap-4">

<div>

<label className="text-sm text-slate-500">
Dispatch Date
</label>

<input
type="date"
value={editData.dispatch_date || ''}
onChange={e=>
setEditData({
...editData,
dispatch_date:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

<div>

<label className="text-sm text-slate-500">
Invoice Number
</label>

<input
value={editData.invoice_number || ''}
onChange={e=>
setEditData({
...editData,
invoice_number:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

<div>

<label className="text-sm text-slate-500">
Customer
</label>

<select
  value={editData.customer_name || ''}
  onChange={(e)=>
    setEditData({
      ...editData,
      customer_name: e.target.value
    })
  }
  className="border rounded-xl p-3 w-full"
>
  {customer.map((c:any)=>(
    <option
      key={c.customer_name}
      value={c.customer_name}
    >
      {c.customer_name}
    </option>
  ))}
</select>

</div>

<div>

<label className="text-sm text-slate-500">
Factory
</label>

<select
value={editData.factory || ''}
onChange={e=>
setEditData({
...editData,
factory:e.target.value
})
}
disabled={userFactory !== ''}
className="border rounded-xl p-3 w-full"
>

{factories.map((f:any)=>

<option
key={f.factory_name}
value={f.factory_name}
>

{f.factory_name}

</option>

)}

</select>

</div>

</div>

</div>

{/* Product Details */}

<div>

<h3 className="text-lg font-semibold mb-4">
Product Details
</h3>

<div className="grid grid-cols-1 md:grid-cols-5 gap-4">

<div>

<label className="text-sm text-slate-500">
Bag Type
</label>

<select
value={editData.bag_type || ''}
onChange={e=>
setEditData({
...editData,
bag_type:e.target.value
})
}
className="border rounded-xl p-3 w-full"
>

{bagTypes.map((b:any)=>

<option
key={b.bag_type}
value={b.bag_type}
>

{b.bag_type}

</option>

)}

</select>

</div>

<div>

<label className="text-sm text-slate-500">
Bag Name
</label>

<select
value={editData.bag_name || ''}
onChange={e=>
setEditData({
...editData,
bag_name:e.target.value
})
}
className="border rounded-xl p-3 w-full"
>

{bagNames.map((b:any)=>

<option
key={b.bag_name}
value={b.bag_name}
>

{b.bag_name}

</option>

)}

</select>

</div>

<div>

<label className="text-sm text-slate-500">
Mesh
</label>

<select
value={editData.mesh || ''}
onChange={e=>
setEditData({
...editData,
mesh:e.target.value
})
}
className="border rounded-xl p-3 w-full"
>

<option value="">
Select Mesh
</option>

{meshes.map((m:any)=>

<option
key={m.mesh_name}
value={m.mesh_name}
>

{m.mesh_name}

</option>

)}

</select>

</div>

<div>

<label className="text-sm text-slate-500">
Quantity
</label>

<input
type="number"
value={editData.quantity || ''}
onChange={e=>
setEditData({
...editData,
quantity:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

<div>

<label className="text-sm text-slate-500">
Dispatch Bags
</label>

<input
type="number"
value={editData.dispatch_bags || ''}
onChange={e=>
setEditData({
...editData,
dispatch_bags:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

</div>

</div>

<div>

<h3 className="text-lg font-semibold mb-4">
Sales Details
</h3>

<div className="grid grid-cols-1 md:grid-cols-2 gap-4">

<div>

<label className="text-sm text-slate-500">
Sales Rate
</label>

<input
type="number"
value={editData.sales_rate || ''}
onChange={e=>
setEditData({
...editData,
sales_rate:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

<div>

<label className="text-sm text-slate-500">
Sales Amount
</label>

<input
readOnly
value={salesAmount ?? ''}
className="border rounded-xl p-3 w-full bg-slate-100"
/>

</div>

</div>

</div>

<div>

<h3 className="text-lg font-semibold mb-4">
Transport Details
</h3>

<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
<FormField label="Transporter name (vehicle sender)">
  <input list="transporters" value={editData.transporter_name || ''}
    onChange={e => setEditData({...editData, transporter_name: e.target.value})} />
</FormField>
<datalist id="transporters">
  {transporters.map(t => <option key={t.transporter_name} value={t.transporter_name} />)}
</datalist>
<LRTransport value={editData.lr_transport ?? null}
  missingColumn={originalEntry != null && !('lr_transport' in originalEntry)}
  onChange={name => setEditData({...editData,
    lr_transport: name === null && originalEntry?.lr_transport === undefined ? undefined : name
  })} />

<div>

<label>Vehicle Number</label>

<input
value={editData.vehicle_no || ''}
onChange={e=>
setEditData({
...editData,
vehicle_no:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

<div>

<label>LR Number</label>

<input
value={editData.lr_number || ''}
onChange={e=>
setEditData({
...editData,
lr_number:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>
</div>
</div>

<div>

<h3 className="text-lg font-semibold mb-4">
Freight Details
</h3>

<div className="grid grid-cols-1 md:grid-cols-4 gap-4">
<div>

<label htmlFor="edit-dispatch-freight-type">Freight Type</label>

<select
id="edit-dispatch-freight-type"
value={freightType}
onChange={e=>
setEditData({
...editData,
freight_type:e.target.value
})
}
className="border rounded-xl p-3 w-full"
>

<option value="" disabled>Select freight type</option>
{freightType && freightType !== 'Advance' && freightType !== 'To be Paid' &&
  <option value={freightType}>{freightType}</option>}
<option value="Advance">Advance</option>
<option value="To be Paid">To be Paid</option>

</select>

</div>
<div>

<label>LR Freight</label>

<input
type="number"
value={editData.lr_freight || ''}
onChange={e=>
setEditData({
...editData,
lr_freight:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>
<div>

<label>Freight PMT</label>

<input
type="number"
value={editData.freight_pmt || ''}
onChange={e=>
setEditData({
...editData,
freight_pmt:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>
<div>

<label>Total Freight</label>

<input
readOnly
value={totalFreight ?? ''}
className="border rounded-xl p-3 w-full bg-slate-100"
/>

</div>

</div>

</div>
<div>

<h3 className="text-lg font-semibold mb-4">
Loading & Payment
</h3>

<div className="grid grid-cols-1 md:grid-cols-4 gap-4">
<div>

<label>Loading Amount</label>

<input
type="number"
value={editData.loading_amount || ''}
onChange={e=>
setEditData({
...editData,
loading_amount:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>
<div>

<label className="block mb-2">
Loading Pending
</label>

<input
type="checkbox"
checked={editData.loading_pending || false}
onChange={e=>
setEditData({
...editData,
loading_pending:e.target.checked
})
}
/>

</div>
<div>

<label>Vasuli</label>

<input
type="number"
value={editData.vasuli || ''}
onChange={e=>
setEditData({
...editData,
vasuli:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>
<div>

<label>Remarks</label>

<input
value={editData.remarks || ''}
onChange={e=>
setEditData({
...editData,
remarks:e.target.value
})
}
className="border rounded-xl p-3 w-full"
/>

</div>

</div>

</div>

</div>

              <div className="erp-edit-actions flex gap-3 mt-6">

                <button
                  onClick={saveEdit}
                  disabled={savingEdit}
                  className="erp-btn-primary"
                >
                  {savingEdit ? 'Saving…' : 'Save'}
                </button>

                <button
                  onClick={()=>
                    setEditingId(null)
                  }
                  disabled={savingEdit}
                  className="bg-slate-200 px-5 py-3 rounded-2xl"
                >
                  Cancel
                </button>

              </div>

            </div>

          </div>

                )}
                </div>
        

    </main>
    </RoleGuard>

  )

}

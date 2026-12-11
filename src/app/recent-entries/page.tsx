'use client'
import { readComplete } from '@/lib/complete-read'

import { RecordResults } from '@/components/record-results'
import { productionRecord } from '@/lib/record-display'

import { FormField, PageHeader } from '@/components/erp-ui'

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import {
  findProductionRate,
  getProductionRate,
  RateMasterRow,
} from '@/lib/productionRate'
import {
  formatCurrency,
  formatDateDisplay,
} from '@/lib/formatters'
import toast from 'react-hot-toast'
import RoleGuard
from '@/components/RoleGuard'
import {
  isVisibleForDemoMode,
} from '@/lib/permissions'

export default function RecentEntriesPage() {

  const [entries, setEntries] =
    useState<any[]>([])

  const [loading, setLoading] =
    useState(true)

  const [visibleCount, setVisibleCount] =
    useState(25)

  // FILTERS

  const [factoryFilter, setFactoryFilter] =
    useState('')

  const [machineFilter, setMachineFilter] =
    useState('')

  const [labourFilter, setLabourFilter] =
    useState('')

  const [shiftFilter, setShiftFilter] =
    useState('')

  const [dateFilter, setDateFilter] =
    useState('')

  const [search, setSearch] =
    useState('')
  
    const [userFactory,setUserFactory] =
    useState('')


  // EDIT

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [editData, setEditData] =
    useState<any>({})

  const [meshes, setMeshes] =
    useState<string[]>([])

  const [bagTypes, setBagTypes] =
    useState<string[]>([])

  const [bagNames, setBagNames] =
    useState<
      { id: string; bag_name: string }[]
    >([])

  const [rates, setRates] =
    useState<RateMasterRow[]>([])

    const fetchMasters = async () => {
      const role =
        localStorage.getItem(
          'userRole'
        ) || ''

      const [bagNameRes, rateRes] =
        await Promise.all([
          readComplete(() => supabase
            .from('bag_name_master')
            .select("*", { count: 'exact' }).order('id'), row => row.id),
          readComplete(() => supabase
            .from('rate_master')
            .select('id,mesh,bag_type,rate,factory', { count: 'exact' }).order('id'), row => row.id),
        ])
      if (bagNameRes.error || rateRes.error) toast.error('Could not load all entry options. Refresh to try again.')

      setMeshes([
        ...new Set(
          (rateRes.data || []).map(
          (item: { mesh: string; factory?: string | null }) =>
            item
          )
          .filter(
            (item) =>
              isVisibleForDemoMode(
                item,
                role
              )
          )
          .map(
            (item: { mesh: string }) =>
              item.mesh
          )
        ),
      ])

      setBagTypes([
        ...new Set(
          (rateRes.data || [])
          .filter(
            (item: { factory?: string | null }) =>
              isVisibleForDemoMode(
                item,
                role
              )
          )
          .map(
            (item: { bag_type: string }) =>
              item.bag_type
          )
        ),
      ])

      setBagNames(
        (bagNameRes.data || [])
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
      )

      setRates(
        (rateRes.data || [])
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
      )
    }

    const fetchEntries = async (
      factoryFilter = ''
      ) => {

    setLoading(true)
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const { data, error } =
      await readComplete(() => supabase
        .from('production_entries')
        .select("*", { count: 'exact' })
        .order('created_at', {
          ascending: false,
        }).order('id'), row => row.id)

        if (!error) {

          const filteredData =
        
            factoryFilter
        
              ? (data || []).filter(
                  row =>
                  row.factory ===
                  factoryFilter
                )
        
              : (data || [])
                .filter(
                  row =>
                    isVisibleForDemoMode(
                      row,
                      role
                    )
                )
        
          setEntries(
            filteredData
          )
        
        } else {
          setEntries([])
          toast.error('Could not load all production entries. Refresh to try again.')
        }

    setLoading(false)
  }

    useEffect(() => {

      const factory =
        localStorage.getItem(
          'userFactory'
        ) || ''

      setUserFactory(factory)

      fetchEntries(factory)

      fetchMasters()

    }, [])

  // FILTER VALUES

  const factories =
    [...new Set(
      entries.map(
        (entry) => entry.factory
      )
    )]

  const machines =
    [...new Set(
      entries.map(
        (entry) => entry.machine
      )
    )]

  const labours =
    [...new Set(
      entries.map(
        (entry) => entry.labour_name
      )
    )]

  // FILTERED ENTRIES

  const filteredEntries =
  useMemo(() => {

    return entries.filter((entry) => {

      const matchesFactory =
        !factoryFilter ||
        entry.factory === factoryFilter

      const matchesMachine =
        !machineFilter ||
        entry.machine === machineFilter

      const matchesLabour =
        !labourFilter ||
        entry.labour_name === labourFilter

      const matchesShift =
        !shiftFilter ||
        entry.shift === shiftFilter

      const matchesDate =
        !dateFilter ||
        entry.production_date === dateFilter

      const matchesSearch =
        !search ||

        entry.bag_name
          ?.toLowerCase()
          .includes(search.toLowerCase()) ||

        entry.labour_name
          ?.toLowerCase()
          .includes(search.toLowerCase())

          return (

            matchesFactory &&
            matchesMachine &&
            matchesLabour &&
            matchesShift &&
            matchesDate &&
            matchesSearch
          
          )

    })

  }, [
    entries,
    factoryFilter,
    machineFilter,
    labourFilter,
    shiftFilter,
    dateFilter,
    search
  ])
  // DELETE

  const deleteEntry = async (
    id: string
  ) => {

    const confirmDelete =
      confirm(
        'Delete this entry?'
      )

    if (!confirmDelete) return

    const { error } =
      await supabase
        .from('production_entries')
        .delete()
        .eq('id', id)

    if (!error) {

      toast.success(
        'Entry deleted'
      )

      fetchEntries()
    }
  }

  // EDIT

  const startEdit = (
    entry: any
  ) => {

    setEditingId(entry.id)

    setEditData({
      ...entry,
    })
  }

  const updateEditData = (
    updates: Record<
      string,
      string | number
    >
  ) => {

    const nextData = {
      ...editData,
      ...updates,
    }

    const shouldRecalculate =
      Object.prototype.hasOwnProperty.call(
        updates,
        'quantity'
      ) ||
      Object.prototype.hasOwnProperty.call(
        updates,
        'mesh'
      ) ||
      Object.prototype.hasOwnProperty.call(
        updates,
        'bag_type'
      )

    if (shouldRecalculate) {

      const currentRate =
        findProductionRate(
          rates,
          nextData.mesh,
          nextData.bag_type
        )

      if (currentRate !== null) {

        nextData.rate =
          currentRate

        nextData.amount =
          Number(
            nextData.quantity || 0
          ) * currentRate

      } else {

        nextData.rate = 0

        nextData.amount = 0
      }
    }

    setEditData(nextData)
  }

  const saveEdit = async () => {

    const currentRate =
      await getProductionRate(
        supabase,
        editData.mesh,
        editData.bag_type
      )

    if (currentRate === null) {

      toast.error(
        'Rate not found for selected Mesh & Bag Type'
      )

      return
    }

    const amount =
      Number(editData.quantity || 0) *
      currentRate

    const { error } =
      await supabase
        .from('production_entries')
        .update({
          production_date:
            editData.production_date,
          factory:
            editData.factory,
          machine:
            editData.machine,
          labour_name:
            editData.labour_name,
          shift:
            editData.shift,
          mesh:
            editData.mesh,
          bag_type:
            editData.bag_type,
          bag_name:
            editData.bag_name,
          quantity:
            Number(
              editData.quantity || 0
            ),
          rate:
            currentRate,
          amount,
        })
        .eq('id', editingId)

    if (!error) {

      toast.success(
        'Entry updated'
      )

      setEditingId(null)

      fetchEntries(userFactory)
    }
  }

  if (loading) {

    return (
      <main className="min-h-screen flex items-center justify-center text-slate-500 text-lg">
        Loading entries...
      </main>
    )
  }

  return (

    <RoleGuard
allowedRoles={[
'Admin',
'production',
'demo'
]}
>


    <main className="min-h-screen bg-slate-100 p-4 md:p-6">

      <div className="max-w-7xl mx-auto">

        {/* HEADER */}

        <PageHeader eyebrow="Production" title="Recent Entries" description="Look up and correct saved production entries." />

        {/* FILTERS */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 mb-6">

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">

          <FormField label="Factory"><select
  value={
    userFactory ||
    factoryFilter
  }
  onChange={(e) =>
    setFactoryFilter(
      e.target.value
    )
  }
  disabled={
    userFactory !== ''
  }
              className="border border-slate-200 p-3 rounded-2xl"
              >

              <option value="">
                All Factories
              </option>

              {factories.map((factory) => (
                
                <option
                key={factory}
                value={factory}
                >
                  {factory}
                </option>

))}

            </select></FormField>

            <FormField label="Machine"><select
              value={machineFilter}
              onChange={(e) =>
                setMachineFilter(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
              >

              <option value="">
                All Machines
              </option>

              {machines.map((machine) => (

                <option
                key={machine}
                value={machine}
                >
                  {machine}
                </option>

))}

            </select></FormField>

            <FormField label="Labour"><select
              value={labourFilter}
              onChange={(e) =>
                setLabourFilter(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
              >

              <option value="">
                All Labours
              </option>

              {labours.map((labour) => (
                
                <option
                key={labour}
                value={labour}
                >
                  {labour}
                </option>

))}

            </select></FormField>

            <FormField label="Shift"><select
              value={shiftFilter}
              onChange={(e) =>
                setShiftFilter(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
              >

              <option value="">
                All Shifts
              </option>

              <option value="Day">
                Day
              </option>

              <option value="Night">
                Night
              </option>

            </select></FormField>

            <FormField label="Date"><input
              type="date"
              value={dateFilter}
              onChange={(e) =>
                setDateFilter(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
              /></FormField>

            <FormField label="Search"><input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) =>
                setSearch(
                  e.target.value
                )
              }
              className="border border-slate-200 p-3 rounded-2xl"
              /></FormField>

          </div>

        </div>

        {/* TABLE */}

        <RecordResults label="Production entries" count={filteredEntries.length} records={filteredEntries.slice(0, visibleCount).map(row => ({ ...productionRecord(row), actions: <><button type="button" className="erp-btn-secondary" onClick={() => startEdit(row)}>Edit</button><button type="button" className="erp-btn-danger" onClick={() => deleteEntry(row.id)}>Delete</button></> }))}>
<div className="erp-report-table bg-white rounded-3xl shadow-sm border border-slate-200">

          <table className="w-full text-sm">

            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">

              <tr>

                <th className="p-4 text-left">
                  Date
                </th>

                <th className="p-4 text-left">
                  Factory
                </th>

                <th className="p-4 text-left">
                  Machine
                </th>

                <th className="p-4 text-left">
                  Labour
                </th>

                <th className="p-4 text-left">
                  Shift
                </th>

                <th className="p-4 text-left">
                  Mesh
                </th>

                <th className="p-4 text-left">
                  Bag
                </th>

                <th className="p-4 text-left">
                  Qty
                </th>

                <th className="p-4 text-left">
                  Amount
                </th>

                <th className="p-4 text-left">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody>

              {filteredEntries
                .slice(0, visibleCount)
                .map((entry) => (
                  
                <tr
                key={entry.id}
                className="border-b border-slate-100"
                >

                  <td className="p-4">
                    {formatDateDisplay(entry.production_date)}
                  </td>

                  <td className="p-4">
                    {entry.factory}
                  </td>

                  <td className="p-4">
                    {entry.machine}
                  </td>

                  <td className="p-4">
                    {entry.labour_name}
                  </td>

                  <td className="p-4">
                    {entry.shift}
                  </td>

                  <td className="p-4">
                    {entry.mesh}
                  </td>

                  <td className="p-4">
                    {entry.bag_name}
                  </td>

                  <td className="p-4">
                    {entry.quantity}
                  </td>

                  <td className="p-4 font-semibold">
                    {formatCurrency(entry.amount)}
                  </td>

                  <td className="p-4 flex gap-2">

                    <button
                      onClick={() =>
                        startEdit(entry)
                      }
                      className="erp-btn-secondary"
                      >
                      Edit
                    </button>

                    <button
                      onClick={() =>
                        deleteEntry(entry.id)
                      }
                      className="erp-btn-danger"
                      >
                      Delete
                    </button>

                  </td>

                </tr>

))}

            </tbody>

          </table>

        </div>
</RecordResults>

        {/* LOAD MORE */}

        <div className="flex justify-center mt-6">

          {visibleCount <
            filteredEntries.length && (
              
              <button
              onClick={() =>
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

            <div className="bg-white rounded-3xl p-6 w-full max-w-2xl">

              <h2 className="text-2xl font-bold mb-4 text-slate-900">
                Edit Entry
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <FormField label="Date"><input
                  type="date"
                  value={editData.production_date || ''}
                  onChange={(e) =>
                    updateEditData({
                      production_date:
                        e.target.value,
                    })
                  }
                  className="border border-slate-200 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Factory"><input
                  value={editData.factory || ''}
                  onChange={(e) =>
                    updateEditData({
                      factory:
                        e.target.value,
                    })
                  }
                  placeholder="Factory"
                  className="border border-slate-200 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Machine"><input
                  value={editData.machine || ''}
                  onChange={(e) =>
                    updateEditData({
                      machine:
                        e.target.value,
                    })
                  }
                  placeholder="Machine"
                  className="border border-slate-200 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Labour name"><input
                  value={editData.labour_name || ''}
                  onChange={(e) =>
                    updateEditData({
                      labour_name:
                        e.target.value,
                    })
                  }
                  placeholder="Labour Name"
                  className="border border-slate-200 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Shift"><select
                  value={editData.shift || ''}
                  onChange={(e) =>
                    updateEditData({
                      shift:
                        e.target.value,
                    })
                  }
                  className="border border-slate-200 p-3 rounded-2xl"
                >
                  <option value="Day">
                    Day
                  </option>
                  <option value="Night">
                    Night
                  </option>
                </select></FormField>

                <FormField label="Mesh"><select
                  value={editData.mesh || ''}
                  onChange={(e) =>
                    updateEditData({
                      mesh:
                        e.target.value,
                    })
                  }
                  className="border border-slate-200 p-3 rounded-2xl"
                >
                  <option value="">
                    Select Mesh
                  </option>
                  {meshes.map((mesh) => (
                    <option
                      key={mesh}
                      value={mesh}
                    >
                      {mesh}
                    </option>
                  ))}
                </select></FormField>

                <FormField label="Bag type"><select
                  value={editData.bag_type || ''}
                  onChange={(e) =>
                    updateEditData({
                      bag_type:
                        e.target.value,
                    })
                  }
                  className="border border-slate-200 p-3 rounded-2xl"
                >
                  <option value="">
                    Select Bag Type
                  </option>
                  {bagTypes.map((bagType) => (
                    <option
                      key={bagType}
                      value={bagType}
                    >
                      {bagType}
                    </option>
                  ))}
                </select></FormField>

                <FormField label="Bag name"><select
                  value={editData.bag_name || ''}
                  onChange={(e) =>
                    updateEditData({
                      bag_name:
                        e.target.value,
                    })
                  }
                  className="border border-slate-200 p-3 rounded-2xl"
                >
                  <option value="">
                    Select Bag Name
                  </option>
                  {bagNames.map((bag) => (
                    <option
                      key={bag.id}
                      value={bag.bag_name}
                    >
                      {bag.bag_name}
                    </option>
                  ))}
                </select></FormField>

                <FormField label="Quantity (bags)"><input
                  type="number"
                  value={editData.quantity || ''}
                  onChange={(e) =>
                    updateEditData({
                      quantity:
                        e.target.value,
                    })
                  }
                  placeholder="Quantity"
                  className="border border-slate-200 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Rate per bag"><input
                  type="number"
                  value={editData.rate || 0}
                  readOnly
                  placeholder="Rate"
                  className="border border-slate-200 bg-slate-100 p-3 rounded-2xl"
                /></FormField>

                <FormField label="Amount"><input
                  type="number"
                  value={editData.amount || 0}
                  readOnly
                  placeholder="Amount"
                  className="border border-slate-200 bg-slate-100 p-3 rounded-2xl"
                /></FormField>

              </div>

              <div className="erp-edit-actions flex gap-3 mt-6">

                <button
                  onClick={saveEdit}
                  className="erp-btn-primary"
                  >
                  Save
                </button>

                <button
                  onClick={() =>
                    setEditingId(null)
                  }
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

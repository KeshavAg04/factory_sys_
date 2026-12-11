'use client'
import { readComplete } from '@/lib/complete-read'

import { FormField, PageHeader } from '@/components/erp-ui'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { supabase } from '@/lib/supabase'
import RoleGuard from '@/components/RoleGuard'
import {
  isVisibleForDemoMode,
} from '@/lib/permissions'

type BagName = {
  id:string
  bag_name:string
  factory?:string | null
  available_for_production?:boolean
}

export default function BagNameMasterPage(){

  const [loading,setLoading] =
    useState(false)

  const [items,setItems] =
    useState<BagName[]>([])

  const [bagName,setBagName] =
    useState('')

  const [editingId,setEditingId] =
    useState<string | null>(null)

  useEffect(()=>{

    loadData()

  },[])

  async function loadData(){
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const { data,error } =
      await readComplete(() => supabase
        .from('bag_name_master')
        .select("*", { count: 'exact' })
        .order(
          'bag_name',
          {
            ascending:true
          }
        ).order('id'), row => row.id)

    if(error){

      console.log(error)
      return

    }

    setItems(
      (data || [])
      .filter((item:BagName)=>
        isVisibleForDemoMode(
          item,
          role
        )
      )
    )

  }

  async function saveBag(){

    if(!bagName){

      toast.error(
        'Enter Bag Name'
      )

      return

    }

    const existing =
      items.find(
        item =>
        item.bag_name
          .toLowerCase()
          .trim()
        ===
        bagName
          .toLowerCase()
          .trim()
      )

    if(existing){

      toast.error(
        'Bag already exists'
      )

      return

    }

    setLoading(true)

    const { error } =
      await supabase
        .from('bag_name_master')
        .insert([
          {
            bag_name:bagName
          }
        ])

    setLoading(false)

    if(error){

      toast.error(
        'Failed to save'
      )

      return

    }

    toast.success(
      'Bag added successfully'
    )

    setBagName('')

    loadData()

  }

  async function updateBag(
    id:string,
    bag_name:string
  ){

    const { error } =
      await supabase
        .from('bag_name_master')
        .update({
          bag_name
        })
        .eq(
          'id',
          id
        )

    if(error){

      toast.error(
        'Update failed'
      )

      return

    }

    toast.success(
      'Updated successfully'
    )

    setEditingId(null)

    loadData()

  }

  async function setProductionAvailability(id: string, available: boolean) {
    const { data, error } = await supabase
      .from('bag_name_master')
      .update({ available_for_production: available })
      .eq('id', id)
      .select('id')
      .maybeSingle()

    if (error || !data) {
      toast.error('Could not update Production Entry visibility')
      return
    }

    setItems(current => current.map(item =>
      item.id === id ? { ...item, available_for_production: available } : item
    ))
    toast.success(available ? 'Bag shown in Production Entry' : 'Bag hidden from Production Entry')
  }

  async function deleteBag(
    id:string
  ){

    const confirmed =
      window.confirm(
        'Delete this bag?'
      )

    if(!confirmed)
      return

    const { error } =
      await supabase
        .from('bag_name_master')
        .delete()
        .eq(
          'id',
          id
        )

    if(error){

      toast.error(
        'Delete failed'
      )

      return

    }

    toast.success(
      'Deleted successfully'
    )

    loadData()

  }
  return (

    <RoleGuard
      allowedRoles={[
        'Admin',
        'production'
      ]}
    >

      <main className="min-h-screen bg-slate-100 p-4 md:p-6">

        <div className="max-w-7xl mx-auto">

          <PageHeader eyebrow="Master data" title="Bag Name Master" description="Manage the bag names offered in Production Entry." />

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 mb-6">

            <h2 className="text-xl font-semibold mb-4">
              Add New Bag
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              <FormField label="Bag name"><input
                type="text"
                placeholder="Bag Name"
                value={bagName}
                onChange={(e)=>
                  setBagName(
                    e.target.value
                  )
                }
                className="border border-slate-200 rounded-2xl p-3"
              /></FormField>

            </div>

            <button
              onClick={saveBag}
              disabled={loading}
              className="erp-btn-primary mt-4"
            >
              {
                loading
                ? 'Saving...'
                : 'Add Bag'
              }
            </button>

          </div>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 erp-report-table">

            <table className="min-w-full">

              <thead>

                <tr className="border-b">

                  <th className="text-left p-3">
                    Bag Name
                  </th>

                  <th className="text-left p-3">
                    Actions
                  </th>

                </tr>

              </thead>

              <tbody>

                {items.map(item=>(

                  <BagRow
                    key={item.id}
                    item={item}
                    editingId={editingId}
                    setEditingId={setEditingId}
                    updateBag={updateBag}
                    deleteBag={deleteBag}
                    setProductionAvailability={setProductionAvailability}
                  />

                ))}

              </tbody>

            </table>

          </div>

        </div>

      </main>

    </RoleGuard>

  )

}

type BagRowProps = {
  item: BagName
  editingId: string | null
  setEditingId: (id: string) => void
  updateBag: (id: string, bagName: string) => Promise<void>
  deleteBag: (id: string) => Promise<void>
  setProductionAvailability: (id: string, available: boolean) => Promise<void>
}

function BagRow({
  item,
  editingId,
  setEditingId,
  updateBag,
  deleteBag,
  setProductionAvailability,
}:BagRowProps){

  const [bagName,setBagName] =
    useState(
      item.bag_name
    )

  const isEditing =
    editingId === item.id

  const [savingVisibility, setSavingVisibility] = useState(false)
  const hiddenFromProduction = item.available_for_production === false

  async function toggleProductionAvailability() {
    setSavingVisibility(true)
    try {
      await setProductionAvailability(item.id, hiddenFromProduction)
    } finally {
      setSavingVisibility(false)
    }
  }

  return (

    <tr className="border-b">

      <td className="p-3">

        {isEditing ? (

          <FormField label="Bag name"><input
            type="text"
            value={bagName}
            onChange={(e)=>
              setBagName(
                e.target.value
              )
            }
            className="border rounded-xl p-2 w-full"
          /></FormField>

        ) : (

          <>
            {item.bag_name}
            {hiddenFromProduction && (
              <span className="ml-2 text-sm text-slate-500">Hidden from Production Entry</span>
            )}
          </>

        )}

      </td>

      <td className="p-3">

        {isEditing ? (

          <button
            onClick={()=>
              updateBag(
                item.id,
                bagName
              )
            }
            className="erp-btn-primary mr-2"
          >
            Save
          </button>

        ) : (

          <button
            onClick={()=>
              setEditingId(
                item.id
              )
            }
            className="erp-btn-secondary mr-2"
          >
            Edit
          </button>

        )}

        {typeof item.available_for_production === 'boolean' && (
          <button
            type="button"
            onClick={toggleProductionAvailability}
            disabled={savingVisibility}
            className="erp-btn-secondary mr-2"
          >
            {hiddenFromProduction ? 'Show in Production Entry' : 'Hide from Production Entry'}
          </button>
        )}

        <button
          onClick={()=>
            deleteBag(
              item.id
            )
          }
          className="erp-btn-danger"
        >
          Delete
        </button>

      </td>

    </tr>

  )

}

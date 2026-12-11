'use client'
import { readComplete } from '@/lib/complete-read'

import { FormField, PageHeader } from '@/components/erp-ui'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { supabase } from '@/lib/supabase'

export default function EmptyBagInwardPage() {

  const [loading,setLoading] =
    useState(false)

  const [bagNames,setBagNames] =
    useState<string[]>([])

  const [factories,setFactories] =
    useState<string[]>([])

  const [inwardDate,setInwardDate] =
    useState(
      new Date()
        .toISOString()
        .split('T')[0]
    )

  const [factory,setFactory] =
    useState('')

  const [bagName,setBagName] =
    useState('')

  const [quantity,setQuantity] =
    useState('')

  const [remarks,setRemarks] =
    useState('')

  useEffect(()=>{

    loadBagNames()
    loadFactories()

  },[])

  async function loadBagNames(){

    const { data,error } =
    await readComplete(() => supabase
    .from('bag_name_master')
    .select("bag_name,id", { count: 'exact' })
    .order(
      'bag_name',
      {
        ascending:true
      }
    ).order('id'), row => row.id)

    if(error){

      alert('Could not load all bag names. Refresh to try again.')
      return

    }

    const names =
      [
        ...new Set(
          (data || [])
            .map(
              item =>
              item.bag_name
            )
            .filter(Boolean)
        )
      ]

    setBagNames(names)

  }

  async function loadFactories(){

    const {data,error} =
      await readComplete(() => supabase
        .from('factory_master')
        .select("factory_name", { count: 'exact' })
        .order(
          'factory_name',
          {
            ascending:true
          }
        ), row => row.factory_name)

    if(error){

      alert('Could not load all factories. Refresh to try again.')
      return

    }

    setFactories(
      data?.map(
        item =>
        item.factory_name
      ) || []
    )

  }

  async function saveEntry(){

    if(!factory){

      toast.error(
        'Select Factory'
      )

      return

    }

    if(!bagName){

      toast.error(
        'Select Bag Name'
      )

      return

    }

    if(
      !quantity ||
      Number(quantity) <= 0
    ){

      toast.error(
        'Enter valid quantity'
      )

      return

    }

    setLoading(true)

    const { error } =
      await supabase
        .from('empty_bag_inward')
        .insert([
          {
            inward_date:
              inwardDate,

            factory:
              factory,

            bag_name:
              bagName,

            quantity:
              Number(quantity),

            remarks:
              remarks
          }
        ])

    setLoading(false)

    if(error){

      toast.error(
        'Failed to save entry'
      )

      return

    }

    toast.success(
      'Inward entry saved'
    )

    setFactory('')
    setBagName('')
    setQuantity('')
    setRemarks('')

  }

  return (

    <main className="min-h-screen bg-slate-100 p-4 md:p-6">

      <div className="max-w-3xl mx-auto">

        <PageHeader eyebrow="Inventory" title="Empty Bag Inward" description="Record packaging received at a factory." />

        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">

          <div className="erp-form-grid">
          <FormField label="Inward Date"><input
  type="date"
  value={inwardDate}
  onChange={(e)=>
    setInwardDate(
      e.target.value
    )
  }
  className="w-full border border-slate-200 p-3 rounded-2xl"
/></FormField>

<FormField label="Factory"><select
  value={factory}
  onChange={(e)=>
    setFactory(
      e.target.value
    )
  }
  className="w-full border border-slate-200 p-3 rounded-2xl"
>

  <option value="">
    Select Factory
  </option>

  {factories.map(
    factory=>(
      <option
        key={factory}
        value={factory}
      >
        {factory}
      </option>
    )
  )}

</select></FormField>

<FormField label="Bag Name"><select
  value={bagName}
  onChange={(e)=>
    setBagName(
      e.target.value
    )
  }
  className="w-full border border-slate-200 p-3 rounded-2xl"
>

  <option value="">
    Select Bag
  </option>

  {bagNames.map(
  (bag)=>(
    <option
      key={bag}
      value={bag}
    >
      {bag}
    </option>
  )
)}

</select></FormField>

<FormField label="Quantity (bags)"><input
  type="number"
  step="0.01"
  value={quantity}
  onChange={(e)=>
    setQuantity(
      e.target.value
    )
  }
  className="w-full border border-slate-200 p-3 rounded-2xl"
  placeholder="Enter Quantity"
/></FormField>

<FormField label="Remarks" className="erp-full-width"><input
  type="text"
  value={remarks}
  onChange={(e)=>
    setRemarks(
      e.target.value
    )
  }
  className="w-full border border-slate-200 p-3 rounded-2xl"
  placeholder="Remarks"
/></FormField>

</div>

<button
onClick={saveEntry}
disabled={loading}
className="mt-6 erp-btn-primary px-6 py-3 rounded-2xl hover:bg-slate-800 transition"
>
{
loading
? 'Saving...'
: 'Save Inward Entry'
}
</button>

</div>

</div>

</main>

)

}

'use client'
import { readComplete } from '@/lib/complete-read'
import { ReportReadFailure } from '@/components/report-controls'

import { EntryActions, EntrySection, useEntrySubmission } from '@/components/entry-workflow'
import { formatBags, formatCurrency } from '@/lib/formatters'

import { FormField, PageHeader, PageShell } from '@/components/erp-ui'

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { supabase } from '@/lib/supabase'
import {
  findProductionRate,
  getProductionRate,
} from '@/lib/productionRate'
import { productionBagWeightKg } from '@/lib/productionWeight'
import {
  isVisibleForDemoMode,
} from '@/lib/permissions'

import RoleGuard
from '@/components/RoleGuard'

type BagName = {
  id: string | number
  bag_name: string
  bag_weight_kg?: number | null
  available_for_production?: boolean
  factory?: string | null
}

function isAvailableForProduction(bag: BagName, bagType: string) {
  return bag.available_for_production !== false &&
    (bag.bag_weight_kg == null || bag.bag_weight_kg === productionBagWeightKg(bagType))
}

export default function ProductionEntryPage() {

  const [date, setDate] =
    useState('')

  const [factory, setFactory] =
    useState('')

  const [machine, setMachine] =
    useState('')

  const [labour, setLabour] =
    useState('')

  const [shift, setShift] =
    useState('Day')

  const [mesh, setMesh] =
    useState('')

  const [bagType, setBagType] =
    useState('')

  const [bagName, setBagName] =
    useState('')

  const [quantity, setQuantity] =
    useState('')

  const [rate, setRate] =
    useState(0)

  const [amount, setAmount] =
    useState(0)

  const [factories, setFactories] =
    useState<any[]>([])

  const [machines, setMachines] =
    useState<any[]>([])

  const [meshes, setMeshes] =
    useState<any[]>([])

  const [bagTypes, setBagTypes] =
    useState<any[]>([])

  const [bagNames, setBagNames] =
    useState<BagName[]>([])

  const [rates, setRates] =
    useState<any[]>([])

  const [labours, setLabours] =
    useState<string[]>([])
  
    const [userFactory,setUserFactory] =
    useState('')

  const formRef = useRef<HTMLFormElement>(null)
  const entry = useEntrySubmission(formRef)
  const [masterError, setMasterError] = useState(false)
  const availableBagNames = bagNames.filter(bag => isAvailableForProduction(bag, bagType))

  useEffect(() => {

    fetchMasters()

    setTodayDate()

  }, [])

  useEffect(() => {

    const foundRate =
      findProductionRate(
        rates,
        mesh,
        bagType
      )

    if (foundRate !== null) {

      setRate(
        foundRate
      )

      setAmount(
        Number(quantity || 0) *
          foundRate
      )

    } else {

      setRate(0)

      setAmount(0)
    }

    const factory =
localStorage.getItem(
'userFactory'
) || ''

setUserFactory(factory)

if(factory){
setFactory(factory)
}

  }, [
    quantity,
    bagType,
    mesh,
    rates,
  ])

  function setTodayDate() {

    const today = new Date()

    const yyyy =
      today.getFullYear()

    const mm = String(
      today.getMonth() + 1
    ).padStart(2, '0')

    const dd = String(
      today.getDate()
    ).padStart(2, '0')

    setDate(
      `${yyyy}-${mm}-${dd}`
    )
  }

  async function fetchMasters() {
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const [factoriesRes, machinesRes, bagNameRes, rateRes, labourRes] = await Promise.all([
      readComplete(() => supabase.from('factory_master').select('factory_name', { count: 'exact' })
        .order('factory_name'), row => row.factory_name),
      readComplete(() => supabase.from('machine_master').select('id,machine_name,factory', { count: 'exact' })
        .order('id'), row => row.id),
      readComplete(() => supabase.from('bag_name_master').select('*', { count: 'exact' })
        .order('id'), row => row.id),
      readComplete(() => supabase.from('rate_master').select('id,mesh,bag_type,rate,factory', { count: 'exact' })
        .order('id'), row => row.id),
      readComplete(() => supabase.from('production_entries').select('id,labour_name,factory', { count: 'exact' })
        .order('id'), row => row.id),
    ])
    setMasterError([factoriesRes, machinesRes, bagNameRes, rateRes, labourRes].some(result => result.error))

    setFactories(
      (factoriesRes.data || [])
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

    setMachines(
      (machinesRes.data || [])
      .filter((item:any)=>
        isVisibleForDemoMode(
          item,
          role
        )
      )
    )

    setMeshes([
      ...new Set(
        (rateRes.data || [])
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
        .map(
          (item: any) =>
            item.mesh
        )
      ),
    ])

    setBagTypes([
      ...new Set(
        (
          rateRes.data ||
          []
        )
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
        .map(
          (item: any) =>
            item.bag_type
        )
      ),
    ])

    setBagNames(
      (bagNameRes.data || [])
      .filter((item:BagName)=>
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

    setLabours([
      ...new Set(
        (
          labourRes.data ||
          []
        )
          .filter((item: any) =>
            isVisibleForDemoMode(
              item,
              role
            )
          )
          .map(
            (item: any) =>
              item.labour_name
          )
          .filter(Boolean)
      ),
    ])
  }

  function normalizeShift(
    shift:string
  ){
  
  const value=
  shift
  .toLowerCase()
  .trim()
  
  if(
  value==="दिन" ||
  value==="दीन" ||
  value==="दिन की पाली" ||
  value==="day"
  ){
  return "Day"
  }
  
  if(
  value==="रात" ||
  value==="रात्रि" ||
  value==="नाइट" ||
  value==="night"
  ){
  return "Night"
  }
  
  return shift
  }

  async function saveEntry(
    e?: any
  ) {

    if (e) {

      e.preventDefault()
    }

    if (
      !factory ||
      !machine ||
      !labour ||
      !mesh ||
      !bagType ||
      !bagName ||
      !quantity
    ) {

      alert(
        'Please fill all fields'
      )

      return
    }

    if (!availableBagNames.some(bag => bag.bag_name === bagName)) {
      entry.showError('Select a bag name available for this bag type.', ['bagName'])
      return
    }

    const currentRate =
      await getProductionRate(
        supabase,
        mesh,
        bagType
      )

    if (currentRate === null) {

      entry.showError('No rate is configured for this mesh and bag type.', ['mesh', 'bagType'])

      return
    }

    const payload = {

      production_date: date,
    
      labour_name: labour,
    
      factory,
      machine,
      shift:
      normalizeShift(shift),
    
      mesh,
    
      bag_type: bagType,
    
      bag_name: bagName,
    
      quantity:
        Number(quantity),
    
      rate:
        currentRate,
    
      amount:
        Number(quantity) *
        currentRate,
    
    }

    console.log(
      'SAVE PAYLOAD',
      payload
      )

    const {
      error,
    } = await supabase
      .from(
        'production_entries'
      )
      .insert([payload])

    if (error) {

      console.log('SAVE ERROR',error)

      alert(
        'Failed to save entry'
      )

      return
    }

    alert('Entry saved')

    setLabour('')

    setMesh('')

    setBagType('')

    setBagName('')

    setQuantity('')

    setRate(0)

    setAmount(0)

    fetchMasters()
  }

  return (
    <RoleGuard allowedRoles={['Admin', 'production', 'demo']}>
      <PageShell className="max-w-5xl!">
        <PageHeader eyebrow="Production" title="Production Entry" description="Record bags produced during a shift." />
        <form ref={formRef} onChange={entry.clearFieldError} onSubmit={event => entry.submit(event, [
            { name: "factory", label: "Factory", value: factory },
            { name: "machine", label: "Machine", value: machine },
            { name: "labour", label: "Labour name", value: labour },
            { name: "mesh", label: "Mesh", value: mesh },
            { name: "bagType", label: "Bag type", value: bagType },
            { name: "bagName", label: "Bag name", value: bagName },
            { name: "quantity", label: "Quantity", value: quantity }
          ], saveEntry)} className="erp-entry-form" onInvalidCapture={event => {
            const field = event.target as HTMLInputElement
            entry.showError(field.validationMessage, [field.name])
          }}>
            {masterError && <ReportReadFailure message="Could not load all entry options." onRetry={() => { setMasterError(false); void fetchMasters() }} />}
            {entry.error && <p className="erp-entry-error" role="alert">{entry.error}</p>}
          <EntrySection title="Production details" summary={[factory, machine, labour].filter(Boolean).join(' / ')} initialOpen>
            <FormField label="Date"><input type="date" value={date} onChange={event => setDate(event.target.value)} /></FormField>
            <FormField label="Factory">
              <select name="factory" value={factory} disabled={Boolean(userFactory)} onChange={event => { setFactory(event.target.value); setMachine('') }}>
                <option value="">Select factory</option>
                {factories.map(item => <option key={item.factory_name} value={item.factory_name}>{item.factory_name}</option>)}
              </select>
            </FormField>
            <FormField label="Machine">
              <select name="machine" value={machine} onChange={event => setMachine(event.target.value)}>
                <option value="">Select machine</option>
                {machines.filter(item => !factory || item.factory === factory).map(item =>
                  <option key={item.id} value={item.machine_name}>{item.machine_name}</option>)}
              </select>
            </FormField>
            <FormField label="Labour name"><input list="labours" name="labour" value={labour} onChange={event => setLabour(event.target.value)} /></FormField>
            <datalist id="labours">{labours.map(item => <option key={item} value={item} />)}</datalist>
            <FormField label="Shift">
              <select value={shift} onChange={event => setShift(event.target.value)}><option>Day</option><option>Night</option></select>
            </FormField>
          </EntrySection>

          <EntrySection title="Product details" summary={[bagName, quantity && formatBags(quantity) + ' bags'].filter(Boolean).join(' / ')} initialOpen>
            <FormField label="Mesh">
              <select name="mesh" value={mesh} onChange={event => setMesh(event.target.value)}>
                <option value="">Select mesh</option>
                {meshes.map(item => <option key={item}>{item}</option>)}
              </select>
            </FormField>
            <FormField label="Bag type">
              <select name="bagType" value={bagType} onChange={event => {
                const nextBagType = event.target.value
                setBagType(nextBagType)
                if (bagName && !bagNames.some(bag => bag.bag_name === bagName && isAvailableForProduction(bag, nextBagType))) {
                  setBagName('')
                }
              }}>
                <option value="">Select bag type</option>
                {bagTypes.map(item => <option key={item}>{item}</option>)}
              </select>
            </FormField>
            <FormField label="Bag name">
              <select name="bagName" value={bagName} onChange={event => setBagName(event.target.value)}>
                <option value="">Select bag name</option>
                {availableBagNames.map(item => <option key={item.id} value={item.bag_name}>{item.bag_name}</option>)}
              </select>
            </FormField>
            <FormField label="Quantity (bags)"><input type="number" name="quantity" value={quantity} onChange={event => setQuantity(event.target.value)} /></FormField>
          </EntrySection>

          <EntrySection title="Calculated summary" summary={formatCurrency(amount)} id="production-summary">
            <FormField label="Production rate (₹ per bag)"><output className="erp-calculated erp-numeral">{formatCurrency(rate)}</output></FormField>
            <FormField label="Total production amount (₹)"><output className="erp-calculated erp-numeral">{formatCurrency(amount)}</output></FormField>
          </EntrySection>
          <EntryActions label="Save Entry" amount={formatCurrency(amount)} summaryId="production-summary" saving={entry.saving} />
        </form>
      </PageShell>
    </RoleGuard>
  )
}

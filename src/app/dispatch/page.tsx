'use client'
import { LRTransport } from '@/components/lr-transport'
import { readComplete } from '@/lib/complete-read'
import { ReportReadFailure } from '@/components/report-controls'

import { EntryActions, EntrySection, useEntrySubmission } from '@/components/entry-workflow'
import { formatBags, formatCurrency, formatMT } from '@/lib/formatters'

import { FormField, PageHeader, PageShell } from '@/components/erp-ui'

import {
  useEffect,
  useState,
  useRef,
} from 'react'

import { supabase } from '@/lib/supabase'
import RoleGuard from '@/components/RoleGuard'
import {
  isVisibleForDemoMode,
} from '@/lib/permissions'

export default function DispatchPage() {
  return <RoleGuard allowedRoles={['Admin', 'accounts', 'demo']} allowDadiFactory>
    {profile => <DispatchForm role={profile.role || ''} userFactory={profile.factory || ''} />}
  </RoleGuard>
}

function DispatchForm({ role, userFactory }: { role: string; userFactory: string }) {

  const [date,setDate]=
    useState('')

  const [customer,setCustomer]=
    useState('')

  const [customers,setCustomers]=
    useState<string[]>([])

  const [factory,setFactory]=
    useState('')

  const [bagType,setBagType]=
    useState('')

  const [bagName,setBagName]=
    useState('')

  const [mesh,setMesh]=
    useState('')

  const [quantity,setQuantity]=
    useState('')

    const [dispatchBags,setDispatchBags] =
    useState('')

    const [salesRate,setSalesRate] =
useState('')

const [salesAmount,setSalesAmount] =
useState(0)

  const [vehicleNo,setVehicleNo]=
    useState('')

    const [invoiceNumber,setInvoiceNumber] =
    useState('')
    
    const [transporterName,setTransporterName] =
    useState('')
    
    const [lrTransport, setLrTransport] = useState<string | null>(null)
    const [lrNumber,setLrNumber] =
    useState('')
    
    const [lrFreight,setLrFreight] =
    useState('')
    
    const [freightType,setFreightType] =
    useState('Advance')
    
    const [freightPmt,setFreightPmt] =
    useState('')
    
    const [totalFreight,setTotalFreight] =
    useState(0)
    
    const [loadingAmount,setLoadingAmount] =
    useState('')

    const [loadingRate,setLoadingRate] =
useState('90')
    
    const [loadingPending,setLoadingPending] =
    useState(false)
    
    const [vasuli,setVasuli] =
useState(0)
    
  const [transporters, setTransporters] = useState<string[]>([])
  const [transporterAttempt, setTransporterAttempt] = useState(0)
  const [transporterLoadedAttempt, setTransporterLoadedAttempt] = useState(-1)

  const [remarks,setRemarks]=
    useState('')

  const [stock, setStock] = useState<{ scope: string; amount: number | null }>()
  const [stockAttempt, setStockAttempt] = useState(0)
  const stockScope = JSON.stringify([factory, bagType, bagName, mesh, stockAttempt])
  const availableStock = stock?.scope === stockScope ? stock.amount : null

  const [factories,setFactories]=
    useState<any[]>([])

  const [bagNames,setBagNames]=
    useState<any[]>([])

  const [bagTypes,setBagTypes]=
    useState<any[]>([])

  const [meshChoices, setMeshChoices] = useState<{ bag: string; values: string[]; failed: boolean }>()
  const [meshAttempt, setMeshAttempt] = useState(0)
  const meshes = meshChoices?.bag === bagName ? meshChoices.values : []

  const formRef=
    useRef<HTMLFormElement>(null)
  const entry = useEntrySubmission(formRef)
  const [masterError, setMasterError] = useState(false)
  const [transporterError, setTransporterError] = useState(false)
  const [missingLRColumn, setMissingLRColumn] = useState(false)

  useEffect(()=>{

    setFactory(userFactory)

    setTodayDate()

    fetchMasters()

  },[userFactory])

  useEffect(() => {
    let active = true
    function readHistory(includeLR: boolean) {
      return readComplete(() => {
        const table = supabase.from('dispatch_entries')
        const query = (includeLR
          ? table.select('id,transporter_name,lr_transport,factory', { count: 'exact' })
          : table.select('id,transporter_name,factory', { count: 'exact' })).order('id')
        return userFactory ? query.eq('factory', userFactory) : query
      }, row => row.id)
    }
    async function loadTransporters() {
      const [master, initialHistory] = await Promise.all([
        readComplete(() => supabase.from('transporter_master')
          .select('id,transporter_name,factory', { count: 'exact' }).order('id'), row => row.id),
        readHistory(true),
      ])
      if (!active) return

      const cause = initialHistory.error?.cause as { code?: string; message?: string } | undefined
      const missingLR = cause?.code === '42703' && Boolean(cause.message?.includes('lr_transport'))
      const history = missingLR ? await readHistory(false) : initialHistory
      if (!active) return
      setMissingLRColumn(missingLR)

      const names = new Map<string, string>()
      for (const row of [...(master.data ?? []), ...(history.data ?? [])]) {
        if (!isVisibleForDemoMode(row, role)) continue
        for (const raw of [row.transporter_name, 'lr_transport' in row ? row.lr_transport : null]) {
          const name = typeof raw === 'string' ? raw.trim() : ''
          if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name)
        }
      }
      setTransporters([...names.values()].sort((left, right) => left.localeCompare(right, 'en-IN')))
      setTransporterError(Boolean(master.error || history.error))
      setTransporterLoadedAttempt(transporterAttempt)
    }
    void loadTransporters()
    return () => { active = false }
  }, [role, userFactory, transporterAttempt])

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function loadStock() {
      const [production, dispatch] = await Promise.all([
        readComplete(() => supabase.from('production_entries').select('id,quantity', { count: 'exact' })
          .eq('factory', factory).eq('bag_type', bagType).eq('bag_name', bagName).eq('mesh', mesh)
          .order('id'), row => row.id, signal),
        readComplete(() => supabase.from('dispatch_entries').select('id,dispatch_bags', { count: 'exact' })
          .eq('factory', factory).eq('bag_type', bagType).eq('bag_name', bagName).eq('mesh', mesh)
          .order('id'), row => row.id, signal),
      ])
      if (signal.aborted) return
      if (!production.data || !dispatch.data) {
        setStock({ scope: stockScope, amount: null })
        return
      }
      const produced = production.data.reduce((sum, row) => sum + Number(row.quantity || 0), 0)
      const dispatched = dispatch.data.reduce((sum, row) => sum + Number(row.dispatch_bags || 0), 0)
      setStock({ scope: stockScope, amount: produced - dispatched })
    }
    if (factory && bagType && bagName && mesh) void loadStock()
    return () => controller.abort()
  }, [factory, bagType, bagName, mesh, stockScope])

  useEffect(() => {
    if (!bagName) return
    const controller = new AbortController()
    async function loadMeshes() {
      const { data } = await readComplete(() => supabase.from('production_entries')
        .select('id,mesh,factory', { count: 'exact' }).eq('bag_name', bagName).order('id'),
      row => row.id, controller.signal)
      if (controller.signal.aborted) return
      if (!data) {
        setMeshChoices({ bag: bagName, values: [], failed: true })
        return
      }
      const role = localStorage.getItem('userRole') || ''
      const values = [...new Set(data.filter(row => isVisibleForDemoMode(row, role)).map(row => row.mesh))]
      setMeshChoices({ bag: bagName, values, failed: false })
    }
    void loadMeshes()
    return () => controller.abort()
  }, [bagName, meshAttempt])


  function setTodayDate(){

    const today=
      new Date()

    const yyyy=
      today.getFullYear()

    const mm=
      String(
        today.getMonth()+1
      ).padStart(
        2,
        '0'
      )

    const dd=
      String(
        today.getDate()
      ).padStart(
        2,
        '0'
      )

    setDate(
      `${yyyy}-${mm}-${dd}`
    )

  }

  useEffect(()=>{

    const qty =
    Number(quantity || 0)
    
    const freight =
    Number(freightPmt || 0)
    
    const lr =
    Number(lrFreight || 0)
    
    setTotalFreight(
    qty * freight
    )
    
    setVasuli(
    (lr - freight) * qty
    )
    
    },[
    quantity,
    freightPmt,
    lrFreight
    ])

    useEffect(()=>{

      const amount =
      
      Number(quantity || 0)
      
      *
      
      Number(loadingRate || 0)
      
      setLoadingAmount(
      amount.toFixed(1)
      )
      
      },[
      dispatchBags,
      loadingRate
      ])

      useEffect(()=>{

        const amount =
        
        Number(quantity || 0)
        
        *
        
        Number(salesRate || 0)
        
        setSalesAmount(
        amount
        )
        
        },[
        quantity,
        salesRate
        ])

  async function fetchMasters(){
    const role =
      localStorage.getItem(
        'userRole'
      ) || ''

    const [factoriesRes, bagNameRes, bagTypeRes, customerRes] = await Promise.all([
      readComplete(() => supabase.from('factory_master').select('factory_name', { count: 'exact' })
        .order('factory_name'), row => row.factory_name),
      readComplete(() => supabase.from('bag_name_master').select('*', { count: 'exact' })
        .order('id'), row => row.id),
      readComplete(() => supabase.from('rate_master').select('id,bag_type,factory', { count: 'exact' })
        .order('id'), row => row.id),
      readComplete(() => supabase.from('dispatch_entries').select('id,customer_name,factory', { count: 'exact' })
        .order('id'), row => row.id),
    ])
    setMasterError([factoriesRes, bagNameRes, bagTypeRes, customerRes].some(result => result.error))

    setFactories(
      (factoriesRes.data||[])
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

    setBagNames(
      (bagNameRes.data||[])
      .filter((item:any)=>
        isVisibleForDemoMode(
          item,
          role
        )
      )
    )

    setBagTypes([
      ...new Set(
        (
          bagTypeRes.data||
          []
        )
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
        .map(
          (item:any)=>
            item.bag_type
        )
      )
    ])

    setCustomers([
      ...new Set(
        (
          customerRes.data||
          []
        )
        .filter((item:any)=>
          isVisibleForDemoMode(
            item,
            role
          )
        )
        .map(
          (item:any)=>
            item.customer_name
        )
        .filter(Boolean)
      )
    ])

  }

  async function saveDispatch(
    e?:any
  ){

    if(e){

      e.preventDefault()

    }

    if (missingLRColumn && lrTransport !== null) {
      entry.showError('LR Transport needs the database update. Apply 09_dispatch_lr_transport.sql and reload.', ['lrTransport'])
      return
    }

    if(
      !factory ||
      !customer ||
      !bagType ||
      !bagName ||
      !mesh ||
      !quantity ||
      !dispatchBags
      ){

      alert(
        'Please fill all fields'
      )

      return
    }

    const qty=
      Number(quantity)

      if(
        userFactory &&
        factory !== userFactory
      ){

        alert(
          'You can only create dispatches for your assigned factory.'
        )

        return

      }

      if (availableStock === null) {
        entry.showError('Wait for available stock to load before saving this dispatch.', [])
        return
      }

      if(
        Number(dispatchBags) >
        availableStock
        ){
        
        const proceed =
        window.confirm(
        `Warning
        
        Available Finished Bags: ${availableStock}
        
        Requested Dispatch Bags: ${dispatchBags}
        
        ERP stock may be negative because of pre-ERP inventory.
        
        Continue?`
        )
        
        if(!proceed){
        
        return
        
        }
        
        }
    const typedName = transporterName.trim()
    const savedName = transporters.find(name => name.toLowerCase() === typedName.toLowerCase())
    const lrName = lrTransport?.trim()
    const savedLR = transporters.find(name => name.toLowerCase() === lrName?.toLowerCase())
    const payload = {

      dispatch_date:date,
      
      customer_name:customer,
      
      factory,
      
      invoice_number:
      invoiceNumber,
      
      transporter_name: savedName ?? typedName,
      ...(lrName ? { lr_transport: savedLR ?? lrName } : {}),
      
      bag_type:bagType,
      
      bag_name:bagName,
      
      mesh,
      
      quantity:qty,

      sales_rate:
Number(
salesRate || 0
),

sales_amount:
Number(
salesAmount || 0
),

dispatch_bags:
Number(dispatchBags),
      
      vehicle_no:vehicleNo,
      
      lr_number:lrNumber,
      
      lr_freight:
      Number(
      lrFreight || 0
      ),
      
      freight_type:
      freightType,
      
      freight_pmt:
      Number(
      freightPmt || 0
      ),
      
      total_freight:
      Number(
      totalFreight || 0
      ),
      
      loading_amount:
      Number(
      loadingAmount || 0
      ),

      loading_rate:
Number(
loadingRate || 90
),
      
      loading_pending:
      loadingPending,
      
      vasuli:
      Number(
      vasuli || 0
      ),
      
      remarks
      
      }

      if(payload.transporter_name){

        await supabase
        .from(
        'transporter_master'
        )
        .upsert(
        {
        transporter_name: payload.transporter_name,
        factory:
        userFactory || factory || null
        },
        {
        onConflict:
        'transporter_name'
        }
        )
        
        }

  
      const {error}=
        await supabase
        .from(
          'dispatch_entries'
        )
        .insert([
          payload
        ])
  
      if(error){
  
        console.log(error)
  
        alert(
          'Failed to save dispatch'
        )
  
        return
  
      }
  
      alert(
        'Dispatch Saved'
      )
  
      setCustomer('')
  
      setBagType('')
  
      setBagName('')
  
      setMesh('')
  
      setQuantity('')

      setSalesRate('')
setSalesAmount(0)

      setDispatchBags('')

      setLoadingRate('90')
  
      setVehicleNo('')
  
      setRemarks('')
  
      setStock(undefined)

      setTransporterName('')
      setLrTransport(null)
      setLrNumber('')
      if ((typedName && !savedName) || (lrName && !savedLR)) {
        setTransporterAttempt(value => value + 1)
      }
  
      fetchMasters()
  
    }
  
    return (
        <PageShell className="max-w-5xl!">
          <PageHeader eyebrow="Dispatch" title="Dispatch Entry" description="Record a customer shipment and its freight and loading details." />
          <form ref={formRef} onChange={entry.clearFieldError} onSubmit={event => entry.submit(event, [
            ...(lrTransport !== null ? [
              { name: "transporterName", label: "Transporter name", value: transporterName.trim() },
              { name: "lrTransport", label: "LR Transport", value: lrTransport.trim() },
            ] : []),
            { name: "factory", label: "Factory", value: factory },
            { name: "customer", label: "Customer name", value: customer },
            { name: "bagType", label: "Bag type", value: bagType },
            { name: "bagName", label: "Bag name", value: bagName },
            { name: "mesh", label: "Mesh", value: mesh },
            { name: "quantity", label: "Dispatch quantity", value: quantity },
            { name: "dispatchBags", label: "Bags dispatched", value: dispatchBags }
          ], saveDispatch)} className="erp-entry-form" onInvalidCapture={event => {
            const field = event.target as HTMLInputElement
            entry.showError(field.validationMessage, [field.name])
          }}>
            {masterError && <ReportReadFailure message="Could not load all entry options." onRetry={() => { setMasterError(false); void fetchMasters() }} />}
            {transporterError && <ReportReadFailure message="Could not load all transporters."
              onRetry={() => { setTransporterError(false); setTransporterAttempt(value => value + 1) }} />}
            {entry.error && <p className="erp-entry-error" role="alert">{entry.error}</p>}
            <EntrySection title="Customer and invoice" summary={[customer, invoiceNumber].filter(Boolean).join(' / ')} initialOpen>
              <FormField label="Date"><input type="date" value={date} onChange={event => setDate(event.target.value)} /></FormField>
              <FormField label="Customer name"><input list="customers" name="customer" value={customer} onChange={event => setCustomer(event.target.value)} /></FormField>
              <datalist id="customers">{customers.map(item => <option key={item} value={item} />)}</datalist>
              <FormField label="Invoice number"><input value={invoiceNumber} onChange={event => setInvoiceNumber(event.target.value)} /></FormField>
              <FormField label="Factory"><select name="factory" value={factory} disabled={Boolean(userFactory)} onChange={event => setFactory(event.target.value)}>
                <option value="">Select factory</option>
                {factories.map(item => <option key={item.factory_name} value={item.factory_name}>{item.factory_name}</option>)}
              </select></FormField>
            </EntrySection>

            <EntrySection title="Product and quantity" summary={[bagName, quantity && formatMT(quantity), dispatchBags && formatBags(dispatchBags) + ' bags'].filter(Boolean).join(' / ')} initialOpen>
              <FormField label="Bag type"><select name="bagType" value={bagType} onChange={event => setBagType(event.target.value)}>
                <option value="">Select bag type</option>{bagTypes.map(item => <option key={item}>{item}</option>)}
              </select></FormField>
              <FormField label="Bag name"><select name="bagName" value={bagName} onChange={event => setBagName(event.target.value)}>
                <option value="">Select bag name</option>
                {bagNames.map(item => <option key={item.id} value={item.bag_name}>{item.bag_name}</option>)}
              </select></FormField>
              <FormField label="Mesh"><select name="mesh" value={mesh} onChange={event => setMesh(event.target.value)}>
                <option value="">Select mesh</option>{meshes.map(item => <option key={item}>{item}</option>)}
              </select></FormField>
              {meshChoices?.bag === bagName && meshChoices.failed && <button type="button" className="erp-summary-link"
                onClick={() => setMeshAttempt(value => value + 1)}>Could not load meshes. Try again</button>}
              <div className="erp-stock-indicator" aria-live="polite" data-warning={availableStock !== null && Number(dispatchBags) > availableStock}>
                Available finished bags <strong>{availableStock === null ? '—' : availableStock.toLocaleString('en-IN')}</strong>
                {stock?.scope === stockScope && stock.amount === null && <button type="button" className="erp-summary-link"
                  onClick={() => setStockAttempt(value => value + 1)}>Could not check stock. Try again</button>}
                {availableStock !== null && Number(dispatchBags) > availableStock && <span>The requested bags exceed available finished stock.</span>}
              </div>
              <FormField label="Dispatch quantity (MT)"><input type="number" step="0.001" name="quantity" value={quantity} onChange={event => setQuantity(event.target.value)} /></FormField>
              <FormField label="Bags dispatched"><input type="number" name="dispatchBags" value={dispatchBags} onChange={event => setDispatchBags(event.target.value)} /></FormField>
              <FormField label="Sales rate (₹ per MT)"><input type="number" value={salesRate} onChange={event => setSalesRate(event.target.value)} /></FormField>
            </EntrySection>

            <EntrySection title="Transport and freight" summary={[vehicleNo, transporterName].filter(Boolean).join(' / ')}>
              <FormField label="Vehicle number"><input value={vehicleNo} onChange={event => setVehicleNo(event.target.value)} /></FormField>
              <FormField label="Transporter name (vehicle sender)">
                <input list="transporters" name="transporterName" value={transporterName}
                  placeholder="Type a new name or select one"
                  aria-busy={transporterLoadedAttempt !== transporterAttempt}
                  onChange={event => setTransporterName(event.target.value)} />
              </FormField>
              <datalist id="transporters">{transporters.map(name => <option key={name} value={name} />)}</datalist>
              <LRTransport value={lrTransport} onChange={setLrTransport} missingColumn={missingLRColumn} />
              <FormField label="LR number"><input value={lrNumber} onChange={event => setLrNumber(event.target.value)} /></FormField>
              <FormField label="LR freight (₹)"><input type="number" value={lrFreight} onChange={event => setLrFreight(event.target.value)} /></FormField>
              <FormField label="Freight type"><select value={freightType} onChange={event => setFreightType(event.target.value)}>
                <option>Advance</option><option>To be Paid</option>
              </select></FormField>
              <FormField label="Freight rate (₹ per MT)"><input type="number" value={freightPmt} onChange={event => setFreightPmt(event.target.value)} /></FormField>
            </EntrySection>

            <EntrySection title="Loading and other details" summary={loadingPending ? 'Loading pending' : 'Loading cleared'}>
              <FormField label="Loading rate (₹ per MT)"><input type="number" value={loadingRate} onChange={event => setLoadingRate(event.target.value)} /></FormField>
              <FormField label="Loading status"><select value={loadingPending ? 'Yes' : 'No'} onChange={event => setLoadingPending(event.target.value === 'Yes')}>
                <option value="No">Loading Cleared</option><option value="Yes">Loading Pending</option>
              </select></FormField>
              <FormField label="Remarks" className="erp-full-width"><textarea rows={3} value={remarks} onChange={event => setRemarks(event.target.value)} /></FormField>
            </EntrySection>

            <EntrySection title="Calculated summary" summary={formatCurrency(salesAmount)} id="dispatch-summary">
              <FormField label="Sales amount (₹)"><output className="erp-calculated erp-numeral">{formatCurrency(salesAmount)}</output></FormField>
              <FormField label="Total freight (₹)"><output className="erp-calculated erp-numeral">{formatCurrency(totalFreight)}</output></FormField>
              <FormField label="Loading amount (₹)"><output className="erp-calculated erp-numeral">{formatCurrency(loadingAmount)}</output></FormField>
              <FormField label="Vasuli (₹)"><output className="erp-calculated erp-numeral">{formatCurrency(vasuli)}</output></FormField>
            </EntrySection>
            <EntryActions label="Save Dispatch" amount={formatCurrency(salesAmount)} summaryId="dispatch-summary" saving={entry.saving} />
          </form>
        </PageShell>
    )
  }

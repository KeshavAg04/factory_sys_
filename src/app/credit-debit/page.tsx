'use client'
import { readComplete } from '@/lib/complete-read'

import { FormField, PageHeader } from '@/components/erp-ui'

import { useEffect, useState } from 'react'

import { supabase } from '@/lib/supabase'
import RoleGuard from '@/components/RoleGuard'

export default function CreditDebitPage(){

const [noteNumber,setNoteNumber] =
useState('')

const [adjustmentDate,setAdjustmentDate] =
useState('')

const [customerName,setCustomerName] =
useState('')

const [invoiceNumber,setInvoiceNumber] =
useState('')

const [adjustmentType,setAdjustmentType] =
useState('Credit Note')

const [amount,setAmount] =
useState('')

const [reason,setReason] =
useState('')

const [remarks,setRemarks] =
useState('')

const [customers,setCustomers] =
useState<string[]>([])

const [invoiceNumbers,setInvoiceNumbers] =
useState<string[]>([])

const [userFactory,setUserFactory] =
useState('')

useEffect(()=>{

const factory =
localStorage.getItem(
'userFactory'
) || ''

setUserFactory(
factory
)

loadCustomers(
factory
)

loadNextNumber(
'Credit Note'
)

},[])

async function loadCustomers(
factoryFilter = userFactory
){

const { data, error } = await readComplete(() => {
  const query = supabase.from('dispatch_entries')
    .select('id,customer_name,invoice_number', { count: 'exact' }).order('id')
  return factoryFilter ? query.eq('factory', factoryFilter) : query
}, row => row.id)
if (error) {
  setCustomers([])
  alert('Could not load all customer invoices. Refresh to try again.')
  return
}

const uniqueCustomers =

[
...new Set(

(data || [])
.map(
row =>
row.customer_name
)
.filter(Boolean)

)

]

setCustomers(
uniqueCustomers as string[]
)

setInvoiceNumbers(
[
...new Set(
(data || [])
.map(
row =>
row.invoice_number
)
.filter(Boolean)
)
] as string[]
)

}

async function loadNextNumber(
type:string
){

const prefix =

type === 'Credit Note'

? 'CN'

: 'DN'

const {data} =
await supabase
.from('sales_adjustments')
.select('note_number')
.eq(
'adjustment_type',
type
)
.order(
'id',
{
ascending:false
}
)
.limit(1)

let next = 1

if(
data &&
data.length > 0
){

const last =
data[0].note_number

const lastNumber =
Number(
last.split('-')[1]
)

next =
lastNumber + 1

}

setNoteNumber(

`${prefix}-${String(next).padStart(4,'0')}`

)

}

async function saveEntry(){

if(
userFactory &&
!invoiceNumbers.includes(
invoiceNumber
)
){

alert(
'Select a Dadi dispatch invoice before saving.'
)

return

}

const {error} =
await supabase
.from(
'sales_adjustments'
)
.insert({

note_number:
noteNumber,

adjustment_date:
adjustmentDate,

customer_name:
customerName,

invoice_number:
invoiceNumber,

adjustment_type:
adjustmentType,

amount:
Number(amount),

reason,

remarks,

factory:
userFactory || null

})

if(error){

console.log(error)

alert(
'Save failed'
)

return

}

alert(
'Saved Successfully'
)

setAdjustmentDate('')
setCustomerName('')
setInvoiceNumber('')
setAmount('')
setReason('')
setRemarks('')

await loadNextNumber(
adjustmentType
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
    
    <PageHeader eyebrow="Sales adjustments" title="Credit / Debit Notes" description="Record an adjustment against a customer invoice." />
    
    <div className='bg-white rounded-3xl p-6 max-w-4xl'>
    
    <div className='erp-form-grid'>
    
    <FormField label="Note Number"><input
    value={noteNumber}
    readOnly
    className='border rounded-xl p-3 bg-slate-100 w-full'
    /></FormField>
    
    <FormField label="Date"><input
    type='date'
    value={adjustmentDate}
    onChange={e=>
    setAdjustmentDate(
    e.target.value
    )
    }
    className='border rounded-xl p-3 w-full'
    /></FormField>
    
    <FormField label="Customer"><select
    value={customerName}
    onChange={e=>
    setCustomerName(
    e.target.value
    )
    }
    className='border rounded-xl p-3 w-full'
    >
    
    <option value=''>
    Select Customer
    </option>
    
    {customers.map(
    customer=>(
    <option
    key={customer}
    value={customer}
    >
    {customer}
    </option>
    )
    )}
    
    </select></FormField>
    
    <FormField label="Invoice Number"><input
    list="credit-debit-invoices"
    value={invoiceNumber}
    onChange={e=>
    setInvoiceNumber(
    e.target.value
    )
    }
    className='border rounded-xl p-3 w-full'
    />

    <datalist id="credit-debit-invoices">
    {invoiceNumbers.map(
    invoice=>(
    <option
    key={invoice}
    value={invoice}
    />
    )
    )}
    </datalist></FormField>
    
    <FormField label="Type"><select
    value={adjustmentType}
    onChange={async e=>{
    
    const value =
    e.target.value
    
    setAdjustmentType(
    value
    )
    
    await loadNextNumber(
    value
    )
    
    }}
    className='border rounded-xl p-3 w-full'
    >
    
    <option>
    Credit Note
    </option>
    
    <option>
    Debit Note
    </option>
    
    </select></FormField>
    
    <FormField label="Amount (₹)"><input
    type='number'
    value={amount}
    onChange={e=>
    setAmount(
    e.target.value
    )
    }
    className='border rounded-xl p-3 w-full'
    /></FormField>
    
    <FormField label="Reason" className="erp-full-width"><input
    value={reason}
    onChange={e=>
    setReason(
    e.target.value
    )
    }
    className='border rounded-xl p-3 w-full'
    /></FormField>
    
    <FormField label="Remarks" className="erp-full-width"><textarea
    value={remarks}
    onChange={e=>
    setRemarks(
    e.target.value
    )
    }
    rows={4}
    className='border rounded-xl p-3 w-full'
    /></FormField>
    
    </div>
    
    <div className='mt-6'>
    
    <button
    onClick={saveEntry}
    className='erp-btn-primary px-6 py-3 rounded-xl'
    >
    
    Save
    
    </button>
    
    </div>
    
    </div>
    
    </div>

    </RoleGuard>
    
    )
    
    }

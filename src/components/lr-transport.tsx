import { FormField } from '@/components/erp-ui'

export function LRTransport({ value, onChange, missingColumn }: {
  value: string | null
  onChange: (name: string | null) => void
  missingColumn: boolean
}) {
  return <>
    <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
      <input type="checkbox" className="size-5! min-h-5! shrink-0 accent-blue-700"
        checked={value !== null} onChange={event => onChange(event.target.checked ? '' : null)} />
      Is the LR from a different transporter?
    </label>
    {value !== null && <FormField label="LR Transport">
      <input name="lrTransport" list="transporters" value={value} aria-required="true"
        placeholder="Type or select the LR issuer" onChange={event => onChange(event.target.value)} />
      {missingColumn && <small role="alert">To save a separate LR transporter, apply 09_dispatch_lr_transport.sql in Supabase and reload.</small>}
    </FormField>}
  </>
}

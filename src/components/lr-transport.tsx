import { FormField } from '@/components/erp-ui'

export function LRTransport({ value, onChange }: {
  value: string | null
  onChange: (name: string | null) => void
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
    </FormField>}
  </>
}

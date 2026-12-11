'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode, type RefObject } from 'react'

const narrowQuery = '(max-width: 730px)'
const isNarrow = () => window.matchMedia(narrowQuery).matches
const desktop = () => false
function subscribe(callback: () => void) {
  const media = window.matchMedia(narrowQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

export function EntrySection({ title, summary, children, initialOpen = false, id }: {
  title: string; summary?: string; children: ReactNode; initialOpen?: boolean; id?: string
}) {
  const narrow = useSyncExternalStore(subscribe, isNarrow, desktop)
  return <details className="erp-form-section erp-entry-section" open={!narrow || initialOpen} id={id}>
    <summary><span><strong>{title}</strong>{summary && <small>{summary}</small>}</span><ChevronDown size={19} aria-hidden="true" /></summary>
    <div className="erp-form-grid">{children}</div>
  </details>
}

export function EntryActions({ label, amount, summaryId, saving }: {
  label: string; amount: string; summaryId: string; saving: boolean
}) {
  const [keyboard, setKeyboard] = useState(false)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const resize = () => setKeyboard(window.innerHeight - viewport.height > 130)
    viewport.addEventListener('resize', resize)
    return () => viewport.removeEventListener('resize', resize)
  }, [])
  function showSummary() {
    const summary = document.getElementById(summaryId) as HTMLDetailsElement | null
    if (!summary) return
    summary.open = true
    summary.scrollIntoView({ block: 'start' })
    summary.querySelector('summary')?.focus({ preventScroll: true })
  }
  return <div className="erp-entry-actions erp-persistent-save" data-keyboard={keyboard}>
    <div><span>Calculated total</span><strong className="erp-numeral">{amount}</strong></div>
    <button type="button" className="erp-summary-link" onClick={showSummary}>View Calculation Summary</button>
    <button type="submit" className="erp-btn-primary" disabled={saving}>{saving ? 'Saving…' : label}</button>
  </div>
}

type RequiredField = { name: string; label: string; value: unknown }

export function useEntrySubmission(form: RefObject<HTMLFormElement | null>) {
  const active = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function showError(message: string, names: string[]) {
    setError(message)
    const fields = names.map(name => form.current?.elements.namedItem(name)).filter((element): element is HTMLElement => element instanceof HTMLElement)
    for (const field of fields) {
      const section = field.closest('details')
      if (section) section.open = true
      field.setAttribute('aria-invalid', 'true')
    }
    requestAnimationFrame(() => {
      fields[0]?.focus({ preventScroll: true })
      fields[0]?.scrollIntoView({ block: 'center' })
    })
  }

  function clearFieldError(event: FormEvent<HTMLFormElement>) {
    const field = event.target
    if (!(field instanceof HTMLElement) || field.getAttribute('aria-invalid') !== 'true') return
    field.removeAttribute('aria-invalid')
    setError(event.currentTarget.querySelector('[aria-invalid="true"]') ? 'Check the highlighted fields before saving.' : '')
  }

  async function submit(event: FormEvent<HTMLFormElement>, required: RequiredField[], save: () => Promise<void>) {
    event.preventDefault()
    if (active.current) return
    for (const field of form.current?.querySelectorAll('[aria-invalid="true"]') ?? []) field.removeAttribute('aria-invalid')
    const missing = required.filter(field => !field.value)
    if (missing.length) {
      showError(`Complete the required fields: ${missing.map(field => field.label).join(', ')}.`, missing.map(field => field.name))
      return
    }
    setError('')
    active.current = true
    setSaving(true)
    try {
      await save()
    } catch {
      setError('The entry could not be saved. Check your connection and try again.')
    } finally {
      active.current = false
      setSaving(false)
    }
  }

  return { saving, error, showError, clearFieldError, submit }
}

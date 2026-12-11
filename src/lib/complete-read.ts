import { collectComplete, type PageResult } from './complete-pagination'
import { supabase } from './supabase'

interface CountedQuery<Row> extends PromiseLike<PageResult<Row>> {
  range(from: number, to: number): CountedQuery<Row>
  abortSignal(signal: AbortSignal): CountedQuery<Row>
}

let userId: string | null | undefined
let session = new AbortController()

if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((event, next) => {
    const nextId = next?.user.id ?? null
    if (event === 'SIGNED_OUT' || (userId !== undefined && userId !== nextId)) {
      session.abort()
      session = new AbortController()
    }
    userId = nextId
  })
}

// Build a fresh ordered .select(..., { count: 'exact' }) query for each page.
export function fetchComplete<Row>(
  query: () => CountedQuery<Row>,
  key: (row: Row) => string | number,
  signal?: AbortSignal,
) {
  const combined = signal ? AbortSignal.any([signal, session.signal]) : session.signal
  return collectComplete((from, to) => query().range(from, to).abortSignal(combined), key, combined)
}

export async function readComplete<Row>(
  query: () => CountedQuery<Row>,
  key: (row: Row) => string | number,
  signal?: AbortSignal,
) {
  try {
    return { data: await fetchComplete(query, key, signal), error: null }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error : new Error('Could not read all matching records.', { cause: error }) }
  }
}

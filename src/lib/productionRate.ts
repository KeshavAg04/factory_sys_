import type { SupabaseClient } from '@supabase/supabase-js'
import { readComplete } from './complete-read'

export type RateMasterRow = {
  mesh: string
  bag_type: string
  rate: number | string
}

function normalizeMeshKey(
  value: string
) {
  const match =
    String(value || '')
      .toLowerCase()
      .trim()
      .match(/\d+/)

  return match
    ? match[0]
    : String(value || '')
        .toLowerCase()
        .trim()
}

function normalizeBagTypeKey(
  value: string
) {
  const normalized =
    String(value || '')
      .toLowerCase()
      .replace(/\s+/g, '')

  if (normalized.includes('1400')) return '1400kg'
  if (normalized.includes('1350')) return '1350kg'
  if (normalized.includes('1250')) return '1250kg'
  if (normalized.includes('50kg')) return '50kg'

  return normalized
}

export function findProductionRate(
  rates: RateMasterRow[],
  mesh: string,
  bagType: string
) {
  const foundRate =
    rates.find(
      (item) =>
        normalizeBagTypeKey(item.bag_type) ===
          normalizeBagTypeKey(bagType) &&
        normalizeMeshKey(item.mesh) ===
          normalizeMeshKey(mesh)
    )

  if (!foundRate) {
    return null
  }

  return Number(foundRate.rate)
}

export async function getProductionRate(
  client: SupabaseClient,
  mesh: string,
  bagType: string,
) {
  const { data, error } = await client.from('rate_master').select('rate')
    .eq('mesh', mesh).eq('bag_type', bagType).maybeSingle()
  if (!error && data) return Number(data.rate)

  const result = await readComplete(() => client.from('rate_master')
    .select('id,mesh,bag_type,rate', { count: 'exact' }).order('id'), row => row.id)
  return result.data ? findProductionRate(result.data, mesh, bagType) : null
}

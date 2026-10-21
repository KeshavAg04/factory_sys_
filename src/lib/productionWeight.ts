export type ProductionWeightEntry = {
  bag_type?: string | null
  quantity?: number | string | null
}

export function productionBagWeightKg(
  bagType?: string | null
) {
  const type =
    String(bagType || '')
      .toLowerCase()
      .replace(/\s+/g, '')

  if (type.includes('1400')) return 1400
  if (type.includes('1350')) return 1350
  if (type.includes('1250')) return 1250
  if (type.includes('50kg')) return 50
  if (type.includes('25kg')) return 25

  return null
}

export function productionTons(
  entry: ProductionWeightEntry
) {
  const bagWeightKg =
    productionBagWeightKg(
      entry.bag_type
    )

  if (bagWeightKg === null) {
    return 0
  }

  return (
    Number(entry.quantity || 0) *
    bagWeightKg
  ) / 1000
}

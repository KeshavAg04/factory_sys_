import { useState } from 'react'

const nameCollator = new Intl.Collator('en-IN', {
  numeric: true,
  sensitivity: 'base',
})

export function compareReportNames(
  left: string | null | undefined,
  right: string | null | undefined,
) {
  return nameCollator.compare(left ?? '', right ?? '')
}

type SortDirection = 'ascending' | 'descending'

type SummarySort<Column> = {
  column: Column
  direction: SortDirection
}

export function useReportSummarySort<NumericColumn extends string>() {
  type Column = 'name' | NumericColumn
  const [sort, setSort] = useState<SummarySort<Column>>({
    column: 'name',
    direction: 'ascending',
  })

  function changeSort(column: Column) {
    setSort(current => ({
      column,
      direction: current.column === column
        ? current.direction === 'ascending' ? 'descending' : 'ascending'
        : column === 'name' ? 'ascending' : 'descending',
    }))
  }

  return { sort, changeSort }
}

export function sortReportSummary<Row extends { name: string | null | undefined }>(
  rows: Row[],
  { column, direction }: SummarySort<keyof Row>,
) {
  const order = direction === 'ascending' ? 1 : -1

  return [...rows].sort((left, right) => {
    const leftValue = left[column]
    const rightValue = right[column]
    const comparison = typeof leftValue === 'number' && typeof rightValue === 'number'
      ? (leftValue || 0) - (rightValue || 0)
      : compareReportNames(left.name, right.name)

    return order * comparison || compareReportNames(left.name, right.name)
  })
}

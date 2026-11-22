import type { ReactNode } from 'react'

type ReportSortHeaderProps = {
  children: ReactNode
  direction?: 'ascending' | 'descending'
  numeric?: boolean
  onSort: () => void
}

export default function ReportSortHeader({
  children,
  direction,
  numeric,
  onSort,
}: ReportSortHeaderProps) {
  return (
    <th scope='col' aria-sort={direction} className={numeric ? 'text-right' : 'text-left'}>
      <button
        type='button'
        onClick={onSort}
        className={`flex w-full items-center gap-1.5 rounded px-4 py-4 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-slate-600 ${numeric ? 'justify-end' : ''}`}
      >
        {children}
        <span aria-hidden='true' className={direction ? 'text-slate-900' : 'text-slate-500'}>
          {direction === 'ascending' ? '↑' : direction === 'descending' ? '↓' : '↕'}
        </span>
      </button>
    </th>
  )
}

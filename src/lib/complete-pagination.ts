type RecordKey = string | number

export type PageResult<Row> = {
  data: Row[] | null
  count: number | null
  error: unknown
}

export async function collectComplete<Row>(
  page: (from: number, to: number) => PromiseLike<PageResult<Row>>,
  keyOf: (row: Row) => RecordKey,
  signal?: AbortSignal,
): Promise<Row[]> {
  const rows: Row[] = []
  const keys = new Set<RecordKey>()
  let expected: number | undefined
  const pageSize = 1000

  do {
    signal?.throwIfAborted()
    const { data, error, count } = await page(rows.length, rows.length + pageSize - 1)
    signal?.throwIfAborted()
    if (error) throw new Error('Could not read all matching records.', { cause: error })
    if (!data || count === null || !Number.isSafeInteger(count) || count < 0) {
      throw new Error('The API did not confirm the number of matching records.')
    }
    expected ??= count
    if (count !== expected || rows.length + data.length > expected || data.length > pageSize) {
      throw new Error('The matching records changed during retrieval. Try again.')
    }
    if (data.length === 0 && rows.length < expected) {
      throw new Error('The API returned an empty page before all records arrived.')
    }
    for (const row of data) {
      const key = keyOf(row)
      if ((typeof key !== 'number' || !Number.isFinite(key)) && (typeof key !== 'string' || !key)) {
        throw new Error('A record has no stable identifier.')
      }
      if (keys.has(key)) throw new Error('A duplicate record was returned during retrieval. Try again.')
      keys.add(key)
      rows.push(row)
    }
  } while (keys.size < expected)

  return rows
}

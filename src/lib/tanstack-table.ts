import {
  columnFilteringFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper as createTanStackColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  type RowData,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
} from '@tanstack/react-table'

export const tritronikTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
})

export const DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export function createColumnHelper<TData extends RowData>() {
  return createTanStackColumnHelper<typeof tritronikTableFeatures, TData>()
}

export function parseSortingParam(value: unknown): SortingState {
  if (typeof value !== 'string' || value.trim() === '') return []

  return value.split(',').flatMap((entry) => {
    const separatorIndex = entry.lastIndexOf(':')
    if (separatorIndex <= 0) return []

    const encodedId = entry.slice(0, separatorIndex)
    const direction = entry.slice(separatorIndex + 1)
    if (direction !== 'asc' && direction !== 'desc') return []

    try {
      const id = decodeURIComponent(encodedId)
      return id ? [{ id, desc: direction === 'desc' }] : []
    } catch {
      return []
    }
  })
}

export function serializeSortingParam(
  sorting: SortingState,
): string | undefined {
  if (sorting.length === 0) return undefined
  return sorting
    .map(({ id, desc }) => `${encodeURIComponent(id)}:${desc ? 'desc' : 'asc'}`)
    .join(',')
}

export function isSortingStateEqual(
  left: SortingState,
  right: SortingState,
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (sort, index) =>
        sort.id === right[index]?.id && sort.desc === right[index]?.desc,
    )
  )
}

export function parsePageIndexParam(value: unknown): number {
  const page = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(page) && Number.isInteger(page) && page > 0
    ? page - 1
    : 0
}

export function getValidPageSize(
  value: unknown,
  options: readonly number[],
  fallback: number,
): number {
  const validOptions = options.filter(
    (option) =>
      Number.isFinite(option) && Number.isInteger(option) && option > 0,
  )
  const parsed = typeof value === 'number' ? value : Number(value)
  if (
    Number.isFinite(parsed) &&
    Number.isInteger(parsed) &&
    validOptions.includes(parsed)
  ) {
    return parsed
  }

  return validOptions.includes(fallback)
    ? fallback
    : (validOptions[0] ?? DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS[0])
}

function normalizeRowIdCandidate(candidate: unknown): string | undefined {
  if (typeof candidate === 'string' && candidate.length > 0) {
    return candidate
  }
  if (typeof candidate === 'number' && Number.isFinite(candidate)) {
    return String(candidate)
  }
  if (typeof candidate === 'boolean') {
    return String(candidate)
  }
  return undefined
}

export function createStableRowId<TData extends RowData>() {
  return (row: TData, index: number) => {
    const candidate =
      typeof row === 'object' && row !== null
        ? (row as Record<string, unknown>).id
        : undefined
    const candidateId = normalizeRowIdCandidate(candidate)

    if (candidateId !== undefined) {
      return candidateId
    }

    return `row-index:${index}`
  }
}

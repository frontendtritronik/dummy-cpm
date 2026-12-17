import type {
  ColumnDef,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSizingState,
  OnChangeFn,
  PaginationState,
  ReactTable,
  Row,
  RowData,
  RowSelectionState,
  SortingState,
  TableMeta as TanStackTableMeta,
} from '@tanstack/react-table'

import type { tritronikTableFeatures } from '@/lib/tanstack-table'

export type TableColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  typeof tritronikTableFeatures,
  TData,
  TValue
>
export type TableRow<TData extends RowData> = Row<
  typeof tritronikTableFeatures,
  TData
>
export type TableInstance<TData extends RowData> = ReactTable<
  typeof tritronikTableFeatures,
  TData
>
export type TableMeta<TData extends RowData> = TanStackTableMeta<
  typeof tritronikTableFeatures,
  TData
>

export interface DataTableStateProps<TData extends RowData, TValue = unknown> {
  columns: TableColumnDef<TData, TValue>[]
  data: TData[]
  table?: TableInstance<TData>
  /**
   * Stable row ID extractor. Provide this when rows lack a stable scalar `id`
   * or when selection must survive refetches and reordering.
   */
  getRowId?: (row: TData, index: number) => string
  pagination?: boolean
  selectable?: boolean
  enablePinning?: boolean
  enableResizing?: boolean
  pageSizeOptions?: number[]
  manualSorting?: boolean
  manualPagination?: boolean
  manualFiltering?: boolean
  pageCount?: number
  rowCount?: number
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  paginationState?: PaginationState
  onPaginationChange?: OnChangeFn<PaginationState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  columnVisibility?: Record<string, boolean>
  onColumnVisibilityChange?: OnChangeFn<Record<string, boolean>>
  columnPinning?: ColumnPinningState
  onColumnPinningChange?: OnChangeFn<ColumnPinningState>
  columnSizing?: ColumnSizingState
  onColumnSizingChange?: OnChangeFn<ColumnSizingState>
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  globalFilter?: string
  onGlobalFilterChange?: OnChangeFn<string>
  meta?: TableMeta<TData>
}

import type {
  ColumnFiltersState,
  ColumnVisibilityState as VisibilityState,
  OnChangeFn,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
  Updater,
} from '@tanstack/react-table'
import { useTable } from '@tanstack/react-table'
import { useCallback, useMemo, useState } from 'react'

import type {
  DataTableStateProps,
  TableColumnDef as ColumnDef,
  TableInstance as TanStackTable,
} from '@/lib/data-table-types'
import {
  createStableRowId,
  DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
  getValidPageSize,
  isSortingStateEqual,
  parsePageIndexParam,
  parseSortingParam,
  serializeSortingParam,
  tritronikTableFeatures,
} from '@/lib/tanstack-table'

export interface DataTableRouterOptions<
  TSearch extends Record<string, unknown> = Record<string, unknown>,
> {
  /**
   * Nilai search params saat ini dari TanStack Router (misal dari Route.useSearch() atau state search).
   */
  search?: TSearch

  /**
   * Fungsi navigate dari TanStack Router (misal dari useNavigate() atau Route.useNavigate()).
   */
  navigate?: (opts: {
    search: (prev: TSearch) => TSearch
    replace?: boolean
  }) => void | Promise<void>

  /**
   * Query parameter key untuk pagination page index pada URL. Default: 'page' (1-based pada URL)
   */
  pageParamKey?: string

  /**
   * Query parameter key untuk ukuran halaman pada URL. Default: 'pageSize'
   */
  pageSizeParamKey?: string

  /**
   * Query parameter key untuk sorting pada URL. Default: 'sort' (format: 'field:asc' | 'field:desc')
   */
  sortParamKey?: string

  /**
   * Query parameter key untuk global filter search query pada URL. Default: 'q'
   */
  searchParamKey?: string

  /**
   * Ukuran halaman default jika tidak ditentukan di URL. Default: 10
   */
  defaultPageSize?: number

  /**
   * Apakah navigasi update URL menggunakan replace (history replace). Default: true
   */
  replace?: boolean
}

export interface UseDataTableOptions<
  TData extends RowData,
  TValue = unknown,
  TSearch extends Record<string, unknown> = Record<string, unknown>,
> {
  /**
   * Definisi kolom native TanStack Table
   */
  columns: ColumnDef<TData, TValue>[]

  /**
   * Array data baris tabel
   */
  data: TData[]

  /**
   * Extractor ID stabil. Sediakan jika data tidak memiliki `id` scalar atau
   * identitas baris perlu bertahan saat data diurutkan ulang/dimuat ulang.
   */
  getRowId?: (row: TData, index: number) => string

  // Inisialisasi State Awal
  initialSorting?: SortingState
  initialPagination?: Partial<PaginationState>
  initialRowSelection?: RowSelectionState
  initialColumnVisibility?: VisibilityState
  initialColumnFilters?: ColumnFiltersState
  initialGlobalFilter?: string

  // Feature Toggles
  pagination?: boolean
  selectable?: boolean
  pageSizeOptions?: number[]

  // Server-side / Manual Mode Overrides
  manualSorting?: boolean
  manualPagination?: boolean
  manualFiltering?: boolean
  pageCount?: number
  rowCount?: number

  /**
   * Opsi integrasi opsional dengan TanStack Router URL search params.
   * Berikan objek `DataTableRouterOptions` berisi `search` dan `navigate` untuk sinkronisasi URL.
   */
  router?: DataTableRouterOptions<TSearch>
}

export interface UseDataTableReturn<TData extends RowData, TValue = unknown> {
  /**
   * Instance TanStack Table yang sudah terkonfigurasi
   */
  table: TanStackTable<TData>

  /**
   * Props siap pakai untuk di-spread langsung ke `<DataTable {...tableProps} />`
   */
  tableProps: DataTableStateProps<TData, TValue>

  // Pagination Controls
  pagination: PaginationState
  setPagination: OnChangeFn<PaginationState>
  setPageIndex: (pageIndex: number) => void
  setPageSize: (pageSize: number) => void

  // Sorting Controls
  sorting: SortingState
  setSorting: OnChangeFn<SortingState>

  // Selection Controls
  rowSelection: RowSelectionState
  setRowSelection: OnChangeFn<RowSelectionState>
  selectedRows: TData[]
  isAllRowsSelected: boolean
  isSomeRowsSelected: boolean
  resetRowSelection: () => void

  // Global Filter Controls
  globalFilter: string
  setGlobalFilter: (query: string) => void

  // Column Visibility & Filters
  columnVisibility: VisibilityState
  setColumnVisibility: OnChangeFn<VisibilityState>
  columnFilters: ColumnFiltersState
  setColumnFilters: OnChangeFn<ColumnFiltersState>

  // Reset Helpers
  resetAll: () => void
}

/**
 * Custom Hook untuk menyederhanakan dan mengotomatiskan penggunaan `DataTable`.
 * Mengelola pagination, sorting, row selection, column visibility, dan search filter secara terpadu,
 * dengan opsi integrasi bawaan ke TanStack Router URL search params.
 */
export function useDataTable<
  TData extends RowData,
  TValue = unknown,
  TSearch extends Record<string, unknown> = Record<string, unknown>,
>({
  columns,
  data,
  getRowId,
  initialSorting = [],
  initialPagination = { pageIndex: 0, pageSize: 10 },
  initialRowSelection = {},
  initialColumnVisibility = {},
  initialColumnFilters = [],
  initialGlobalFilter = '',
  pagination: enablePagination = true,
  selectable: enableSelection = false,
  pageSizeOptions = [...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS],
  manualSorting = false,
  manualPagination = false,
  manualFiltering = false,
  pageCount,
  rowCount,
  router,
}: UseDataTableOptions<TData, TValue, TSearch>): UseDataTableReturn<
  TData,
  TValue
> {
  const isRouterEnabled = Boolean(
    router?.search !== undefined && router?.navigate !== undefined,
  )
  const pageParamKey = router?.pageParamKey ?? 'page'
  const pageSizeParamKey = router?.pageSizeParamKey ?? 'pageSize'
  const sortParamKey = router?.sortParamKey ?? 'sort'
  const searchParamKey = router?.searchParamKey ?? 'q'
  const defaultPageSize =
    router?.defaultPageSize ?? initialPagination.pageSize ?? 10
  const replace = router?.replace ?? true
  const search = router?.search
  const navigate = router?.navigate

  // Local state fallbacks ketika tidak menggunakan router
  const [localPagination, setLocalPagination] = useState<PaginationState>({
    pageIndex: initialPagination.pageIndex ?? 0,
    pageSize: initialPagination.pageSize ?? defaultPageSize,
  })
  const [localSorting, setLocalSorting] = useState<SortingState>(initialSorting)
  const [localGlobalFilter, setLocalGlobalFilter] =
    useState<string>(initialGlobalFilter)

  // Router Parsers
  const routerPagination = useMemo<PaginationState>(() => {
    if (!isRouterEnabled || !search) return localPagination
    const pageIndex = parsePageIndexParam(search[pageParamKey])
    const pageSize = getValidPageSize(
      search[pageSizeParamKey],
      pageSizeOptions,
      defaultPageSize,
    )
    return { pageIndex, pageSize }
  }, [
    isRouterEnabled,
    search,
    pageParamKey,
    pageSizeParamKey,
    defaultPageSize,
    pageSizeOptions,
    localPagination,
  ])

  const routerSorting = useMemo<SortingState>(() => {
    if (!isRouterEnabled || !search) return []
    return parseSortingParam(search[sortParamKey])
  }, [isRouterEnabled, search, sortParamKey])

  const routerGlobalFilter = useMemo<string>(() => {
    if (!isRouterEnabled || !search) return ''
    const rawFilter = search[searchParamKey]
    return typeof rawFilter === 'string' ? rawFilter : ''
  }, [isRouterEnabled, search, searchParamKey])

  // Router Handlers with equality check guards
  const onRouterPaginationChange = useCallback(
    (updaterOrValue: Updater<PaginationState>) => {
      const next =
        typeof updaterOrValue === 'function'
          ? updaterOrValue(routerPagination)
          : updaterOrValue

      if (
        next.pageIndex === routerPagination.pageIndex &&
        next.pageSize === routerPagination.pageSize
      ) {
        return
      }

      if (navigate) {
        navigate({
          search: (prev) => {
            const nextSearch = { ...prev }
            const nextUrlPage = next.pageIndex + 1

            if (nextUrlPage <= 1) {
              delete nextSearch[pageParamKey]
            } else {
              ;(nextSearch as Record<string, unknown>)[pageParamKey] =
                nextUrlPage
            }

            if (next.pageSize === defaultPageSize) {
              delete nextSearch[pageSizeParamKey]
            } else {
              ;(nextSearch as Record<string, unknown>)[pageSizeParamKey] =
                next.pageSize
            }

            return nextSearch
          },
          replace,
        })
      }
    },
    [
      routerPagination,
      navigate,
      pageParamKey,
      pageSizeParamKey,
      defaultPageSize,
      replace,
    ],
  )

  const onRouterSortingChange = useCallback(
    (updaterOrValue: Updater<SortingState>) => {
      const next =
        typeof updaterOrValue === 'function'
          ? updaterOrValue(routerSorting)
          : updaterOrValue

      if (isSortingStateEqual(next, routerSorting)) return

      if (navigate) {
        navigate({
          search: (prev) => {
            const nextSearch = { ...prev }
            const serialized = serializeSortingParam(next)
            if (!serialized) {
              delete nextSearch[sortParamKey]
            } else {
              ;(nextSearch as Record<string, unknown>)[sortParamKey] =
                serialized
            }
            delete nextSearch[pageParamKey]
            return nextSearch
          },
          replace,
        })
      }
    },
    [routerSorting, navigate, sortParamKey, pageParamKey, replace],
  )

  const onRouterGlobalFilterChange = useCallback(
    (updaterOrValue: Updater<string>) => {
      const next =
        typeof updaterOrValue === 'function'
          ? updaterOrValue(routerGlobalFilter)
          : updaterOrValue

      if (next === routerGlobalFilter) {
        return
      }

      if (navigate) {
        navigate({
          search: (prev) => {
            const nextSearch = { ...prev }
            if (!next || next.trim() === '') {
              delete nextSearch[searchParamKey]
            } else {
              ;(nextSearch as Record<string, unknown>)[searchParamKey] =
                next.trim()
            }
            delete nextSearch[pageParamKey]
            return nextSearch
          },
          replace,
        })
      }
    },
    [routerGlobalFilter, navigate, searchParamKey, pageParamKey, replace],
  )

  // Active States & Handlers
  const pagination = isRouterEnabled ? routerPagination : localPagination
  const onPaginationChange: OnChangeFn<PaginationState> = isRouterEnabled
    ? onRouterPaginationChange
    : setLocalPagination

  const sorting = isRouterEnabled ? routerSorting : localSorting
  const onSortingChange: OnChangeFn<SortingState> = isRouterEnabled
    ? onRouterSortingChange
    : setLocalSorting

  const globalFilter = isRouterEnabled ? routerGlobalFilter : localGlobalFilter
  const onGlobalFilterChange: OnChangeFn<string> = isRouterEnabled
    ? onRouterGlobalFilterChange
    : setLocalGlobalFilter

  // Local state untuk selection, visibility, dan column filters
  const [rowSelection, setRowSelection] =
    useState<RowSelectionState>(initialRowSelection)
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    initialColumnVisibility,
  )
  const [columnFilters, setColumnFilters] =
    useState<ColumnFiltersState>(initialColumnFilters)
  const defaultGetRowId = useMemo(() => createStableRowId<TData>(), [])

  // Inisialisasi TanStack Table
  const table = useTable<typeof tritronikTableFeatures, TData>({
    features: tritronikTableFeatures,
    data,
    columns: columns as ColumnDef<TData, unknown>[],
    state: {
      pagination,
      sorting,
      rowSelection,
      columnVisibility,
      columnFilters,
      globalFilter,
    },
    pageCount: manualPagination ? pageCount : undefined,
    rowCount: manualPagination ? rowCount : undefined,
    manualPagination: manualPagination || !enablePagination,
    manualSorting,
    manualFiltering,
    autoResetPageIndex: false,
    onPaginationChange,
    onSortingChange,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange,
    getRowId: getRowId ?? defaultGetRowId,
  })

  // Selected row helpers
  const selectedRows = table
    .getSelectedRowModel()
    .rows.map((row) => row.original)

  const isAllRowsSelected = table.getIsAllRowsSelected()
  const isSomeRowsSelected = table.getIsSomeRowsSelected() && !isAllRowsSelected

  const resetRowSelection = useCallback(() => {
    setRowSelection({})
  }, [])

  const setPageIndex = useCallback(
    (pageIndex: number) => {
      onPaginationChange({ pageIndex, pageSize: pagination.pageSize })
    },
    [onPaginationChange, pagination.pageSize],
  )

  const setPageSize = useCallback(
    (pageSize: number) => {
      onPaginationChange({ pageIndex: 0, pageSize })
    },
    [onPaginationChange],
  )

  const resetAll = useCallback(() => {
    if (isRouterEnabled && navigate) {
      navigate({
        search: (prev) => {
          const nextSearch = { ...prev }
          delete nextSearch[pageParamKey]
          delete nextSearch[pageSizeParamKey]
          delete nextSearch[sortParamKey]
          delete nextSearch[searchParamKey]
          return nextSearch
        },
        replace,
      })
    } else {
      setLocalPagination({
        pageIndex: initialPagination.pageIndex ?? 0,
        pageSize: initialPagination.pageSize ?? defaultPageSize,
      })
      setLocalSorting(initialSorting)
      setLocalGlobalFilter(initialGlobalFilter)
    }
    setRowSelection({})
    setColumnVisibility(initialColumnVisibility)
    setColumnFilters(initialColumnFilters)
  }, [
    isRouterEnabled,
    navigate,
    pageParamKey,
    pageSizeParamKey,
    sortParamKey,
    searchParamKey,
    replace,
    initialPagination,
    defaultPageSize,
    initialSorting,
    initialGlobalFilter,
    initialColumnVisibility,
    initialColumnFilters,
  ])

  // Object Props yang siap langsung di-spread ke <DataTable {...tableProps} />
  const tableProps = useMemo<DataTableStateProps<TData, TValue>>(
    () => ({
      columns,
      data,
      table,
      pagination: enablePagination,
      selectable: enableSelection,
      pageSizeOptions,
      manualPagination,
      manualSorting,
      manualFiltering,
      pageCount,
      rowCount,
      getRowId: getRowId ?? defaultGetRowId,
      sorting,
      onSortingChange,
      paginationState: pagination,
      onPaginationChange,
      rowSelection,
      onRowSelectionChange: setRowSelection,
      columnVisibility,
      onColumnVisibilityChange: setColumnVisibility,
      columnFilters,
      onColumnFiltersChange: setColumnFilters,
      globalFilter,
      onGlobalFilterChange,
    }),
    [
      columns,
      data,
      table,
      enablePagination,
      enableSelection,
      pageSizeOptions,
      manualPagination,
      manualSorting,
      manualFiltering,
      pageCount,
      rowCount,
      getRowId,
      defaultGetRowId,
      sorting,
      onSortingChange,
      pagination,
      onPaginationChange,
      rowSelection,
      columnVisibility,
      columnFilters,
      globalFilter,
      onGlobalFilterChange,
    ],
  )

  return {
    table,
    tableProps,
    pagination,
    setPagination: onPaginationChange,
    setPageIndex,
    setPageSize,
    sorting,
    setSorting: onSortingChange,
    rowSelection,
    setRowSelection,
    selectedRows,
    isAllRowsSelected,
    isSomeRowsSelected,
    resetRowSelection,
    globalFilter,
    setGlobalFilter: onGlobalFilterChange,
    columnVisibility,
    setColumnVisibility,
    columnFilters,
    setColumnFilters,
    resetAll,
  }
}

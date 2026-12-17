import type {
  ColumnPinningState,
  RowData,
  SortingState,
  Updater,
} from '@tanstack/react-table'
import { AlertCircleIcon, InboxIcon, RefreshCwIcon } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'

import {
  DataTable,
  type DataTableSortModel,
} from '@/components/composed/data-table'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import type { TableColumnDef } from '@/lib/data-table-types'
import {
  createStableRowId,
  DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
} from '@/lib/tanstack-table'
import { cn } from '@/lib/utils'

import { ListTableStatusProvider } from './list-table-context'

export interface ListTablePaginationValue {
  /** 1-based page number. */
  page: number
  pageSize: number
}

export interface ListTableEmptyConfig {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
}

export interface ListTableErrorConfig {
  title?: ReactNode
  description?: ReactNode
  actionLabel?: ReactNode
  icon?: ReactNode
}

export type ListTableColumnDef<TData extends RowData> = TableColumnDef<
  TData,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
>

export type ListTableError = Error | string
export type ListTableErrorValue = ListTableError | null

export interface ListTableProps<TData extends RowData> {
  columns: ListTableColumnDef<TData>[]
  data: TData[]
  getRowId?: (row: TData, index: number) => string
  /** 1-based current page number. */
  page: number
  pageSize: number
  totalCount: number
  pageSizeOptions?: number[]
  onPaginationChange: (next: ListTablePaginationValue) => void
  sort?: DataTableSortModel
  onSortChange?: (nextSort: DataTableSortModel) => void
  isLoading?: boolean
  isFetching?: boolean
  isPlaceholderData?: boolean
  skeletonRowCount?: number
  error?: ListTableErrorValue
  onRetry?: () => void
  errorDisplayVariant?: 'alert' | 'empty'
  errorState?: ListTableErrorConfig
  emptyState?: ListTableEmptyConfig
  emptyVariant?: 'default' | 'brand'
  disablePagination?: boolean
  enablePinning?: boolean
  columnPinning?: ColumnPinningState
  onRowClick?: (row: TData, index: number) => void
  striped?: boolean
  caption?: ReactNode
  rowsPerPageLabel?: ReactNode
  previousPageLabel?: string
  nextPageLabel?: string
  pageLabel?: (page: number) => string
  className?: string
  containerClassName?: string
  tableContainerClassName?: string
}

function getErrorText(error: ListTableError): string {
  if (typeof error === 'string') return error
  return error.message || 'Failed to load data.'
}

function ListTableSkeletonCell({
  isActions,
}: Readonly<{ isActions: boolean }>) {
  if (isActions) {
    return (
      <div className="flex justify-center">
        <Skeleton className="h-3.5 w-6" />
      </div>
    )
  }
  return <Skeleton className="h-3.5 w-full max-w-36" />
}

function toSkeletonColumns<TData extends RowData>(
  columns: ListTableColumnDef<TData>[],
): ListTableColumnDef<TData>[] {
  return columns.map((col, colIndex) => ({
    ...col,
    id: col.id ?? `skeleton-col-${colIndex}`,
    enableSorting: false,
    cell: () => <ListTableSkeletonCell isActions={col.id === 'actions'} />,
  }))
}

function createSkeletonRows<TData>(count: number): TData[] {
  return Array.from(
    { length: count },
    (_, index) => ({ __skeletonIndex: index }) as unknown as TData,
  )
}

function getSkeletonRowId<TData>(_row: TData, index: number): string {
  return `skeleton-row-${index}`
}

function applySortingUpdater(
  updater: Updater<SortingState>,
  currentSorting: SortingState,
  onSortChange?: (nextSort: DataTableSortModel) => void,
) {
  if (!onSortChange) return
  const next = typeof updater === 'function' ? updater(currentSorting) : updater
  const first = next[0]
  onSortChange(
    first ? { field: first.id, direction: first.desc ? 'desc' : 'asc' } : null,
  )
}

const DEFAULT_DATA_TABLE_COLUMN_WIDTH = 150

function getTotalColumnWidth<TData extends RowData>(
  columns: ListTableColumnDef<TData>[],
): number {
  return columns.reduce((total, col) => {
    const columnMeta = col.meta as { width?: unknown } | undefined
    let width = col.size
    if (typeof columnMeta?.width === 'number') {
      width = columnMeta.width
    }
    if (
      col.size !== undefined &&
      col.size !== DEFAULT_DATA_TABLE_COLUMN_WIDTH
    ) {
      width = col.size
    }
    return total + (width ?? DEFAULT_DATA_TABLE_COLUMN_WIDTH)
  }, 0)
}

function resolveTableRowSlotProps(
  isPlaceholderData: boolean,
  showSkeletonRows: boolean,
) {
  if (isPlaceholderData) {
    return () => ({
      'aria-disabled': true,
      className: 'pointer-events-none select-none',
    })
  }
  if (showSkeletonRows) {
    return () => ({
      'data-slot': 'list-table-skeleton-row',
      className: 'pointer-events-none hover:bg-transparent',
    })
  }
  return undefined
}

function toTanStackSortingState(sort: DataTableSortModel): SortingState {
  return sort ? [{ id: sort.field, desc: sort.direction === 'desc' }] : []
}

function resolveEffectiveTableData<TData>({
  data,
  showSkeletonRows,
  skeletonRowCount,
  isEmptyErrorMode,
}: Readonly<{
  data: TData[]
  showSkeletonRows: boolean
  skeletonRowCount?: number
  isEmptyErrorMode: boolean
}>): TData[] {
  if (showSkeletonRows && skeletonRowCount) {
    return createSkeletonRows<TData>(skeletonRowCount)
  }
  if (isEmptyErrorMode) {
    return []
  }
  return data
}

function resolveListTableFlags<TData>({
  dataLength,
  isLoading,
  isFetching,
  isPlaceholderData,
  disablePagination,
  skeletonRowCount,
  error,
  errorDisplayVariant,
  onRowClick,
}: Readonly<{
  dataLength: number
  isLoading: boolean
  isFetching: boolean
  isPlaceholderData: boolean
  disablePagination: boolean
  skeletonRowCount?: number
  error: ListTableErrorValue
  errorDisplayVariant: 'alert' | 'empty'
  onRowClick?: (row: TData, index: number) => void
}>) {
  const showSkeletonRows =
    Boolean(skeletonRowCount && skeletonRowCount > 0) &&
    isLoading &&
    dataLength === 0
  const showInitialError = Boolean(error) && dataLength === 0 && !isLoading
  const isBusy = isLoading || isFetching

  return {
    showSkeletonRows,
    showInitialError,
    showAlertError: showInitialError && errorDisplayVariant === 'alert',
    isEmptyErrorMode: showInitialError && errorDisplayVariant === 'empty',
    showRefetchErrorBanner: Boolean(error) && dataLength > 0,
    isBusy,
    tableLoading: !showInitialError && isBusy,
    paginationLoading: [isBusy, isPlaceholderData, disablePagination].some(
      Boolean,
    ),
    placeholderAttr: isPlaceholderData ? ('true' as const) : undefined,
    interactiveRowClick:
      onRowClick && !isPlaceholderData && !showSkeletonRows
        ? onRowClick
        : undefined,
  }
}

function resolveListTableSlotProps({
  tableContainerClassName,
  forceTableFixed,
  isPlaceholderData,
  showSkeletonRows,
}: Readonly<{
  tableContainerClassName?: string
  forceTableFixed: boolean
  isPlaceholderData: boolean
  showSkeletonRows: boolean
}>) {
  return {
    tableContainer: {
      className: cn('overflow-y-hidden', tableContainerClassName),
    },
    ...(forceTableFixed ? { table: { className: 'table-fixed' } } : {}),
    row: resolveTableRowSlotProps(isPlaceholderData, showSkeletonRows),
  }
}

/**
 * Keeps horizontal column pinning active only while the table card is narrower than
 * the combined column widths so wide viewports span full card width without right-side gaps.
 */
function useResponsiveColumnPinning<TData extends RowData>(
  enablePinning: boolean,
  columns: ListTableColumnDef<TData>[],
) {
  const [tableCardElement, setTableCardElement] =
    useState<HTMLDivElement | null>(null)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)

  useEffect(() => {
    if (!enablePinning || !tableCardElement) return
    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver((entries) => {
      const entryWidth = entries[0]?.contentRect.width
      const measuredWidth =
        typeof entryWidth === 'number' && entryWidth > 0
          ? entryWidth
          : tableCardElement.clientWidth
      if (measuredWidth > 0) {
        setContainerWidth(Math.floor(measuredWidth))
      }
    })

    observer.observe(tableCardElement)
    return () => observer.disconnect()
  }, [enablePinning, tableCardElement])

  const totalColumnWidth = useMemo(
    () => getTotalColumnWidth(columns),
    [columns],
  )
  const effectiveEnablePinning =
    enablePinning &&
    (containerWidth === null || containerWidth < totalColumnWidth)

  return { setTableCardElement, effectiveEnablePinning }
}

function ListTableRefetchErrorBanner({
  error,
  onRetry,
}: Readonly<{ error: ListTableError; onRetry?: () => void }>) {
  return (
    <div
      role="alert"
      data-slot="list-table-refetch-error"
      className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-sm"
    >
      <div className="flex items-center gap-2">
        <AlertCircleIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>{getErrorText(error)}</span>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="mini"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
        >
          Retry
        </Button>
      )}
    </div>
  )
}

export interface ListTableErrorConfig {
  title?: ReactNode
  description?: ReactNode
  actionLabel?: ReactNode
  icon?: ReactNode
}

export interface ListTableErrorStateProps {
  error: ListTableError
  errorState?: ListTableErrorConfig
  onRetry?: () => void
  className?: string
}

function ListTableAlertErrorCard({
  error,
  errorState,
  onRetry,
  className,
}: Readonly<ListTableErrorStateProps>) {
  return (
    <div
      role="alert"
      data-slot="list-table-error"
      className={cn(
        'border-error-border bg-error text-error-foreground flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center',
        className,
      )}
    >
      <AlertCircleIcon aria-hidden="true" className="size-8" />
      <div className="space-y-1">
        <p className="text-sm leading-5 font-semibold">
          {errorState?.title ?? 'Unable to load records'}
        </p>
        <p className="text-xs leading-4 opacity-90">
          {errorState?.description ?? getErrorText(error)}
        </p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="small"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-4" />}
        >
          {errorState?.actionLabel ?? 'Retry'}
        </Button>
      )}
    </div>
  )
}

function ListTableBrandEmptyError({
  error,
  errorState,
  onRetry,
}: Readonly<Omit<ListTableErrorStateProps, 'className'>>) {
  return (
    <Empty role="alert" className="w-full px-6 py-12 whitespace-normal">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {errorState?.icon ?? <AlertCircleIcon aria-hidden="true" />}
        </EmptyMedia>
        <EmptyTitle>{errorState?.title ?? 'Unable to load records'}</EmptyTitle>
        <EmptyDescription>
          {errorState?.description ?? getErrorText(error)}
        </EmptyDescription>
      </EmptyHeader>
      {onRetry && (
        <EmptyContent className="pt-2">
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={onRetry}
          >
            {errorState?.actionLabel ?? 'Try Again'}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

function ListTableEmptyDisplay({
  showInitialError,
  error,
  errorDisplayVariant,
  errorState,
  onRetry,
  emptyVariant,
  emptyState,
}: Readonly<{
  showInitialError: boolean
  error: ListTableErrorValue
  errorDisplayVariant: 'alert' | 'empty'
  errorState?: ListTableErrorConfig
  onRetry?: () => void
  emptyVariant: 'default' | 'brand'
  emptyState?: ListTableEmptyConfig
}>) {
  if (showInitialError && error && errorDisplayVariant === 'empty') {
    return (
      <ListTableBrandEmptyError
        error={error}
        errorState={errorState}
        onRetry={onRetry}
      />
    )
  }

  if (emptyVariant === 'brand') {
    return (
      <Empty className="w-full px-6 py-12 whitespace-normal">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {emptyState?.icon ?? <InboxIcon aria-hidden="true" />}
          </EmptyMedia>
          <EmptyTitle>{emptyState?.title ?? 'No records found'}</EmptyTitle>
          <EmptyDescription>
            {emptyState?.description ??
              'No entries match your current search or filter criteria.'}
          </EmptyDescription>
        </EmptyHeader>
        {emptyState?.action && (
          <EmptyContent className="pt-2">{emptyState.action}</EmptyContent>
        )}
      </Empty>
    )
  }

  return (
    <Empty className="w-md max-w-full gap-3 px-6 py-4 whitespace-normal">
      <EmptyHeader className="w-full max-w-[24rem] gap-1.5">
        <EmptyMedia
          variant="icon"
          className="bg-muted text-muted-foreground mb-1 size-10 rounded-full"
        >
          {emptyState?.icon ?? (
            <InboxIcon aria-hidden="true" className="size-5" />
          )}
        </EmptyMedia>
        <EmptyTitle className="text-foreground text-sm font-semibold">
          {emptyState?.title ?? 'No records found'}
        </EmptyTitle>
        <EmptyDescription className="text-muted-foreground text-sm leading-5 whitespace-normal">
          {emptyState?.description ??
            'No entries match your current search or filter criteria.'}
        </EmptyDescription>
      </EmptyHeader>
      {emptyState?.action && (
        <EmptyContent className="w-full max-w-[24rem] pt-1">
          {emptyState.action}
        </EmptyContent>
      )}
    </Empty>
  )
}

function getPageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | 'ellipsis'> {
  if (totalPages <= 0) return []
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  if (currentPage <= 3) return [1, 2, 3, 4, 'ellipsis', totalPages]
  if (currentPage >= totalPages - 2) {
    return [
      1,
      'ellipsis',
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ]
  }
  return [
    1,
    'ellipsis',
    currentPage - 1,
    currentPage,
    currentPage + 1,
    'ellipsis',
    totalPages,
  ]
}

interface ListTablePaginationProps {
  page: number
  pageSize: number
  totalCount: number
  pageSizeOptions: number[]
  rowsPerPageLabel: ReactNode
  previousPageLabel: string
  nextPageLabel: string
  pageLabel: (page: number) => string
  loading: boolean
  onPaginationChange: (next: ListTablePaginationValue) => void
}

function ListTablePagination({
  page,
  pageSize,
  totalCount,
  pageSizeOptions,
  rowsPerPageLabel,
  previousPageLabel,
  nextPageLabel,
  pageLabel,
  loading,
  onPaginationChange,
}: Readonly<ListTablePaginationProps>) {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(0, Math.ceil(totalCount / safePageSize))
  const canPrevious = page > 1
  const canNext = totalPages > 0 && page < totalPages
  const pageNumbers = getPageNumbers(page, totalPages)

  return (
    <div
      data-slot="data-table-pagination"
      data-testid="data-table-pagination"
      className="border-border flex flex-col items-center justify-between gap-4 border-t p-4 text-sm md:flex-row"
    >
      <div data-slot="data-table-page-size" className="flex items-center gap-2">
        <Select
          value={String(pageSize)}
          disabled={loading}
          onValueChange={(value) => {
            const nextSize = Number(value)
            if (
              !Number.isFinite(nextSize) ||
              nextSize <= 0 ||
              nextSize === pageSize
            ) {
              return
            }
            onPaginationChange({ page: 1, pageSize: nextSize })
          }}
        >
          <SelectTrigger size="small" className="w-auto min-w-15">
            <SelectValue placeholder={String(pageSize)} />
          </SelectTrigger>
          <SelectContent side="top">
            {pageSizeOptions.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground text-sm leading-5">
          {rowsPerPageLabel}
        </span>
      </div>

      <Pagination className="mx-0 w-auto">
        <PaginationContent className="flex-wrap justify-center gap-1">
          <PaginationItem>
            <PaginationPrevious
              size="small"
              aria-label={previousPageLabel}
              aria-disabled={!canPrevious || loading}
              tabIndex={!canPrevious || loading ? -1 : 0}
              onClick={(event) => {
                event.preventDefault()
                if (!canPrevious || loading) return
                onPaginationChange({ page: page - 1, pageSize })
              }}
              className={cn(
                'cursor-pointer px-2.5 text-xs',
                (!canPrevious || loading) &&
                  'text-muted-foreground pointer-events-none',
              )}
            />
          </PaginationItem>

          {pageNumbers.map((pageItem, index) => {
            let itemKey = `page-${pageItem}`
            if (pageItem === 'ellipsis') {
              itemKey = index <= 2 ? 'ellipsis-start' : 'ellipsis-end'
            }

            return (
              <PaginationItem key={itemKey}>
                {pageItem === 'ellipsis' ? (
                  <PaginationEllipsis className="relative size-8" />
                ) : (
                  <PaginationLink
                    size="icon-small"
                    aria-label={pageLabel(pageItem)}
                    aria-disabled={loading}
                    tabIndex={loading ? -1 : 0}
                    isActive={pageItem === page}
                    onClick={(event) => {
                      event.preventDefault()
                      if (loading || pageItem === page) return
                      onPaginationChange({ page: pageItem, pageSize })
                    }}
                    className="size-8 cursor-pointer text-xs"
                  >
                    {pageItem}
                  </PaginationLink>
                )}
              </PaginationItem>
            )
          })}

          <PaginationItem>
            <PaginationNext
              size="small"
              aria-label={nextPageLabel}
              aria-disabled={!canNext || loading}
              tabIndex={!canNext || loading ? -1 : 0}
              onClick={(event) => {
                event.preventDefault()
                if (!canNext || loading) return
                onPaginationChange({ page: page + 1, pageSize })
              }}
              className={cn(
                'cursor-pointer px-2.5 text-xs',
                (!canNext || loading) &&
                  'text-muted-foreground pointer-events-none',
              )}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}

/**
 * Typed table adapter over `@tritronik-ui/composed-data-table` with a single controlled
 * pagination owner, single-sort support, error/empty/loading states, and placeholder-data guards.
 */
export function ListTable<TData extends RowData>({
  columns,
  data,
  getRowId,
  page,
  pageSize,
  totalCount,
  pageSizeOptions = [...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS],
  onPaginationChange,
  sort = null,
  onSortChange,
  isLoading = false,
  isFetching = false,
  isPlaceholderData = false,
  skeletonRowCount,
  error = null,
  onRetry,
  errorDisplayVariant = 'alert',
  errorState,
  emptyState,
  emptyVariant = 'default',
  disablePagination = false,
  enablePinning = false,
  columnPinning,
  onRowClick,
  striped = false,
  caption,
  rowsPerPageLabel = 'Rows per page',
  previousPageLabel = 'Previous page',
  nextPageLabel = 'Next page',
  pageLabel = (targetPage: number) => `Page ${targetPage}`,
  className,
  containerClassName,
  tableContainerClassName,
}: Readonly<ListTableProps<TData>>) {
  const defaultGetRowId = useMemo(() => createStableRowId<TData>(), [])
  const resolvedGetRowId = getRowId ?? defaultGetRowId

  const sortingState = useMemo<SortingState>(
    () => toTanStackSortingState(sort),
    [sort],
  )

  const handleSortingChange = (updater: Updater<SortingState>) => {
    applySortingUpdater(updater, sortingState, onSortChange)
  }

  const flags = resolveListTableFlags({
    dataLength: data.length,
    isLoading,
    isFetching,
    isPlaceholderData,
    disablePagination,
    skeletonRowCount,
    error,
    errorDisplayVariant,
    onRowClick,
  })

  const statusContextValue = useMemo(
    () => ({ isPlaceholderData }),
    [isPlaceholderData],
  )

  const effectiveColumns = useMemo<ListTableColumnDef<TData>[]>(
    () => (flags.showSkeletonRows ? toSkeletonColumns(columns) : columns),
    [columns, flags.showSkeletonRows],
  )

  const effectiveData = useMemo<TData[]>(
    () =>
      resolveEffectiveTableData({
        data,
        showSkeletonRows: flags.showSkeletonRows,
        skeletonRowCount,
        isEmptyErrorMode: flags.isEmptyErrorMode,
      }),
    [data, flags.isEmptyErrorMode, flags.showSkeletonRows, skeletonRowCount],
  )

  const effectiveGetRowId = flags.showSkeletonRows
    ? getSkeletonRowId<TData>
    : resolvedGetRowId

  const { setTableCardElement, effectiveEnablePinning } =
    useResponsiveColumnPinning(enablePinning, effectiveColumns)

  if (flags.showAlertError && error) {
    return (
      <ListTableAlertErrorCard
        error={error}
        errorState={errorState}
        onRetry={onRetry}
        className={className}
      />
    )
  }

  const emptyMessage = (
    <ListTableEmptyDisplay
      showInitialError={flags.showInitialError}
      error={error}
      errorDisplayVariant={errorDisplayVariant}
      errorState={errorState}
      onRetry={onRetry}
      emptyVariant={emptyVariant}
      emptyState={emptyState}
    />
  )

  return (
    <ListTableStatusProvider value={statusContextValue}>
      <div
        data-slot="list-table"
        data-placeholder-data={flags.placeholderAttr}
        aria-busy={flags.isBusy || undefined}
        className={cn('flex flex-col gap-3', className)}
      >
        {flags.showRefetchErrorBanner && error && (
          <ListTableRefetchErrorBanner error={error} onRetry={onRetry} />
        )}

        <div
          ref={setTableCardElement}
          className={cn(
            'border-border bg-card overflow-hidden rounded-lg border transition-opacity',
            isPlaceholderData && 'opacity-75',
            containerClassName,
          )}
        >
          <DataTable
            columns={effectiveColumns}
            data={effectiveData}
            getRowId={effectiveGetRowId}
            striped={striped}
            caption={caption}
            loading={flags.tableLoading}
            loadingVariant="linear"
            loadingMessage="Loading records..."
            emptyMessage={emptyMessage}
            pagination={false}
            manualPagination
            manualSorting
            sorting={sortingState}
            onSortingChange={handleSortingChange}
            enablePinning={effectiveEnablePinning}
            columnPinning={effectiveEnablePinning ? columnPinning : undefined}
            onRowClick={flags.interactiveRowClick}
            slotProps={resolveListTableSlotProps({
              tableContainerClassName,
              forceTableFixed: enablePinning && !effectiveEnablePinning,
              isPlaceholderData,
              showSkeletonRows: flags.showSkeletonRows,
            })}
          />
          <ListTablePagination
            page={page}
            pageSize={pageSize}
            totalCount={totalCount}
            pageSizeOptions={pageSizeOptions}
            rowsPerPageLabel={rowsPerPageLabel}
            previousPageLabel={previousPageLabel}
            nextPageLabel={nextPageLabel}
            pageLabel={pageLabel}
            loading={flags.paginationLoading}
            onPaginationChange={onPaginationChange}
          />
        </div>
      </div>
    </ListTableStatusProvider>
  )
}

import type {
  Cell,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSizingState,
  ColumnVisibilityState as VisibilityState,
  Header,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table'
import { flexRender, useTable } from '@tanstack/react-table'
import type {
  ComponentProps,
  CSSProperties,
  ReactElement,
  ReactNode,
} from 'react'
import {
  Fragment,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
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
import {
  Table,
  type TableAlignment,
  TableBody,
  type TableBodyProps,
  TableCaption,
  type TableCaptionProps,
  TableCell,
  type TableCellProps,
  TableCellText,
  type TableCellTextProps,
  TableCircularLoading,
  type TableDensity,
  TableEmpty,
  TableFooter,
  type TableFooterProps,
  TableHead,
  TableHeader,
  type TableHeaderProps,
  type TableHeadProps,
  TableLinearLoading,
  type TableLoadingVariant,
  type TableProps as TablePrimitiveProps,
  TableRow,
  type TableRowProps,
  TableSortButton,
  type TableSortDirection,
} from '@/components/ui/table'
import type {
  UseDataTableOptions,
  UseDataTableReturn,
} from '@/hooks/use-data-table'
import type {
  DataTableStateProps,
  TableColumnDef as ColumnDef,
  TableInstance as TanStackTable,
  TableMeta,
  TableRow as Row,
} from '@/lib/data-table-types'
import {
  handleTableRowClick,
  shouldActivateTableRow,
  shouldToggleTableSort,
} from '@/lib/table-interactions'
import {
  createStableRowId,
  DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
  tritronikTableFeatures,
} from '@/lib/tanstack-table'
import { cn } from '@/lib/utils'

// ============================================================================
// 1. Default (TanStack DataTable)
// ============================================================================

type DataTableAlignment = TableAlignment
type SortDirectionValue = TableSortDirection
type DataTableLoadingVariant = TableLoadingVariant
type AriaSortValue = 'ascending' | 'descending' | 'none' | undefined
type DimensionWidth = number | string | undefined
type PinningPosition = 'start' | 'end' | false

interface DataTableColumnMeta {
  align?: DataTableAlignment
  headerAlign?: DataTableAlignment
  density?: TableDensity
  width?: string | number
  minWidth?: string | number
  headerClassName?: string
  cellClassName?: string
  editable?: boolean
  truncate?: boolean
}

type DataTableSlotProps<TData extends RowData = RowData> = {
  tableContainer?: ComponentProps<'div'>
  table?: TablePrimitiveProps
  header?: TableHeaderProps
  headerRow?: TableRowProps
  headerCell?: TableHeadProps
  body?: TableBodyProps
  row?: TableRowProps | ((row: Row<TData>, index: number) => TableRowProps)
  cell?: TableCellProps
  caption?: TableCaptionProps
  footer?: TableFooterProps
  pagination?: Partial<DataTablePaginationProps<TData>>
}

const alignClassMap: Record<DataTableAlignment, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

function getPageNumbers(
  current: number,
  total: number,
): Array<number | 'ellipsis'> {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  const page = current + 1
  if (page <= 3) return [1, 2, 3, 4, 'ellipsis', total]
  if (page >= total - 2)
    return [1, 'ellipsis', total - 3, total - 2, total - 1, total]
  return [1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', total]
}

function resolveDimensionWidth(
  colSize: number,
  metaWidth: DimensionWidth,
  isResizingOrPinning: boolean,
): DimensionWidth {
  if (isResizingOrPinning) return colSize
  if (metaWidth !== undefined) return metaWidth
  if (colSize !== 150) return colSize
  return undefined
}

function getAriaSort(
  sortDir: SortDirectionValue,
  canSort: boolean,
): AriaSortValue {
  if (sortDir === 'asc') return 'ascending'
  if (sortDir === 'desc') return 'descending'
  if (canSort) return 'none'
  return undefined
}

function renderPaginationSummary(
  selectedRowsCount: number,
  totalRows: number,
  pageIndex: number,
  pageSize: number,
): ReactNode {
  if (selectedRowsCount > 0) {
    return (
      <>
        <span className="text-foreground font-semibold">
          {selectedRowsCount}
        </span>{' '}
        of <span className="text-foreground font-semibold">{totalRows}</span>{' '}
        row(s) selected
      </>
    )
  }
  if (totalRows > 0) {
    return (
      <>
        Showing{' '}
        <span className="text-foreground font-semibold">
          {pageIndex * pageSize + 1}
        </span>{' '}
        to{' '}
        <span className="text-foreground font-semibold">
          {Math.min((pageIndex + 1) * pageSize, totalRows)}
        </span>{' '}
        of <span className="text-foreground font-semibold">{totalRows}</span>{' '}
        entries
      </>
    )
  }
  return null
}

function getPinningStyle(
  isPinned: PinningPosition,
  startOffset: number,
  afterOffset: number,
  zIndex: number,
): CSSProperties {
  if (!isPinned) return {}
  return {
    position: 'sticky',
    left: isPinned === 'start' ? `${startOffset}px` : undefined,
    right: isPinned === 'end' ? `${afterOffset}px` : undefined,
    zIndex,
  }
}

function getPinnedRowBackgroundStyle(
  isPinned: boolean,
  striped: boolean,
  isEven: boolean,
  isSelected: boolean,
): CSSProperties {
  if (!isPinned) return {}
  if (striped && isEven && !isSelected) {
    return {
      backgroundColor: 'var(--background)',
      backgroundImage:
        'linear-gradient(var(--table-striped-background), var(--table-striped-background))',
    }
  }
  return { backgroundColor: 'var(--background)' }
}

function getPinnedCellClasses(
  isPinned: boolean,
  isSelected: boolean,
  isLastStartPinned: boolean,
  isFirstEndPinned: boolean,
): string[] {
  if (!isPinned) return []
  const classes = [
    'group-hover/row:bg-accent group-data-hover/row:bg-accent group-hover/row:bg-none',
    'group-active/row:bg-accent-2 group-data-active/row:bg-accent-2 group-active/row:bg-none',
  ]
  if (isSelected)
    classes.push('bg-accent-3 group-hover/row:bg-accent-3 bg-none')
  if (isLastStartPinned) classes.push('shadow-[inset_-1px_0_0_var(--border)]')
  if (isFirstEndPinned) classes.push('shadow-[inset_1px_0_0_var(--border)]')
  return classes
}

function renderHeaderContent<TData extends RowData, TValue = unknown>(
  header: Header<typeof tritronikTableFeatures, TData, TValue>,
  align: DataTableAlignment,
  canSort: boolean,
  sortDir: SortDirectionValue,
): ReactNode {
  if (header.isPlaceholder) return null
  const renderedContent = flexRender(
    header.column.columnDef.header,
    header.getContext(),
  )
  if (!canSort) return renderedContent

  const headerTitle =
    typeof header.column.columnDef.header === 'string'
      ? header.column.columnDef.header
      : header.column.id

  return (
    <TableSortButton
      direction={sortDir}
      align={align}
      aria-label={`Sort by ${headerTitle}`}
    >
      {renderedContent}
    </TableSortButton>
  )
}

function renderEmptyContent(
  loading: boolean,
  loadingVariant: TableLoadingVariant,
  emptyMessage: ReactNode,
  loadingMessage?: ReactNode,
) {
  if (loading && loadingVariant === 'linear') {
    return (
      <div className="text-xs font-medium">
        {loadingMessage ?? 'Loading...'}
      </div>
    )
  }
  if (loading) return null
  return <div className="text-xs font-medium">{emptyMessage}</div>
}

interface HeaderResizeHandleProps {
  canResize: boolean
  isResizing: boolean
  onResize: (e: unknown) => void
  headerTitle?: string
}

function HeaderResizeHandle({
  canResize,
  isResizing,
  headerTitle,
  onResize,
}: Readonly<HeaderResizeHandleProps>) {
  if (!canResize) return null

  return (
    <button
      type="button"
      data-slot="table-resize-handle"
      data-testid="table-resize-handle"
      aria-label={`Resize column ${headerTitle ?? ''}`.trim()}
      onMouseDown={onResize}
      onTouchStart={onResize}
      onClick={(e) => {
        e.stopPropagation()
      }}
      className={cn(
        'hover:bg-primary focus-visible:outline-ring-primary data-focus:outline-ring-primary absolute top-0 right-0 z-10 h-full w-1.5 cursor-col-resize touch-none border-0 bg-transparent p-0 transition-colors outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        isResizing && 'bg-primary',
      )}
    />
  )
}

interface DataTablePaginationProps<
  TData extends RowData = RowData,
> extends ComponentProps<'div'> {
  table: TanStackTable<TData>
  pageSizeOptions?: number[]
  loading?: boolean
  totalCount?: number
  rowsPerPageLabel?: ReactNode
  renderSummary?: (params: {
    selectedRowsCount: number
    totalRows: number
    pageIndex: number
    pageSize: number
  }) => ReactNode
}

function DataTablePagination<TData extends RowData>({
  table,
  pageSizeOptions = [...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS],
  loading = false,
  totalCount,
  rowsPerPageLabel = 'Rows per page:',
  renderSummary,
  className,
  ...props
}: Readonly<DataTablePaginationProps<TData>>) {
  const { pageIndex, pageSize } = table.state.pagination
  const totalRows = totalCount ?? table.getRowCount()
  const totalPages = table.getPageCount()
  const pageNumbers = getPageNumbers(pageIndex, totalPages)
  const selectedRowsCount = table.getFilteredSelectedRowModel().rows.length

  return (
    <div
      data-slot="data-table-pagination"
      data-testid="data-table-pagination"
      {...props}
      className={cn(
        'border-border flex flex-col items-center justify-between gap-4 border-t px-4 py-3 text-xs md:flex-row',
        className,
      )}
    >
      <div className="text-muted-foreground w-full text-center font-medium md:w-auto md:text-left">
        {renderSummary
          ? renderSummary({
              selectedRowsCount,
              totalRows,
              pageIndex,
              pageSize,
            })
          : renderPaginationSummary(
              selectedRowsCount,
              totalRows,
              pageIndex,
              pageSize,
            )}
      </div>

      <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:gap-6 md:w-auto md:justify-end">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground font-medium">
            {rowsPerPageLabel}
          </span>
          <Select
            value={String(pageSize)}
            disabled={loading}
            onValueChange={(val) => {
              table.setPageSize(Number(val))
              table.setPageIndex(0)
            }}
          >
            <SelectTrigger className="h-8 w-18 text-xs">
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
        </div>

        <Pagination className="mx-0">
          <PaginationContent className="flex-wrap justify-center gap-1">
            <PaginationItem>
              <PaginationPrevious
                size="small"
                aria-label="Previous page"
                aria-disabled={!table.getCanPreviousPage() || loading}
                tabIndex={!table.getCanPreviousPage() || loading ? -1 : 0}
                onClick={(e) => {
                  e.preventDefault()
                  if (!table.getCanPreviousPage() || loading) return
                  table.previousPage()
                }}
                className={cn(
                  'cursor-pointer px-2.5 text-xs',
                  (!table.getCanPreviousPage() || loading) &&
                    'text-muted-foreground pointer-events-none',
                )}
              />
            </PaginationItem>

            {pageNumbers.map((pageItem, idx) => {
              let itemKey = `page-${pageItem}`
              if (pageItem === 'ellipsis') {
                itemKey = idx <= 2 ? 'ellipsis-start' : 'ellipsis-end'
              }

              return (
                <PaginationItem key={itemKey}>
                  {pageItem === 'ellipsis' ? (
                    <PaginationEllipsis className="size-8" />
                  ) : (
                    <PaginationLink
                      size="icon-small"
                      aria-label={`Page ${pageItem}`}
                      aria-disabled={loading}
                      tabIndex={loading ? -1 : 0}
                      isActive={pageItem === pageIndex + 1}
                      onClick={(e) => {
                        e.preventDefault()
                        if (loading) return
                        table.setPageIndex(pageItem - 1)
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
                aria-label="Next page"
                aria-disabled={!table.getCanNextPage() || loading}
                tabIndex={!table.getCanNextPage() || loading ? -1 : 0}
                onClick={(e) => {
                  e.preventDefault()
                  if (!table.getCanNextPage() || loading) return
                  table.nextPage()
                }}
                className={cn(
                  'cursor-pointer px-2.5 text-xs',
                  (!table.getCanNextPage() || loading) &&
                    'text-muted-foreground pointer-events-none',
                )}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  )
}

interface DataTableHeaderCellProps<TData extends RowData, TValue = unknown> {
  header: Header<typeof tritronikTableFeatures, TData, TValue>
  lastStartPinnedId?: string
  firstEndPinnedId?: string
  enableResizing: boolean
  enablePinning: boolean
  slotProps?: DataTableSlotProps<TData>
}

function DataTableHeaderCell<TData extends RowData, TValue = unknown>({
  header,
  lastStartPinnedId,
  firstEndPinnedId,
  enableResizing,
  enablePinning,
  slotProps,
}: Readonly<DataTableHeaderCellProps<TData, TValue>>) {
  const columnMeta: DataTableColumnMeta | undefined =
    header.column.columnDef.meta

  const align =
    columnMeta?.headerAlign ??
    columnMeta?.align ??
    slotProps?.headerCell?.align ??
    'left'
  const canSort = header.column.getCanSort()
  const sortDir = header.column.getIsSorted()
  const isPinned = header.column.getIsPinned()
  const isLastStartPinned =
    isPinned === 'start' && header.column.id === lastStartPinnedId
  const isFirstEndPinned =
    isPinned === 'end' && header.column.id === firstEndPinnedId
  const canResize = enableResizing && header.column.getCanResize()
  const isResizing = header.column.getIsResizing()
  const colSize = header.column.getSize()
  const resolvedWidth = resolveDimensionWidth(
    colSize,
    columnMeta?.width,
    enableResizing || enablePinning,
  )

  const pinningStyle = getPinningStyle(
    isPinned,
    header.column.getStart('start'),
    header.column.getAfter('end'),
    20,
  )

  const headerTitle =
    typeof header.column.columnDef.header === 'string'
      ? header.column.columnDef.header
      : header.column.id

  return (
    <TableHead
      title={headerTitle}
      {...slotProps?.headerCell}
      align={align}
      density={columnMeta?.density ?? slotProps?.headerCell?.density}
      truncate={columnMeta?.truncate ?? slotProps?.headerCell?.truncate}
      style={{
        width: resolvedWidth,
        minWidth:
          columnMeta?.minWidth ?? (enablePinning ? resolvedWidth : undefined),
        maxWidth: enableResizing || enablePinning ? resolvedWidth : undefined,
        ...pinningStyle,
        ...slotProps?.headerCell?.style,
      }}
      aria-sort={getAriaSort(sortDir, canSort)}
      data-pinned={isPinned || undefined}
      data-state={sortDir ? 'selected' : undefined}
      onClick={(event) => {
        slotProps?.headerCell?.onClick?.(event)
        if (shouldToggleTableSort(event, canSort)) {
          header.column.getToggleSortingHandler()?.(event)
        }
      }}
      className={cn(
        'relative',
        canSort &&
          'hover:bg-accent active:bg-accent-2 cursor-pointer select-none',

        isPinned && 'bg-background',
        isLastStartPinned && 'shadow-[inset_-1px_0_0_var(--border)]',
        isFirstEndPinned && 'shadow-[inset_1px_0_0_var(--border)]',
        columnMeta?.headerClassName,
        slotProps?.headerCell?.className,
      )}
    >
      {renderHeaderContent(header, align, canSort, sortDir)}
      <HeaderResizeHandle
        canResize={canResize}
        isResizing={isResizing}
        headerTitle={headerTitle}
        onResize={header.getResizeHandler()}
      />
    </TableHead>
  )
}

function serializeCellValue(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return value.toString()
  }
  if (typeof value === 'object') {
    if (value instanceof Date) return value.toISOString()
    return JSON.stringify(value)
  }
  return ''
}

function updateRowValue<
  TData extends RowData,
  TValue extends ReactNode = ReactNode,
>(
  column: DataTableColumnDef<TData, TValue>,
  row: TData,
  newValue: unknown,
): TData {
  const value = column.valueParser
    ? column.valueParser({ row, value: newValue, field: column.field })
    : newValue
  return column.valueSetter
    ? column.valueSetter({ row, value, field: column.field })
    : ({ ...(row as object), [column.field]: value } as TData)
}

interface EditableDataTableCellProps<
  TData extends RowData = RowData,
  TValue extends ReactNode = ReactNode,
> {
  column: DataTableColumnDef<TData, TValue>
  row: TData
  value: unknown
  content: ReactNode
  index: number
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void
}

function EditableDataTableCell<
  TData extends RowData = RowData,
  TValue extends ReactNode = ReactNode,
>({
  column,
  row,
  value,
  content,
  index,
  onRowUpdate,
}: Readonly<EditableDataTableCellProps<TData, TValue>>) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const editInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) {
      editInputRef.current?.focus()
    }
  }, [editing])

  const align = column.align ?? 'left'

  const startEditing = () => {
    setDraft(serializeCellValue(value))
    setEditing(true)
  }

  if (!editing) {
    return (
      <button
        type="button"
        className={cn(
          'focus-visible:outline-ring-primary data-focus:outline-ring-primary w-full cursor-pointer rounded-sm border-0 bg-transparent p-0 text-inherit transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
          alignClassMap[align],
        )}
        onDoubleClick={startEditing}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            startEditing()
          }
        }}
      >
        {content}
      </button>
    )
  }

  return (
    <Input
      ref={editInputRef}
      aria-label={`Edit ${column.headerName ?? column.field}`}
      data-testid={`input-edit-${column.field}`}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        onRowUpdate?.(updateRowValue(column, row, draft), row, index)
        setEditing(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') setEditing(false)
      }}
      onClick={(event) => event.stopPropagation()}
    />
  )
}

interface DataTableRowCellProps<TData extends RowData, TValue = unknown> {
  cell: Cell<typeof tritronikTableFeatures, TData, TValue>
  lastStartPinnedId?: string
  firstEndPinnedId?: string
  enableResizing: boolean
  enablePinning: boolean
  striped: boolean
  isEven: boolean
  isSelected: boolean
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void
  slotProps?: DataTableSlotProps<TData>
}

function DataTableRowCell<TData extends RowData, TValue = unknown>({
  cell,
  lastStartPinnedId,
  firstEndPinnedId,
  enableResizing,
  enablePinning,
  striped,
  isEven,
  isSelected,
  onRowUpdate,
  slotProps,
}: Readonly<DataTableRowCellProps<TData, TValue>>) {
  const columnMeta: DataTableColumnMeta | undefined = cell.column.columnDef.meta

  const align = columnMeta?.align ?? slotProps?.cell?.align ?? 'left'
  const isPinned = cell.column.getIsPinned()
  const isLastStartPinned =
    isPinned === 'start' && cell.column.id === lastStartPinnedId
  const isFirstEndPinned =
    isPinned === 'end' && cell.column.id === firstEndPinnedId
  const colSize = cell.column.getSize()
  const resolvedWidth = resolveDimensionWidth(
    colSize,
    columnMeta?.width,
    enableResizing || enablePinning,
  )

  const pinningStyle = getPinningStyle(
    isPinned,
    cell.column.getStart('start'),
    cell.column.getAfter('end'),
    2,
  )
  const pinnedBackgroundStyle = getPinnedRowBackgroundStyle(
    Boolean(isPinned),
    striped,
    isEven,
    isSelected,
  )
  const pinnedClasses = getPinnedCellClasses(
    Boolean(isPinned),
    isSelected,
    isLastStartPinned,
    isFirstEndPinned,
  )

  const rawCellValue = cell.getValue()
  const rawTitle = serializeCellValue(rawCellValue)
  const cellTitle = rawTitle !== '' ? rawTitle : undefined

  return (
    <TableCell
      title={cellTitle}
      {...slotProps?.cell}
      align={align}
      density={columnMeta?.density ?? slotProps?.cell?.density}
      truncate={columnMeta?.truncate ?? slotProps?.cell?.truncate}
      style={{
        width: resolvedWidth,
        minWidth:
          columnMeta?.minWidth ?? (enablePinning ? resolvedWidth : undefined),
        maxWidth: enableResizing || enablePinning ? resolvedWidth : undefined,
        ...pinningStyle,
        ...pinnedBackgroundStyle,
        ...slotProps?.cell?.style,
      }}
      data-pinned={isPinned || undefined}
      className={cn(
        pinnedClasses,
        columnMeta?.cellClassName,
        slotProps?.cell?.className,
      )}
    >
      {columnMeta?.editable ? (
        <EditableDataTableCell
          column={{
            field: cell.column.id,
            headerName:
              typeof cell.column.columnDef.header === 'string'
                ? cell.column.columnDef.header
                : cell.column.id,
            align,
          }}
          row={cell.row.original}
          value={cell.getValue()}
          content={flexRender(cell.column.columnDef.cell, cell.getContext())}
          index={cell.row.index}
          onRowUpdate={onRowUpdate}
        />
      ) : (
        flexRender(cell.column.columnDef.cell, cell.getContext())
      )}
    </TableCell>
  )
}

function createSelectColumn<TData extends RowData>(): ColumnDef<
  TData,
  unknown
> {
  return {
    id: 'select',
    size: 48,
    minSize: 48,
    maxSize: 48,
    enablePinning: true,
    header: ({ table }) => {
      const isAllSelected = table.getIsAllPageRowsSelected()
      const isSomeSelected = table.getIsSomePageRowsSelected() && !isAllSelected

      return (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={isAllSelected}
            indeterminate={isSomeSelected}
            onCheckedChange={(checked) =>
              table.toggleAllPageRowsSelected(Boolean(checked))
            }
            aria-label="Select all rows"
          />
        </div>
      )
    },
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
          aria-label={`Select row ${row.id}`}
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    meta: {
      width: 48,
      minWidth: 48,
      align: 'center',
      headerAlign: 'center',
      cellClassName: 'w-12 px-2 text-center',
      headerClassName: 'w-12 px-2 text-center',
    },
  }
}

interface DataTableProps<TData extends RowData, TValue = unknown>
  extends
    DataTableStateProps<TData, TValue>,
    Omit<ComponentProps<'div'>, 'children' | 'footer'> {
  caption?: ReactNode
  emptyMessage?: ReactNode
  loadingMessage?: ReactNode
  loading?: boolean
  loadingVariant?: DataTableLoadingVariant
  striped?: boolean
  showHeader?: boolean
  className?: string
  tableClassName?: string
  containerClassName?: string
  headerRowClassName?: string
  rowClassName?: string | ((row: TData, index: number) => string)
  onRowClick?: (row: TData, index: number) => void
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void
  footer?: ReactNode
  renderDetailRow?: (row: Row<TData>, colSpan: number) => ReactNode
  slotProps?: DataTableSlotProps<TData>
  rowsPerPageLabel?: ReactNode
}

function TanStackDataTable<TData extends RowData, TValue = unknown>({
  columns = [],
  data = [],
  table: customTable,
  getRowId,
  caption,
  emptyMessage = 'No results.',
  loadingMessage = 'Loading...',
  loading = false,
  loadingVariant = 'linear',
  striped = true,
  showHeader = true,
  className,
  tableClassName,
  containerClassName,
  headerRowClassName,
  rowClassName,
  onRowClick,
  onRowUpdate,
  footer,
  renderDetailRow,
  slotProps,
  rowsPerPageLabel = 'Rows per page:',

  // Feature Toggles
  pagination = false,
  selectable = false,
  enablePinning = false,
  enableResizing = false,
  pageSizeOptions = [...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS],

  // Server-side / Manual Mode Overrides
  manualSorting = false,
  manualPagination = false,
  manualFiltering = false,
  pageCount,
  rowCount,

  // Controlled States & State Handlers
  sorting,
  onSortingChange,
  paginationState,
  onPaginationChange,
  rowSelection,
  onRowSelectionChange,
  columnVisibility,
  onColumnVisibilityChange,
  columnPinning,
  onColumnPinningChange,
  columnSizing,
  onColumnSizingChange,
  columnFilters,
  onColumnFiltersChange,
  globalFilter,
  onGlobalFilterChange,
  meta,
  ...props
}: Readonly<DataTableProps<TData, TValue>>) {
  // Internal fallback states when uncontrolled
  const [internalSorting, setInternalSorting] = useState<SortingState>([])
  const [internalPagination, setInternalPagination] = useState<PaginationState>(
    {
      pageIndex: 0,
      pageSize: pageSizeOptions[0] ?? 10,
    },
  )
  const [internalRowSelection, setInternalRowSelection] =
    useState<RowSelectionState>({})
  const [internalColumnVisibility, setInternalColumnVisibility] =
    useState<VisibilityState>({})
  const [internalColumnPinning, setInternalColumnPinning] =
    useState<ColumnPinningState>({ start: [], end: [] })
  const [internalColumnSizing, setInternalColumnSizing] =
    useState<ColumnSizingState>({})
  const [internalColumnFilters, setInternalColumnFilters] =
    useState<ColumnFiltersState>([])
  const [internalGlobalFilter, setInternalGlobalFilter] = useState<string>('')
  const defaultGetRowId = useMemo(() => createStableRowId<TData>(), [])

  const normalizedColumnPinning = useMemo(() => {
    if (!columnPinning) return undefined
    const raw = columnPinning as unknown as Record<string, unknown>
    return {
      start: ((raw.start ?? raw.left ?? []) as string[]) || [],
      end: ((raw.end ?? raw.right ?? []) as string[]) || [],
    }
  }, [columnPinning])

  const selectColumn = useMemo(() => createSelectColumn<TData>(), [])

  // Auto-inject selection checkbox column if selectable is true and no selection column is present
  const resolvedColumns = useMemo(() => {
    const normalizedColumns = columns.map((col) => {
      const columnMeta: DataTableColumnMeta | undefined = col.meta
      let explicitWidth = col.size
      if (typeof columnMeta?.width === 'number') {
        explicitWidth = columnMeta.width
      }
      if (col.size !== undefined && col.size !== 150) {
        explicitWidth = col.size
      }

      let explicitMinWidth = col.minSize
      if (typeof columnMeta?.minWidth === 'number') {
        explicitMinWidth = columnMeta.minWidth
      }
      if (col.minSize !== undefined && col.minSize !== 20) {
        explicitMinWidth = col.minSize
      }

      if (explicitWidth === col.size && explicitMinWidth === col.minSize)
        return col

      return {
        ...col,
        ...(explicitWidth !== undefined ? { size: explicitWidth } : {}),
        ...(explicitMinWidth !== undefined
          ? { minSize: explicitMinWidth }
          : {}),
      }
    })

    if (!selectable) return normalizedColumns

    return [selectColumn, ...normalizedColumns]
  }, [columns, selectable, selectColumn])

  const defaultTable = useTable<typeof tritronikTableFeatures, TData>({
    features: tritronikTableFeatures,
    data,
    columns: resolvedColumns as ColumnDef<TData, unknown>[],
    defaultColumn: {
      minSize: 60,
    },
    state: {
      sorting: sorting ?? internalSorting,
      pagination: paginationState ?? internalPagination,
      rowSelection: rowSelection ?? internalRowSelection,
      columnVisibility: columnVisibility ?? internalColumnVisibility,
      columnPinning: normalizedColumnPinning ?? internalColumnPinning,
      columnSizing: columnSizing ?? internalColumnSizing,
      columnFilters: columnFilters ?? internalColumnFilters,
      globalFilter: globalFilter ?? internalGlobalFilter,
    },
    onSortingChange: onSortingChange ?? setInternalSorting,
    onPaginationChange: onPaginationChange ?? setInternalPagination,
    onRowSelectionChange: onRowSelectionChange ?? setInternalRowSelection,
    onColumnVisibilityChange:
      onColumnVisibilityChange ?? setInternalColumnVisibility,
    onColumnPinningChange: onColumnPinningChange ?? setInternalColumnPinning,
    onColumnSizingChange: onColumnSizingChange ?? setInternalColumnSizing,
    onColumnFiltersChange: onColumnFiltersChange ?? setInternalColumnFilters,
    onGlobalFilterChange: onGlobalFilterChange ?? setInternalGlobalFilter,
    enableRowSelection: selectable,
    enableColumnPinning: enablePinning,
    enableColumnResizing: enableResizing,
    columnResizeMode: 'onChange',
    manualSorting,
    manualFiltering,
    autoResetPageIndex: false,
    pageCount,
    rowCount,
    manualPagination: manualPagination || !pagination,
    getRowId: getRowId ?? defaultGetRowId,
    meta,
  })

  const activeTable = customTable ?? defaultTable
  const rows = activeTable.getRowModel().rows
  const visibleLeafColumns = activeTable.getVisibleLeafColumns()
  const colSpanCount = visibleLeafColumns.length || 1
  const currentPinning =
    activeTable.state?.columnPinning ??
    normalizedColumnPinning ??
    internalColumnPinning
  const lastStartPinnedId =
    currentPinning?.start?.[currentPinning.start.length - 1]
  const firstEndPinnedId = currentPinning?.end?.[0]

  return (
    <div
      data-slot="data-table-composed"
      data-testid="data-table-composed"
      aria-busy={loading}
      {...props}
      className={cn('flex w-full flex-col', className)}
    >
      <div
        data-slot="data-table-container"
        data-testid="data-table-container"
        {...slotProps?.tableContainer}
        className={cn(
          '@container relative w-full overflow-x-auto',
          containerClassName,
          slotProps?.tableContainer?.className,
          loading && loadingVariant === 'circular' && 'overflow-x-hidden',
        )}
        style={{
          containerType: 'inline-size',
          ...slotProps?.tableContainer?.style,
        }}
      >
        <Table
          scrollable={false}
          {...slotProps?.table}
          className={cn(
            (enableResizing || enablePinning) && 'table-fixed',
            tableClassName,
            slotProps?.table?.className,
          )}
          style={{
            minWidth: enableResizing || enablePinning ? undefined : '100%',
            width:
              enableResizing || enablePinning
                ? activeTable.getTotalSize()
                : undefined,
            ...slotProps?.table?.style,
          }}
        >
          {caption && (
            <TableCaption {...slotProps?.caption}>{caption}</TableCaption>
          )}
          {showHeader && (
            <TableHeader {...slotProps?.header}>
              {activeTable.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  {...slotProps?.headerRow}
                  className={cn(
                    'hover:bg-transparent data-hover:bg-transparent',
                    headerRowClassName,
                    slotProps?.headerRow?.className,
                  )}
                >
                  {headerGroup.headers.map((header) => (
                    <DataTableHeaderCell
                      key={header.id}
                      header={header}
                      lastStartPinnedId={lastStartPinnedId}
                      firstEndPinnedId={firstEndPinnedId}
                      enableResizing={enableResizing}
                      enablePinning={enablePinning}
                      slotProps={slotProps}
                    />
                  ))}
                </TableRow>
              ))}
            </TableHeader>
          )}
          <TableBody {...slotProps?.body}>
            {loading && loadingVariant === 'linear' && (
              <TableLinearLoading colSpan={colSpanCount} />
            )}

            {rows.length === 0 ? (
              <TableEmpty colSpan={colSpanCount}>
                {renderEmptyContent(
                  loading,
                  loadingVariant,
                  emptyMessage,
                  loadingMessage,
                )}
              </TableEmpty>
            ) : (
              rows.map((row, index) => {
                const isSelected = row.getIsSelected()
                const isEven = index % 2 === 1
                const customRowClass =
                  typeof rowClassName === 'function'
                    ? rowClassName(row.original, index)
                    : rowClassName

                const rowProps =
                  typeof slotProps?.row === 'function'
                    ? slotProps.row(row, index)
                    : slotProps?.row
                const isRowInteractive = Boolean(
                  onRowClick || rowProps?.onClick,
                )

                return (
                  <Fragment key={row.id}>
                    <TableRow
                      data-state={isSelected ? 'selected' : undefined}
                      {...rowProps}
                      onClick={(e) => {
                        handleTableRowClick(
                          e,
                          rowProps?.onClick,
                          onRowClick,
                          row.original,
                          index,
                        )
                      }}
                      className={cn(
                        'group/row',
                        striped &&
                          isEven &&
                          !isSelected &&
                          'bg-table-striped-background',
                        isRowInteractive && 'cursor-pointer',
                        customRowClass,
                        rowProps?.className,
                      )}
                      tabIndex={isRowInteractive ? 0 : rowProps?.tabIndex}
                      aria-label={
                        isRowInteractive
                          ? (rowProps?.['aria-label'] ?? `Row ${row.id}`)
                          : rowProps?.['aria-label']
                      }
                      onKeyDown={(e) => {
                        rowProps?.onKeyDown?.(e)
                        if (
                          shouldActivateTableRow(
                            e.key,
                            e.defaultPrevented,
                            isRowInteractive,
                            e.target,
                            e.currentTarget,
                          )
                        ) {
                          e.preventDefault()
                          e.currentTarget.click()
                        }
                      }}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <DataTableRowCell
                          key={cell.id}
                          cell={cell}
                          lastStartPinnedId={lastStartPinnedId}
                          firstEndPinnedId={firstEndPinnedId}
                          enableResizing={enableResizing}
                          enablePinning={enablePinning}
                          striped={striped}
                          isEven={isEven}
                          isSelected={isSelected}
                          onRowUpdate={onRowUpdate}
                          slotProps={slotProps}
                        />
                      ))}
                    </TableRow>
                    {renderDetailRow?.(row, colSpanCount)}
                  </Fragment>
                )
              })
            )}
          </TableBody>
          {footer && <TableFooter {...slotProps?.footer}>{footer}</TableFooter>}
        </Table>
        {loading && loadingVariant === 'circular' && <TableCircularLoading />}
      </div>

      {pagination && (
        <DataTablePagination
          table={activeTable}
          pageSizeOptions={pageSizeOptions}
          loading={loading}
          totalCount={rowCount}
          rowsPerPageLabel={rowsPerPageLabel}
          {...slotProps?.pagination}
        />
      )}
    </div>
  )
}

// ============================================================================
// 2. Declarative DataTable
// ============================================================================

type DataTablePaginationMode = 'client' | 'server'
type DataTableSortingMode = 'client' | 'server'
type DataTableSortDirection = 'asc' | 'desc' | null

type DataTableSortModel = {
  field: string
  direction: 'asc' | 'desc'
} | null

type DataTableValueGetterParams<R> = {
  row: R
  value: unknown
  field: string
}

type DataTableValueFormatterParams<R, V = unknown> = {
  row: R
  value: V
  field: string
}

type DataTableValueSetterParams<R, V = unknown> = {
  row: R
  value: V
  field: string
}

type DataTableValueParserParams<R, V = unknown> = {
  row: R
  value: V
  field: string
}

type DataTableCellParams<R, V extends ReactNode = ReactNode> = {
  row: R
  value: unknown
  formattedValue: V
  field: string
  index: number
}

type DataTableColumnDef<R, V extends ReactNode = ReactNode> = {
  field: string
  headerName?: string
  width?: string | number
  minWidth?: string | number
  align?: DataTableAlignment
  headerAlign?: DataTableAlignment
  density?: TableDensity
  editable?: boolean
  truncate?: boolean
  valueGetter?: (params: DataTableValueGetterParams<R>) => unknown
  valueFormatter?: (params: DataTableValueFormatterParams<R>) => V
  valueSetter?: (params: DataTableValueSetterParams<R>) => R
  valueParser?: (params: DataTableValueParserParams<R>) => unknown
  renderCell?: (params: DataTableCellParams<R, V>) => ReactNode
  headerClassName?: string
  cellClassName?: string
  sortable?: boolean
}

interface DeclarativeDataTableSlotProps<TData extends RowData> extends Omit<
  DataTableSlotProps<TData>,
  'row'
> {
  row?: TableRowProps | ((row: TData, index: number) => TableRowProps)
}

function resolveSortingState(
  sortModel: DataTableSortModel | undefined,
  internalSorting: SortingState,
): SortingState {
  if (sortModel === undefined) return internalSorting
  if (!sortModel) return []
  return [{ id: sortModel.field, desc: sortModel.direction === 'desc' }]
}

function resolveDefaultCellContent(formatted: unknown): ReactNode {
  if (formatted == null) return ''
  if (
    typeof formatted === 'string' ||
    typeof formatted === 'number' ||
    typeof formatted === 'boolean'
  ) {
    return formatted
  }
  if (isValidElement(formatted)) return formatted
  if (typeof formatted === 'bigint') return formatted.toString()
  if (typeof formatted === 'object') {
    if (formatted instanceof Date) return formatted.toISOString()
    return JSON.stringify(formatted)
  }
  return ''
}

interface DeclarativeCellRendererProps<
  TData extends object,
  TValue extends ReactNode = ReactNode,
> {
  column: DataTableColumnDef<TData, TValue>
  row: Row<TData>
  value: unknown
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void
}

function DeclarativeCellRenderer<
  TData extends object,
  TValue extends ReactNode = ReactNode,
>({
  column,
  row,
  value,
  onRowUpdate,
}: Readonly<DeclarativeCellRendererProps<TData, TValue>>) {
  const formatted = column.valueFormatter
    ? column.valueFormatter({
        row: row.original,
        value,
        field: column.field,
      })
    : value

  const content = column.renderCell
    ? column.renderCell({
        row: row.original,
        value,
        formattedValue: formatted as TValue,
        field: column.field,
        index: row.index,
      })
    : resolveDefaultCellContent(formatted)

  if (column.editable) {
    return (
      <EditableDataTableCell
        column={column}
        row={row.original}
        value={value}
        content={content}
        index={row.index}
        onRowUpdate={onRowUpdate}
      />
    )
  }

  return content
}

function convertDeclarativeColumn<
  TData extends RowData,
  TValue extends ReactNode = ReactNode,
>(
  column: DataTableColumnDef<TData, TValue>,
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void,
): ColumnDef<TData, unknown> {
  return {
    id: column.field,
    accessorFn: (row) => {
      const value = (row as Record<string, unknown>)[column.field]
      return column.valueGetter
        ? column.valueGetter({ row, value, field: column.field })
        : value
    },
    header: column.headerName ?? column.field,
    enableSorting: column.sortable ?? false,
    meta: {
      width: column.width,
      minWidth: column.minWidth,
      align: column.align,
      headerAlign: column.headerAlign,
      density: column.density,
      headerClassName: column.headerClassName,
      cellClassName: column.cellClassName,
      editable: column.editable,
      truncate: column.truncate,
    },
    cell: ({ row, getValue }) => (
      <DeclarativeCellRenderer
        column={column}
        row={row}
        value={getValue()}
        onRowUpdate={onRowUpdate}
      />
    ),
  }
}

interface DeclarativeDataTableProps<
  TData extends RowData,
  TValue extends ReactNode = ReactNode,
> extends Omit<ComponentProps<'div'>, 'children' | 'footer'> {
  columns?: Array<DataTableColumnDef<TData, TValue>>
  data?: TData[]
  getRowId?: (row: TData, index: number) => string | number
  caption?: ReactNode
  emptyMessage?: ReactNode
  loadingMessage?: ReactNode
  loading?: boolean
  loadingVariant?: DataTableLoadingVariant
  striped?: boolean
  showHeader?: boolean
  className?: string
  tableClassName?: string
  containerClassName?: string
  headerRowClassName?: string
  rowClassName?: string | ((row: TData, index: number) => string)
  onRowClick?: (row: TData, index: number) => void
  onRowUpdate?: (updatedRow: TData, originalRow: TData, index: number) => void
  selectedRowIds?: Array<string | number>
  onSelectionChange?: (selectedIds: Array<string | number>) => void
  selectable?: boolean
  footer?: ReactNode
  slotProps?: DeclarativeDataTableSlotProps<TData>
  renderDetailRow?: (row: TData, colSpan: number, index: number) => ReactNode
  sortModel?: DataTableSortModel
  sortingMode?: DataTableSortingMode
  onSortModelChange?: (sortModel: DataTableSortModel) => void
  pagination?: boolean
  paginationMode?: DataTablePaginationMode
  page?: number
  pageSize?: number
  rowCount?: number
  pageSizeOptions?: number[]
  onPageChange?: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  rowsPerPageLabel?: ReactNode
}

function DeclarativeDataTable<
  TData extends RowData,
  TValue extends ReactNode = ReactNode,
>({
  columns = [],
  data = [],
  getRowId = (row, index) => {
    const value =
      (row as Record<string, unknown>).id ??
      (row as Record<string, unknown>).key
    return typeof value === 'string' || typeof value === 'number'
      ? value
      : index
  },
  selectedRowIds,
  onSelectionChange,
  onRowUpdate,
  renderDetailRow,
  rowClassName,
  slotProps,
  sortModel,
  sortingMode = 'client',
  onSortModelChange,
  paginationMode = 'client',
  page,
  pageSize,
  rowCount,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS],
  ...props
}: Readonly<DeclarativeDataTableProps<TData, TValue>>) {
  const [internalSorting, setInternalSorting] = useState<SortingState>([])
  const [internalPage, setInternalPage] = useState(0)
  const [internalPageSize, setInternalPageSize] = useState(
    pageSizeOptions[0] ?? 10,
  )
  const sorting = resolveSortingState(sortModel, internalSorting)
  const paginationState = {
    pageIndex: page ?? internalPage,
    pageSize: pageSize ?? internalPageSize,
  }
  const rowIds = new Map(
    data.map((row, index) => [
      String(getRowId(row, index)),
      getRowId(row, index),
    ]),
  )
  const rowSelection: RowSelectionState = Object.fromEntries(
    (selectedRowIds ?? []).map((id) => [String(id), true as const]),
  )
  const declarativeRowSlot = slotProps?.row

  const convertedColumns = useMemo(
    () =>
      columns.map((column) => convertDeclarativeColumn(column, onRowUpdate)),
    [columns, onRowUpdate],
  )

  return (
    <TanStackDataTable
      columns={convertedColumns}
      data={data}
      getRowId={(row, index) => String(getRowId(row, index))}
      sorting={sorting}
      onSortingChange={(updater) => {
        const next = typeof updater === 'function' ? updater(sorting) : updater
        if (sortModel === undefined) setInternalSorting(next)
        onSortModelChange?.(
          next[0]
            ? { field: next[0].id, direction: next[0].desc ? 'desc' : 'asc' }
            : null,
        )
      }}
      manualSorting={sortingMode === 'server'}
      paginationState={paginationState}
      onPaginationChange={(updater) => {
        const next =
          typeof updater === 'function' ? updater(paginationState) : updater
        if (page === undefined) setInternalPage(next.pageIndex)
        if (pageSize === undefined) setInternalPageSize(next.pageSize)
        if (next.pageIndex !== paginationState.pageIndex)
          onPageChange?.(next.pageIndex)
        if (next.pageSize !== paginationState.pageSize)
          onPageSizeChange?.(next.pageSize)
      }}
      manualPagination={paginationMode === 'server'}
      rowCount={paginationMode === 'server' ? rowCount : undefined}
      pageSizeOptions={pageSizeOptions}
      rowSelection={rowSelection}
      onRowSelectionChange={(updater) => {
        const next =
          typeof updater === 'function' ? updater(rowSelection) : updater
        onSelectionChange?.(
          Object.keys(next)
            .filter((id) => next[id])
            .map((id) => rowIds.get(id) ?? id),
        )
      }}
      rowClassName={
        typeof rowClassName === 'function'
          ? (row, index) => rowClassName(row, index)
          : rowClassName
      }
      renderDetailRow={
        renderDetailRow
          ? (row, colSpan) => renderDetailRow(row.original, colSpan, row.index)
          : undefined
      }
      slotProps={{
        ...slotProps,
        row:
          typeof declarativeRowSlot === 'function'
            ? (row, index) => declarativeRowSlot(row.original, index)
            : declarativeRowSlot,
      }}
      {...props}
    />
  )
}

// ============================================================================
// 3. DataTable Merge
// ============================================================================

function DataTable<TData extends RowData, TValue extends ReactNode = ReactNode>(
  props: Readonly<DeclarativeDataTableProps<TData, TValue>>,
): ReactElement
function DataTable<TData extends RowData, TValue = unknown>(
  props: Readonly<DataTableProps<TData, TValue>>,
): ReactElement
function DataTable(
  props:
    | Readonly<DataTableProps<RowData>>
    | Readonly<DeclarativeDataTableProps<RowData>>,
): ReactElement {
  const columns = props.columns ?? []
  // Both modes accept `data`; declarative columns and state props identify
  // which adapter should render.
  const isDeclarative =
    columns.some((column) => 'field' in column) ||
    [
      'selectedRowIds',
      'onSelectionChange',
      'sortModel',
      'sortingMode',
      'onSortModelChange',
      'paginationMode',
      'page',
      'pageSize',
      'onPageChange',
      'onPageSizeChange',
    ].some((prop) => prop in props)

  return isDeclarative ? (
    <DeclarativeDataTable {...(props as DeclarativeDataTableProps<RowData>)} />
  ) : (
    <TanStackDataTable {...(props as DataTableProps<RowData>)} />
  )
}

// --- Components ---
export { DataTable, DataTablePagination, TableCellText, updateRowValue }

// --- Types ---
export type {
  ColumnDef,
  DataTableAlignment,
  DataTableCellParams,
  DataTableColumnDef,
  DataTableColumnMeta,
  DataTableLoadingVariant,
  DataTablePaginationMode,
  DataTablePaginationProps,
  DataTableProps,
  DataTableSlotProps,
  DataTableSortDirection,
  DataTableSortingMode,
  DataTableSortModel,
  DataTableValueFormatterParams,
  DataTableValueGetterParams,
  DataTableValueParserParams,
  DataTableValueSetterParams,
  DeclarativeDataTableProps,
  DeclarativeDataTableSlotProps,
  Row,
  TableCellTextProps,
  TableDensity,
  TableMeta,
  TanStackTable,
  UseDataTableOptions,
  UseDataTableReturn,
}

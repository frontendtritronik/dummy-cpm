import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

interface TableProps extends ComponentProps<'table'> {
  scrollable?: boolean
}

function Table({
  className,
  scrollable = true,
  ...props
}: Readonly<TableProps>) {
  return (
    <div
      data-slot="table-container"
      data-testid="table-container"
      className={cn(
        'relative w-full',
        scrollable && '@container overflow-x-auto',
      )}
      style={scrollable ? { containerType: 'inline-size' } : undefined}
    >
      <table // NOSONAR typescript:S5256 -- Table headers are provided dynamically via TableHeader/TableHead children
        data-slot="table"
        data-testid="table"
        {...props}
        className={cn(
          'text-foreground w-full caption-bottom text-sm',
          className,
        )}
      />
    </div>
  )
}

type TableHeaderProps = ComponentProps<'thead'>

function TableHeader({ className, ...props }: Readonly<TableHeaderProps>) {
  return (
    <thead
      data-slot="table-header"
      data-testid="table-header"
      {...props}
      className={cn('[&_tr]:border-b', className)}
    />
  )
}

type TableBodyProps = ComponentProps<'tbody'>

function TableBody({ className, ...props }: Readonly<TableBodyProps>) {
  return (
    <tbody
      data-slot="table-body"
      data-testid="table-body"
      {...props}
      className={cn('[&_tr:last-child]:border-0', className)}
    />
  )
}

type TableFooterProps = ComponentProps<'tfoot'>

function TableFooter({ className, ...props }: Readonly<TableFooterProps>) {
  return (
    <tfoot
      data-slot="table-footer"
      data-testid="table-footer"
      {...props}
      className={cn(
        'bg-muted border-border border-t font-medium [&>tr]:last:border-b-0',
        className,
      )}
    />
  )
}

type TableRowProps = ComponentProps<'tr'>

function TableRow({ className, ...props }: Readonly<TableRowProps>) {
  return (
    <tr
      data-slot="table-row"
      data-testid="table-row"
      {...props}
      className={cn(
        'border-border hover:bg-accent active:bg-accent-2 data-hover:bg-accent data-active:bg-accent-2 has-aria-expanded:bg-accent data-[state=selected]:bg-accent-3 has-[[data-slot=checkbox][data-checked]]:bg-accent-3 has-[[data-slot=radio][data-checked]]:bg-accent-3 has-checked:bg-accent-3 border-b transition-colors',
        className,
      )}
    />
  )
}

type TableAlignment = 'left' | 'center' | 'right'
type TableDensity = 'default' | 'compact' | 'checkbox' | 'none'
type TableLoadingVariant = 'linear' | 'circular'
type TableSortDirection = false | 'asc' | 'desc'

const tableHeadVariants = cva(
  'text-foreground min-h-9 align-middle text-sm leading-5 font-medium tracking-wide',
  {
    variants: {
      align: {
        left: 'text-left',
        center: 'text-center',
        right: 'text-right',
      },
      density: {
        default: 'px-4 py-2',
        compact: 'px-4 py-0.5',
        checkbox: 'px-4 py-2.5',
        none: 'px-4 py-0',
      },
      truncate: {
        true: 'truncate',
        false: 'whitespace-normal',
      },
    },
    defaultVariants: {
      align: 'left',
      density: 'default',
      truncate: true,
    },
  },
)

type TableHeadProps = ComponentProps<'th'> &
  VariantProps<typeof tableHeadVariants>

function TableHead({
  className,
  align,
  density,
  truncate,
  children,
  title,
  ...props
}: Readonly<TableHeadProps>) {
  const resolvedTitle =
    title ??
    (typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : undefined)

  return (
    <th
      data-slot="table-head"
      data-testid="table-head"
      {...props}
      title={resolvedTitle}
      className={cn(tableHeadVariants({ align, density, truncate, className }))}
    >
      {children}
    </th>
  )
}

const tableCellVariants = cva(
  'text-foreground min-h-9 align-middle text-sm leading-5 tracking-wide',
  {
    variants: {
      align: {
        left: 'text-left',
        center: 'text-center',
        right: 'text-right',
      },
      density: {
        default: 'px-4 py-2',
        compact: 'px-4 py-0.5',
        checkbox: 'px-4 py-2.5',
        none: 'px-4 py-0',
      },
      truncate: {
        true: 'truncate',
        false: 'whitespace-normal',
      },
    },
    defaultVariants: {
      align: 'left',
      density: 'default',
      truncate: true,
    },
  },
)

type TableCellProps = ComponentProps<'td'> &
  VariantProps<typeof tableCellVariants>

function TableCell({
  className,
  align,
  density,
  truncate,
  children,
  title,
  ...props
}: Readonly<TableCellProps>) {
  const resolvedTitle =
    title ??
    (typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : undefined)

  return (
    <td
      data-slot="table-cell"
      data-testid="table-cell"
      {...props}
      title={resolvedTitle}
      className={cn(tableCellVariants({ align, density, truncate, className }))}
    >
      {children}
    </td>
  )
}

interface TableCellTextProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: ReactNode
  description?: ReactNode
}

function TableCellText({
  title,
  description,
  className,
  ...props
}: Readonly<TableCellTextProps>) {
  const resolvedTitle = typeof title === 'string' ? title : undefined

  return (
    <div
      data-slot="table-cell-text"
      data-testid="table-cell-text"
      {...props}
      title={resolvedTitle}
      className={cn('flex flex-col', className)}
    >
      <span className="text-foreground text-sm leading-5 font-medium">
        {title}
      </span>
      {description ? (
        <span className="text-muted-foreground text-xs leading-4">
          {description}
        </span>
      ) : null}
    </div>
  )
}

type TableCaptionProps = ComponentProps<'caption'>

function TableCaption({ className, ...props }: Readonly<TableCaptionProps>) {
  return (
    <caption
      data-slot="table-caption"
      data-testid="table-caption"
      {...props}
      className={cn('text-muted-foreground mt-4 text-sm', className)}
    />
  )
}

interface TableSortIndicatorProps extends Omit<
  ComponentProps<'svg'>,
  'direction'
> {
  direction: TableSortDirection
}

function TableSortIndicator({
  direction,
  className,
  ...props
}: Readonly<TableSortIndicatorProps>) {
  if (direction === 'asc') {
    return (
      <ArrowUp
        data-slot="table-sort-indicator"
        data-testid="table-sort-indicator"
        aria-hidden="true"
        {...props}
        className={cn('text-primary size-3.5 shrink-0', className)}
      />
    )
  }
  if (direction === 'desc') {
    return (
      <ArrowDown
        data-slot="table-sort-indicator"
        data-testid="table-sort-indicator"
        aria-hidden="true"
        {...props}
        className={cn('text-primary size-3.5 shrink-0', className)}
      />
    )
  }
  return (
    <ArrowUpDown
      data-slot="table-sort-indicator"
      data-testid="table-sort-indicator"
      aria-hidden="true"
      {...props}
      className={cn('text-muted-foreground size-3.5 shrink-0', className)}
    />
  )
}

const tableSortButtonAlignMap: Record<TableAlignment, string> = {
  left: 'w-full justify-start',
  center: 'w-full justify-center',
  right: 'w-full justify-end',
}

interface TableSortButtonProps extends ComponentProps<'button'> {
  direction?: TableSortDirection
  align?: TableAlignment
  truncate?: boolean
}

function TableSortButton({
  direction = false,
  align = 'left',
  truncate = true,
  className,
  children,
  ...props
}: Readonly<TableSortButtonProps>) {
  return (
    <button
      type="button"
      data-slot="table-sort-button"
      data-testid="table-sort-button"
      {...props}
      className={cn(
        "focus-visible:outline-ring-primary data-focus:outline-ring-primary inline-flex max-w-full items-center gap-1.5 overflow-hidden rounded-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        tableSortButtonAlignMap[align],
        className,
      )}
    >
      <span className={cn(truncate && 'truncate')}>{children}</span>
      <span className="inline-flex shrink-0">
        <TableSortIndicator direction={direction} />
      </span>
    </button>
  )
}

interface TableEmptyProps extends ComponentProps<'tr'> {
  colSpan: number
}

function TableEmpty({
  colSpan,
  className,
  children,
  ...props
}: Readonly<TableEmptyProps>) {
  return (
    <TableRow
      data-slot="table-empty"
      data-testid="table-empty"
      {...props}
      className="hover:bg-transparent"
    >
      <TableCell
        colSpan={colSpan}
        density="none"
        truncate={false}
        className={cn('text-muted-foreground h-32 p-0 text-center', className)}
      >
        <div
          className="sticky left-0 flex items-center justify-center py-8"
          style={{ width: '100cqw' }}
        >
          {children}
        </div>
      </TableCell>
    </TableRow>
  )
}

interface TableLinearLoadingProps extends ComponentProps<'tr'> {
  colSpan: number
}

function TableLinearLoading({
  colSpan,
  className,
  ...props
}: Readonly<TableLinearLoadingProps>) {
  return (
    <TableRow
      data-slot="table-linear-loading"
      data-testid="table-linear-loading"
      {...props}
      className={cn('h-1 border-0 p-0 hover:bg-transparent', className)}
    >
      <TableCell colSpan={colSpan} density="none" className="h-1 border-0 p-0">
        <output
          aria-live="polite"
          aria-label={props['aria-label'] ?? 'Loading'}
          className="bg-muted relative block h-1 w-full overflow-hidden"
        >
          <style>{`
            @keyframes linear-progress-slide {
              0% { left: -35%; width: 35%; }
              50% { left: 35%; width: 45%; }
              100% { left: 100%; width: 35%; }
            }
          `}</style>
          <div
            className="bg-primary absolute top-0 bottom-0 rounded-full"
            style={{
              animation: 'linear-progress-slide 1.4s infinite ease-in-out',
            }}
          />
        </output>
      </TableCell>
    </TableRow>
  )
}

interface TableCircularLoadingProps extends ComponentProps<'output'> {
  loadingMessage?: ReactNode
}

function TableCircularLoading({
  className,
  loadingMessage,
  ...props
}: Readonly<TableCircularLoadingProps>) {
  return (
    <output
      data-slot="table-circular-loading"
      data-testid="table-circular-loading"
      aria-live="polite"
      aria-label="Loading"
      {...props}
      className={cn(
        'bg-background/70 absolute inset-0 z-30 flex items-center justify-center transition-opacity',
        className,
      )}
    >
      <div
        className="sticky left-0 flex items-center justify-center p-4"
        style={{ width: '100cqw' }}
      >
        <div className="bg-background border-border text-foreground flex flex-col items-center justify-center gap-2 rounded-xl border px-5 py-4 shadow-lg backdrop-blur-md">
          <Loader2
            aria-hidden="true"
            className="text-primary size-6 shrink-0 animate-spin"
          />
          <span className="text-xs font-semibold tracking-wide">
            {loadingMessage ?? 'Loading...'}
          </span>
        </div>
      </div>
    </output>
  )
}

// --- Components ---
export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableCellText,
  TableCircularLoading,
  TableEmpty,
  TableFooter,
  TableHead,
  TableHeader,
  TableLinearLoading,
  TableRow,
  TableSortButton,
  TableSortIndicator,
}

// --- Variants ---
export { tableCellVariants, tableHeadVariants }

// --- Types ---
export type {
  TableAlignment,
  TableBodyProps,
  TableCaptionProps,
  TableCellProps,
  TableCellTextProps,
  TableCircularLoadingProps,
  TableDensity,
  TableEmptyProps,
  TableFooterProps,
  TableHeaderProps,
  TableHeadProps,
  TableLinearLoadingProps,
  TableLoadingVariant,
  TableProps,
  TableRowProps,
  TableSortButtonProps,
  TableSortDirection,
  TableSortIndicatorProps,
}

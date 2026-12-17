import type { RowData } from '@tanstack/react-table'
import { MoreVerticalIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'

import { IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { TableColumnDef } from '@/lib/data-table-types'
import { cn } from '@/lib/utils'

import { useListTableStatus } from './list-table-context'

export interface ListRowActionItem<TData> {
  id: string
  label: string
  description?: string | ((row: TData) => string | undefined)
  icon?: ReactNode
  variant?: 'default' | 'destructive'
  disabled?: boolean | ((row: TData) => boolean)
  hidden?: boolean | ((row: TData) => boolean)
  separatorBefore?: boolean
  onSelect: (row: TData) => void
}

export interface ListRowActionsProps<TData> {
  row: TData
  items: ListRowActionItem<TData>[]
  /** Accessible trigger label; defaults to `"Row actions"`. */
  triggerLabel?: string
  disabled?: boolean
  align?: 'start' | 'center' | 'end'
  menuClassName?: string
  className?: string
}

function resolveRowFlag<TData>(
  value: boolean | ((row: TData) => boolean) | undefined,
  row: TData,
): boolean {
  if (typeof value === 'function') return value(row)
  return Boolean(value)
}

function resolveRowText<TData>(
  value: string | ((row: TData) => string | undefined) | undefined,
  row: TData,
): string | undefined {
  if (typeof value === 'function') return value(row)
  return value
}

/**
 * Semantic floating row-action menu using `@tritronik-ui/dropdown-menu` (Figma 45:3196 & 45:3249).
 * Prevents trigger/menu interactions from bubbling to parent row click or keyboard handlers.
 */
export function ListRowActions<TData>({
  row,
  items,
  triggerLabel = 'Row actions',
  disabled = false,
  align = 'end',
  menuClassName,
  className,
}: Readonly<ListRowActionsProps<TData>>) {
  const { isPlaceholderData } = useListTableStatus()
  const isTriggerDisabled = disabled || isPlaceholderData

  const visibleItems = items.filter((item) => !resolveRowFlag(item.hidden, row))
  if (visibleItems.length === 0) return null

  return (
    // Stop React synthetic click/keydown bubbling across Base UI Portal into TableRow
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      data-slot="list-row-actions"
      className={cn('inline-flex items-center justify-center', className)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={isTriggerDisabled}
          render={
            <IconButton
              type="button"
              variant="tertiary"
              size="icon-small"
              aria-label={triggerLabel}
              disabled={isTriggerDisabled}
              className="data-popup-open:bg-accent data-popup-open:text-accent-foreground aria-expanded:bg-accent"
            >
              <MoreVerticalIcon aria-hidden="true" className="size-4" />
            </IconButton>
          }
        />
        <DropdownMenuContent
          align={align}
          className={cn('w-44 min-w-40', menuClassName)}
        >
          <DropdownMenuGroup className="gap-0.5 p-1">
            {visibleItems.map((item, index) => {
              const isItemDisabled =
                isTriggerDisabled || resolveRowFlag(item.disabled, row)
              const descriptionText = resolveRowText(item.description, row)
              return (
                <Fragment key={item.id}>
                  {item.separatorBefore && index > 0 && (
                    <DropdownMenuSeparator className="my-1" />
                  )}
                  <DropdownMenuItem
                    variant={item.variant ?? 'default'}
                    disabled={isItemDisabled}
                    className={cn(
                      'min-h-9 cursor-pointer px-3 py-2',
                      descriptionText && 'h-auto items-start',
                    )}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (isItemDisabled) return
                      item.onSelect(row)
                    }}
                  >
                    {item.icon}
                    {descriptionText ? (
                      <div className="flex flex-col gap-0.5 text-left">
                        <span>{item.label}</span>
                        <span className="text-muted-foreground text-xs leading-4 font-normal whitespace-normal">
                          {descriptionText}
                        </span>
                      </div>
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </DropdownMenuItem>
                </Fragment>
              )
            })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export interface CreateListActionsColumnOptions<TData extends RowData> {
  id?: string
  header?: string
  width?: number | string
  items: ListRowActionItem<TData>[]
  getTriggerLabel?: (row: TData) => string
  disabled?: (row: TData) => boolean
  menuClassName?: string
}

/**
 * Helper to create a centered `Actions` column compatible with `@tritronik-ui/composed-data-table`.
 */
export function createListActionsColumn<TData extends RowData>({
  id = 'actions',
  header = 'Actions',
  width = 80,
  items,
  getTriggerLabel,
  disabled,
  menuClassName,
}: Readonly<CreateListActionsColumnOptions<TData>>): TableColumnDef<
  TData,
  unknown
> {
  return {
    id,
    header,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: typeof width === 'number' ? width : 80,
    meta: {
      width,
      minWidth: width,
      align: 'center',
      headerAlign: 'center',
    },
    cell: ({ row }) => (
      <ListRowActions
        row={row.original}
        items={items}
        triggerLabel={getTriggerLabel?.(row.original) ?? 'Row actions'}
        disabled={disabled?.(row.original)}
        menuClassName={menuClassName}
      />
    ),
  }
}

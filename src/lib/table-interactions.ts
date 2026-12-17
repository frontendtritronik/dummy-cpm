const INTERACTIVE_TARGET_SELECTOR =
  'a[href], button, input, select, textarea, summary, audio[controls], video[controls], [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"], [role="option"], [contenteditable="true"]'

interface RowClickEvent {
  target: EventTarget | null
  currentTarget?: EventTarget | null
  defaultPrevented: boolean
}

function findClosestInteractiveTarget(
  target: EventTarget | null | undefined,
): Element | null {
  if (typeof target !== 'object' || target === null) return null

  const closest = (target as { closest?: unknown }).closest
  if (typeof closest !== 'function') return null

  return (
    (closest.call(target, INTERACTIVE_TARGET_SELECTOR) as Element | null) ??
    null
  )
}

export function isInteractiveTableTarget(
  target: EventTarget | null,
  currentTarget?: EventTarget | null,
): boolean {
  const interactiveAncestor = findClosestInteractiveTarget(target)
  return Boolean(interactiveAncestor && interactiveAncestor !== currentTarget)
}

export function handleTableRowClick<TData, TEvent extends RowClickEvent>(
  event: TEvent,
  onSlotClick: ((event: TEvent) => void) | undefined,
  onRowClick: ((row: TData, index: number) => void) | undefined,
  row: TData,
  index: number,
): void {
  if (isInteractiveTableTarget(event.target, event.currentTarget)) return

  onSlotClick?.(event)
  if (!event.defaultPrevented) onRowClick?.(row, index)
}

export function shouldActivateTableRow(
  key: string,
  defaultPrevented: boolean,
  interactive: boolean,
  target?: EventTarget | null,
  currentTarget?: EventTarget | null,
): boolean {
  if (!interactive || defaultPrevented) return false
  if (key !== 'Enter' && key !== ' ') return false
  if (target !== undefined && isInteractiveTableTarget(target, currentTarget)) {
    return false
  }
  return true
}

export function shouldToggleTableSort(
  event: {
    target: EventTarget | null
    currentTarget: { contains: (target: Node) => boolean }
    defaultPrevented: boolean
  },
  sortable: boolean,
): boolean {
  if (event.defaultPrevented || !sortable || typeof event.target !== 'object')
    return false
  if (event.target === null) return false

  const closest = (event.target as { closest?: unknown }).closest
  if (typeof closest !== 'function') return false

  const sortButton = closest.call(
    event.target,
    '[data-slot="table-sort-button"]',
  )
  return Boolean(sortButton && event.currentTarget.contains(sortButton as Node))
}

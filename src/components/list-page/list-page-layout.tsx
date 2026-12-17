import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export interface ListPageLayoutProps {
  /** Page heading or custom heading node displayed at the start of the header. */
  title: ReactNode
  /** Optional subtitle or contextual helper text under the heading. */
  description?: ReactNode
  /** Optional single-date or date-range picker slot. */
  dateControl?: ReactNode
  /** Optional search input slot. */
  search?: ReactNode
  /** Optional filter trigger slot. */
  filter?: ReactNode
  /** Optional primary/secondary action buttons slot. */
  actions?: ReactNode
  /** Optional secondary bar below the header (e.g., active filter summary or dev banner). */
  toolbarExtras?: ReactNode
  /** Main list content area (typically `ListTable`). */
  children: ReactNode
  className?: string
  headerClassName?: string
  controlsClassName?: string
}

/**
 * Composable list-page layout shell aligned with BCP header slot structure (Figma 45:3191).
 * Outer page spacing remains owned by the application route shell.
 */
export function ListPageLayout({
  title,
  description,
  dateControl,
  search,
  filter,
  actions,
  toolbarExtras,
  children,
  className,
  headerClassName,
  controlsClassName,
}: Readonly<ListPageLayoutProps>) {
  const hasHeaderControls = Boolean(dateControl || search || filter || actions)

  return (
    <section
      data-slot="list-page-layout"
      className={cn('flex w-full flex-col gap-6', className)}
    >
      <header
        data-slot="list-page-header"
        className={cn(
          'flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between',
          headerClassName,
        )}
      >
        <div className="min-w-0 flex-1 space-y-1">
          {typeof title === 'string' ? (
            <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight wrap-break-word">
              {title}
            </h1>
          ) : (
            title
          )}
          {description && (
            <div className="text-muted-foreground text-sm leading-5">
              {description}
            </div>
          )}
        </div>

        {hasHeaderControls && (
          <div
            data-slot="list-page-controls"
            className={cn(
              'flex flex-wrap items-center gap-2 lg:justify-end',
              controlsClassName,
            )}
          >
            {dateControl}
            {search}
            {filter}
            {actions}
          </div>
        )}
      </header>

      {toolbarExtras}

      <div data-slot="list-page-content" className="min-w-0">
        {children}
      </div>
    </section>
  )
}

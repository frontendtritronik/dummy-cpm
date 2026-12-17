import type { VariantProps } from 'class-variance-authority'
import { MoreHorizontalIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type PaginationProps = ComponentProps<'nav'>

function Pagination({ className, ...props }: Readonly<PaginationProps>) {
  return (
    <nav
      role="navigation"
      aria-label="pagination"
      data-testid="pagination"
      data-slot="pagination"
      {...props}
      className={cn('mx-auto flex justify-center', className)}
    />
  )
}

type PaginationContentProps = ComponentProps<'ul'>

function PaginationContent({
  className,
  ...props
}: Readonly<PaginationContentProps>) {
  return (
    <ul
      data-testid="pagination-content"
      data-slot="pagination-content"
      {...props}
      className={cn('flex items-center gap-2', className)}
    />
  )
}

type PaginationItemProps = ComponentProps<'li'>

function PaginationItem({
  className,
  ...props
}: Readonly<PaginationItemProps>) {
  return (
    <li
      data-testid="pagination-item"
      data-slot="pagination-item"
      {...props}
      className={cn(className)}
    />
  )
}

interface PaginationLinkProps extends ComponentProps<'a'> {
  isActive?: boolean
  disabled?: boolean
  size?: VariantProps<typeof buttonVariants>['size']
}

function PaginationLink({
  className,
  isActive,
  disabled,
  size = 'icon',
  tabIndex,
  children,
  ...props
}: Readonly<PaginationLinkProps>) {
  const isDisabled = disabled || Boolean(props['aria-disabled'])

  return (
    <a
      data-testid="pagination-link"
      data-slot="pagination-link"
      {...props}
      aria-current={isActive ? 'page' : undefined}
      aria-disabled={isDisabled ? true : undefined}
      tabIndex={isDisabled ? -1 : tabIndex}
      data-active={isActive ? true : undefined}
      data-disabled={isDisabled ? true : undefined}
      className={cn(
        buttonVariants({
          variant: isActive ? 'outline' : 'tertiary',
          size,
        }),
        'aria-disabled:pointer-events-none aria-disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
    >
      {children}
    </a>
  )
}

type PaginationPreviousProps = PaginationLinkProps

function PaginationPrevious({
  className,
  children = 'Previous',
  ...props
}: Readonly<PaginationPreviousProps>) {
  return (
    <PaginationLink
      aria-label="Go to previous page"
      data-testid="pagination-previous"
      data-slot="pagination-previous"
      size="default"
      {...props}
      className={className}
    >
      {children}
    </PaginationLink>
  )
}

type PaginationNextProps = PaginationLinkProps

function PaginationNext({
  className,
  children = 'Next',
  ...props
}: Readonly<PaginationNextProps>) {
  return (
    <PaginationLink
      aria-label="Go to next page"
      data-testid="pagination-next"
      data-slot="pagination-next"
      size="default"
      {...props}
      className={className}
    >
      {children}
    </PaginationLink>
  )
}

type PaginationEllipsisProps = ComponentProps<'span'>

function PaginationEllipsis({
  className,
  children,
  ...props
}: Readonly<PaginationEllipsisProps>) {
  return (
    <span
      aria-hidden
      data-testid="pagination-ellipsis"
      data-slot="pagination-ellipsis"
      {...props}
      className={cn(
        'text-foreground flex size-10 items-center justify-center',
        className,
      )}
    >
      {children ?? (
        <>
          <MoreHorizontalIcon className="size-4" />
          <span className="sr-only">More pages</span>
        </>
      )}
    </span>
  )
}

// --- Components ---
export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}

// --- Types ---
export type {
  PaginationContentProps,
  PaginationEllipsisProps,
  PaginationItemProps,
  PaginationLinkProps,
  PaginationNextProps,
  PaginationPreviousProps,
  PaginationProps,
}

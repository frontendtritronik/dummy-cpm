import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { ChevronRight, MoreHorizontal } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type BreadcrumbProps = ComponentProps<'nav'>

function Breadcrumb({ className, ...props }: BreadcrumbProps) {
  return (
    <nav
      aria-label="breadcrumb"
      data-testid="breadcrumb"
      data-slot="breadcrumb"
      {...props}
      className={cn(className)}
    />
  )
}

type BreadcrumbListProps = ComponentProps<'ol'>

function BreadcrumbList({ className, ...props }: BreadcrumbListProps) {
  return (
    <ol
      data-slot="breadcrumb-list"
      data-testid="breadcrumb-list"
      {...props}

      className={cn(
        'text-muted-foreground flex flex-wrap items-center gap-1 text-sm leading-5 tracking-wide',
        className,
      )}
    />
  )
}

const breadcrumbItemVariants = cva(
  [
    // Layout
    'inline-flex items-center',
    // Typography
    'text-sm leading-5 tracking-wide',
    // Icons
    "[&_svg:not([data-slot='breadcrumb-ellipsis']_svg)]:text-mid-alt [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
  ],
  {
    variants: {
      content: {
        label: 'gap-1',
        icon: 'gap-1.5',
        'label-icon': 'gap-1',
      },
    },
    defaultVariants: {
      content: 'label',
    },
  },
)

type BreadcrumbItemProps = Omit<ComponentProps<'li'>, 'content'> &
  VariantProps<typeof breadcrumbItemVariants>

function BreadcrumbItem({ className, content, ...props }: BreadcrumbItemProps) {
  return (
    <li
      data-slot="breadcrumb-item"
      data-testid="breadcrumb-item"
      data-content={content}
      {...props}

      className={cn(breadcrumbItemVariants({ content, className }))}
    />
  )
}

type BreadcrumbLinkProps = useRender.ComponentProps<'a'>

function BreadcrumbLink({ className, render, ...props }: BreadcrumbLinkProps) {
  const defaultProps = {
    'data-slot': 'breadcrumb-link',
    'data-testid': 'breadcrumb-link',
    className: cn(
      "text-muted-foreground hover:text-breadcrumb data-hover:text-breadcrumb data-[state=hover]:text-breadcrumb active:text-breadcrumb data-active:text-breadcrumb data-[state=active]:text-breadcrumb [&_svg:not([data-slot='breadcrumb-ellipsis']_svg)]:text-mid-alt focus-visible:outline-ring-primary data-focus:outline-ring-primary inline-flex items-center gap-1 rounded-xs transition-colors outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-hover:underline data-[state=hover]:underline [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
      className,
    ),
  }

  return useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>(defaultProps, props),
    render,
    state: {
      slot: 'breadcrumb-link',
    },
  })
}

type BreadcrumbPageProps = ComponentProps<'span'>

function BreadcrumbPage({ className, ...props }: BreadcrumbPageProps) {
  return (
    <span
      data-slot="breadcrumb-page"
      data-testid="breadcrumb-page"
      aria-current="page"
      {...props}

      className={cn(
        "text-breadcrumb [&_svg]:text-mid-alt inline-flex items-center gap-1 font-medium [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
        className,
      )}
    />
  )
}

type BreadcrumbSeparatorProps = ComponentProps<'li'>

function BreadcrumbSeparator({
  children,
  className,
  ...props
}: BreadcrumbSeparatorProps) {
  return (
    <li
      data-slot="breadcrumb-separator"
      data-testid="breadcrumb-separator"
      aria-hidden="true"
      {...props}

      className={cn(
        "text-mid-alt flex size-3.5 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
        className,
      )}
    >
      {children ?? <ChevronRight className="size-3.5" aria-hidden="true" />}
    </li>
  )
}

interface BreadcrumbEllipsisProps extends ComponentProps<'span'> {
  srText?: string
}

function BreadcrumbEllipsis({
  children,
  className,
  srText = 'More',
  ...props
}: Readonly<BreadcrumbEllipsisProps>) {
  return (
    <span
      data-slot="breadcrumb-ellipsis"
      data-testid="breadcrumb-ellipsis"
      {...props}

      className={cn(
        "text-muted-foreground hover:text-foreground data-hover:text-foreground data-[state=hover]:text-foreground flex size-4 items-center justify-center transition-colors [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      {children ?? (
        <>
          <MoreHorizontal className="size-4" aria-hidden="true" />
          <span className="sr-only">{srText}</span>
        </>
      )}
    </span>
  )
}

// --- Components ---
export {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
}

// --- Variants ---
export { breadcrumbItemVariants }

// --- Types ---
export type {
  BreadcrumbEllipsisProps,
  BreadcrumbItemProps,
  BreadcrumbLinkProps,
  BreadcrumbListProps,
  BreadcrumbPageProps,
  BreadcrumbProps,
  BreadcrumbSeparatorProps,
}

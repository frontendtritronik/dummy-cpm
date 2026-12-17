import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const emptyVariants = cva(
  [
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-2',
    'rounded-xl p-8',
    'text-center text-balance',
  ],
  {
    variants: {
      variant: {
        default: '',
        outline: 'border border-border',
        background: 'bg-accent',
        'outline-dashed': 'border border-dashed border-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

type EmptyProps = ComponentProps<'div'> & VariantProps<typeof emptyVariants>

function Empty({ className, variant, ...props }: Readonly<EmptyProps>) {
  return (
    <div
      data-slot="empty"
      data-testid="empty"
      {...props}
      className={cn(emptyVariants({ variant }), className)}
    />
  )
}

type EmptyHeaderProps = ComponentProps<'div'>

function EmptyHeader({ className, ...props }: Readonly<EmptyHeaderProps>) {
  return (
    <div
      data-slot="empty-header"
      data-testid="empty-header"
      {...props}
      className={cn(
        'flex max-w-sm flex-col items-center gap-1 text-center',
        className,
      )}
    />
  )
}

const emptyMediaVariants = cva(
  [
    'mb-3 flex shrink-0 items-center justify-center',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-6",
  ],
  {
    variants: {
      variant: {
        default: '',
        icon: 'size-10 rounded-lg bg-secondary text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

type EmptyMediaProps = ComponentProps<'div'> &
  VariantProps<typeof emptyMediaVariants>

function EmptyMedia({
  className,
  variant = 'default',
  ...props
}: Readonly<EmptyMediaProps>) {
  return (
    <div
      data-slot="empty-icon"
      data-testid="empty-icon"
      data-variant={variant}
      {...props}
      className={cn(emptyMediaVariants({ variant }), className)}
    />
  )
}

type EmptyTitleProps = ComponentProps<'div'>

function EmptyTitle({ className, ...props }: Readonly<EmptyTitleProps>) {
  return (
    <div
      data-slot="empty-title"
      data-testid="empty-title"
      {...props}
      className={cn('text-primary text-base leading-6 font-medium', className)}
    />
  )
}

type EmptyDescriptionProps = ComponentProps<'p'>

function EmptyDescription({
  className,
  ...props
}: Readonly<EmptyDescriptionProps>) {
  return (
    <p
      data-slot="empty-description"
      data-testid="empty-description"
      {...props}
      className={cn(
        'text-muted-foreground [&>a:hover]:text-primary text-sm leading-5 [&>a]:underline [&>a]:underline-offset-4',
        className,
      )}
    />
  )
}

type EmptyContentProps = ComponentProps<'div'>

function EmptyContent({ className, ...props }: Readonly<EmptyContentProps>) {
  return (
    <div
      data-slot="empty-content"
      data-testid="empty-content"
      {...props}
      className={cn(
        'flex max-w-sm min-w-0 flex-col items-center gap-2 text-sm text-balance',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
}

// --- Variants ---
export { emptyMediaVariants, emptyVariants }

// --- Types ---
export type {
  EmptyContentProps,
  EmptyDescriptionProps,
  EmptyHeaderProps,
  EmptyMediaProps,
  EmptyProps,
  EmptyTitleProps,
}

'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  [
    // Base layout & dimensions
    'group/badge inline-flex h-5 shrink-0 items-center justify-center gap-1 px-2 py-0.5',
    // Typography & interaction
    'truncate text-xs leading-4 font-medium whitespace-nowrap transition-colors outline-none select-none',
    // Focus ring & accessibility (dual-binding)
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring',
    'data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring',
    // Disabled state
    'data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:outline-none data-disabled:focus-visible:outline-none data-disabled:data-focus:outline-none',
    'aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:outline-none aria-disabled:focus-visible:outline-none aria-disabled:data-focus:outline-none',
    // SVG icon sizing constraints
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
  ],
  {
    variants: {
      variant: {
        primary: [
          // Surface & foreground tokens
          'bg-primary text-primary-foreground',
          // Focus ring
          'focus-visible:outline-ring-primary',
          'data-focus:outline-ring-primary',
        ],
        secondary: 'bg-secondary text-secondary-foreground',
        outline: [
          'border-border bg-outline text-foreground border',
          'aria-disabled:border-transparent data-disabled:border-transparent',
        ],
        ghost: 'bg-ghost text-foreground',
        error: [
          // Surface & foreground tokens
          'bg-badge-negative text-primary-foreground',
          // Focus ring
          'focus-visible:outline-ring-error',
          'data-focus:outline-ring-error',
        ],
        warning: [
          // Surface & foreground tokens
          'bg-badge-warning text-primary-foreground',
          // Focus ring
          'focus-visible:outline-ring-waning',
          'data-focus:outline-ring-waning',
        ],
        info: [
          // Surface & foreground tokens
          'bg-badge-info text-primary-foreground',
          // Focus ring
          'focus-visible:outline-ring-info',
          'data-focus:outline-ring-info',
        ],
        success: [
          // Surface & foreground tokens
          'bg-badge-positive text-primary-foreground',
          // Focus ring
          'focus-visible:outline-ring-success',
          'data-focus:outline-ring-success',
        ],
      },
      roundness: {
        default: 'rounded-lg',
        round: 'rounded-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      roundness: 'default',
    },
  },
)

interface BadgeProps
  extends useRender.ComponentProps<'span'>, VariantProps<typeof badgeVariants> {
  disabled?: boolean
  startIcon?: ReactNode
  endIcon?: ReactNode
}

function Badge({
  className,
  variant = 'primary',
  roundness = 'default',
  startIcon,
  endIcon,
  disabled,
  children,
  render,
  ...props
}: BadgeProps) {
  const defaultProps = {
    'data-testid': 'badge',
    tabIndex: disabled ? -1 : 0,
    'aria-disabled': disabled ? true : undefined,
    className: cn(badgeVariants({ variant, roundness, className })),
    title: typeof children === 'string' ? children : undefined,
    children: (
      <>
        {startIcon}
        {children}
        {endIcon}
      </>
    ),
  }

  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(defaultProps, props),
    render,
    state: {
      slot: 'badge',
      variant,
      roundness,
      disabled: Boolean(disabled),
    },
  })
}

// --- Components ---
export { Badge }

// --- Variants ---
export { badgeVariants }

// --- Types ---
export type { BadgeProps }

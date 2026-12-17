import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const skeletonVariants = cva(
  // Base tokens & animation
  ['bg-accent-0', 'animate-pulse'],
  {
    variants: {
      variant: {
        avatar: 'rounded-full',
        line: 'rounded-lg',
        object: 'rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'line',
    },
  },
)

type SkeletonProps = ComponentProps<'div'> &
  VariantProps<typeof skeletonVariants>

function Skeleton({ className, variant, ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      data-testid="skeleton"
      {...props}

      className={cn(skeletonVariants({ variant, className }))}
    />
  )
}

// --- Components ---
export { Skeleton }

// --- Variants ---
export { skeletonVariants }

// --- Types ---
export type { SkeletonProps }

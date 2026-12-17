import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2Icon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const spinnerVariants = cva(
  // Base layout & animation
  'text-foreground animate-spin',
  {
    variants: {
      type: {
        default: '',
        mirrored: '-scale-x-100',
      },
    },
    defaultVariants: {
      type: 'default',
    },
  },
)

type SpinnerProps = Omit<ComponentProps<typeof Loader2Icon>, 'type'> &
  VariantProps<typeof spinnerVariants>

function Spinner({
  className,
  size = 16,
  type = 'default',
  ...props
}: SpinnerProps) {
  return (
    <Loader2Icon
      aria-label="Loading"
      data-slot="spinner"
      data-testid="spinner"
      data-type={type ?? 'default'}
      size={size}
      {...props}

      className={cn(spinnerVariants({ type, className }))}
    />
  )
}

// --- Components ---
export { Spinner }

// --- Variants ---
export { spinnerVariants }

// --- Types ---
export type { SpinnerProps }

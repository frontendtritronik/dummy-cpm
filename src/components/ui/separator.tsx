import { Separator as SeparatorPrimitive } from '@base-ui/react/separator'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const separatorVariants = cva(
  // Base tokens & geometry
  'bg-border shrink-0',
  {
    variants: {
      orientation: {
        horizontal: 'h-px w-full',
        vertical: 'w-px self-stretch',
      },
      spacing: {
        none: '',
        regular: '',
        spacious: '',
      },
    },
    compoundVariants: [
      { orientation: 'horizontal', spacing: 'regular', className: 'my-1' },
      { orientation: 'horizontal', spacing: 'spacious', className: 'my-2' },
      { orientation: 'vertical', spacing: 'regular', className: 'mx-1' },
      { orientation: 'vertical', spacing: 'spacious', className: 'mx-2' },
    ],
    defaultVariants: {
      orientation: 'horizontal',
      spacing: 'none',
    },
  },
)

type SeparatorProps = ComponentProps<typeof SeparatorPrimitive> &
  VariantProps<typeof separatorVariants>

function Separator({
  className,
  orientation = 'horizontal',
  spacing = 'none',
  ...props
}: SeparatorProps) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      data-testid="separator"
      {...props}
      orientation={orientation}
      className={
        typeof className === 'function'
          ? (state) =>
              cn(separatorVariants({ orientation, spacing }), className(state))
          : cn(separatorVariants({ orientation, spacing }), className)
      }
    />
  )
}

// --- Components ---
export { Separator }

// --- Variants ---
export { separatorVariants }

// --- Types ---
export type { SeparatorProps }

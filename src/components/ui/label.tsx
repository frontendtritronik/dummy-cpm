import { cva, type VariantProps } from 'class-variance-authority'
import { Info } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const labelVariants = cva(
  [
    // Tokens & typography
    'text-foreground font-sans',
    // Layout & interaction
    'items-center select-none',
    // SVG icon sizing constraints
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    // Disabled states
    'data-disabled:pointer-events-none data-disabled:opacity-50',
    'group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50',
    'peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
    'aria-disabled:pointer-events-none aria-disabled:opacity-50',
  ],
  {
    variants: {
      layout: {
        block: 'flex w-full',
        inline: 'inline-flex w-fit',
      },
      size: {
        default: 'text-sm leading-5 font-medium tracking-[0.0018em]',
        small: 'text-xs leading-4 font-normal tracking-[0.0042em]',
      },
    },
    defaultVariants: {
      layout: 'block',
      size: 'default',
    },
  },
)

interface LabelInfoProps {
  info?: ReactNode
  size?: VariantProps<typeof labelVariants>['size']
}

function LabelInfo({ info, size }: Readonly<LabelInfoProps>) {
  if (info == null || info === false || info === '') return null

  if (info === true) {
    return (
      <span
        aria-hidden="true"
        className="text-muted-foreground inline-flex items-center px-0.5"
      >
        <Info className={size === 'small' ? 'size-2' : 'size-3'} />
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="Information"
            className="text-muted-foreground focus-visible:outline-ring data-focus:outline-ring inline-flex cursor-help items-center px-0.5 transition-colors outline-none focus-visible:rounded-xs focus-visible:outline-1 focus-visible:outline-solid data-focus:rounded-xs data-focus:outline-1 data-focus:outline-solid"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <Info className={size === 'small' ? 'size-2' : 'size-3'} />
          </button>
        }
      />
      <TooltipContent>{info}</TooltipContent>
    </Tooltip>
  )
}

interface LabelProps
  extends ComponentProps<'label'>, VariantProps<typeof labelVariants> {
  required?: boolean
  info?: ReactNode
}

function Label({
  className,
  layout,
  size,
  required,
  info,
  children,
  ...props
}: Readonly<LabelProps>) {
  return (
    <label
      data-slot="label"
      data-testid="label"
      {...props}
      className={cn(labelVariants({ layout, size, className }))}
    >
      {children}
      {required && (
        <span aria-hidden="true" className="text-destructive-text">
          *
        </span>
      )}
      <LabelInfo info={info} size={size} />
    </label>
  )
}

// --- Components ---
export { Label }

// --- Variants ---
export { labelVariants }

// --- Types ---
export type { LabelInfoProps, LabelProps }

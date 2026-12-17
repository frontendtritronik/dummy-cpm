'use client'

import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip'
import { cva, type VariantProps } from 'class-variance-authority'

import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

const tooltipContentVariants = cva(
  [
    // Base layout & typography
    'z-50 inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-2 rounded-lg px-2 py-1.5 text-xs leading-4 font-normal shadow-md transition-all',
    // Child element styling
    '**:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm',
    // Child SVG icon sizing
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
    // Entry animations (open)
    'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
    // Exit animations (closed)
    'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
    // Positioning animations
    'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
    'data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2',
    'data-[side=inline-end]:slide-in-from-left-2 rtl:data-[side=inline-end]:slide-in-from-right-2',
    'data-[side=inline-start]:slide-in-from-right-2 rtl:data-[side=inline-start]:slide-in-from-left-2',
  ],
  {
    variants: {
      variant: {
        default: 'bg-popover text-popover-foreground fill-popover',
        inverted: 'bg-card text-card-foreground border-border fill-card border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

type TooltipProviderProps = TooltipPrimitive.Provider.Props

function TooltipProvider(props: Readonly<TooltipProviderProps>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      data-testid="tooltip-provider"
      {...props}
    />
  )
}

type TooltipProps = TooltipPrimitive.Root.Props

function Tooltip(props: Readonly<TooltipProps>) {
  return (
    <TooltipPrimitive.Root
      data-slot="tooltip"
      data-testid="tooltip"
      {...props}
    />
  )
}

type TooltipTriggerProps = TooltipPrimitive.Trigger.Props

function TooltipTrigger(props: Readonly<TooltipTriggerProps>) {
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      data-testid="tooltip-trigger"
      {...props}
    />
  )
}

type TooltipContentSlotProps = {
  portal?: Omit<TooltipPrimitive.Portal.Props, 'children'>
  positioner?: Omit<TooltipPrimitive.Positioner.Props, 'children'>
  arrow?: TooltipPrimitive.Arrow.Props
}

interface TooltipContentProps
  extends
    TooltipPrimitive.Popup.Props,
    Pick<
      TooltipPrimitive.Positioner.Props,
      'align' | 'alignOffset' | 'side' | 'sideOffset'
    >,
    VariantProps<typeof tooltipContentVariants> {
  slotProps?: TooltipContentSlotProps
}

function TooltipContent({
  className,
  side,
  sideOffset,
  align,
  alignOffset,
  variant,
  children,
  slotProps,
  ...props
}: Readonly<TooltipContentProps>) {
  return (
    <TooltipPrimitive.Portal
      data-slot="tooltip-portal"
      data-testid="tooltip-portal"
      {...slotProps?.portal}
    >
      <TooltipPrimitive.Positioner
        {...mergeProps<TooltipPrimitive.Positioner.Props>(
          {
            'data-slot': 'tooltip-positioner',
            'data-testid': 'tooltip-positioner',
            side: side ?? 'top',
            sideOffset: sideOffset ?? 4,
            align: align ?? 'center',
            alignOffset: alignOffset ?? 0,
            className: 'isolate z-50',
          },
          slotProps?.positioner,
        )}
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          data-testid="tooltip-content"
          {...props}
          className={cn(tooltipContentVariants({ variant }), className)}
        >
          {children}
          <TooltipPrimitive.Arrow
            {...mergeProps<TooltipPrimitive.Arrow.Props>(
              {
                'data-slot': 'tooltip-arrow',
                'data-testid': 'tooltip-arrow',
                className: cn(
                  // Base layout
                  'z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs bg-inherit fill-inherit',
                  // Positioning top / bottom
                  'data-[side=bottom]:top-1 data-[side=top]:-bottom-2.5',
                  // Positioning inline-end / inline-start
                  'data-[side=inline-end]:top-1/2! data-[side=inline-end]:-left-1 data-[side=inline-end]:-translate-y-1/2',
                  'data-[side=inline-start]:top-1/2! data-[side=inline-start]:-right-1 data-[side=inline-start]:-translate-y-1/2',
                  // Positioning left / right
                  'data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2',
                  'data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2',
                ),
              },
              slotProps?.arrow,
            )}
          />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

// --- Components ---
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }

// --- Variants ---
export { tooltipContentVariants }

// --- Types ---
export type {
  TooltipContentProps,
  TooltipContentSlotProps,
  TooltipProps,
  TooltipProviderProps,
  TooltipTriggerProps,
}

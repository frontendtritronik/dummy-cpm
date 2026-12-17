import { Dialog as SheetPrimitive } from '@base-ui/react/dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type SheetProps = SheetPrimitive.Root.Props

function Sheet({ ...props }: Readonly<SheetProps>) {
  return (
    <SheetPrimitive.Root data-slot="sheet" data-testid="sheet" {...props} />
  )
}

type SheetTriggerProps = SheetPrimitive.Trigger.Props

function SheetTrigger({ ...props }: Readonly<SheetTriggerProps>) {
  return (
    <SheetPrimitive.Trigger
      data-slot="sheet-trigger"
      data-testid="sheet-trigger"
      {...props}
    />
  )
}

type SheetCloseProps = SheetPrimitive.Close.Props

function SheetClose({
  children,
  render,
  className,
  ...props
}: Readonly<SheetCloseProps>) {
  const isDefaultIcon = children == null && render == null

  return (
    <SheetPrimitive.Close
      aria-label="Close"
      render={render}
      data-slot="sheet-close"
      data-testid="sheet-close"
      {...props}
      className={cn(
        isDefaultIcon &&
          "text-mid-alt hover:text-foreground focus-visible:outline-ring-primary data-focus:outline-ring-primary relative inline-flex size-4 cursor-pointer items-center justify-center rounded-xs bg-transparent p-0 transition-colors outline-none hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      {children ?? (isDefaultIcon ? <X className="size-4" /> : undefined)}
    </SheetPrimitive.Close>
  )
}

type SheetPortalProps = SheetPrimitive.Portal.Props

function SheetPortal({ ...props }: Readonly<SheetPortalProps>) {
  return (
    <SheetPrimitive.Portal
      data-slot="sheet-portal"
      data-testid="sheet-portal"
      {...props}
    />
  )
}

type SheetOverlayProps = SheetPrimitive.Backdrop.Props

function SheetOverlay({ className, ...props }: Readonly<SheetOverlayProps>) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      data-testid="sheet-overlay"
      {...props}
      className={cn(
        'bg-backdrop fixed inset-0 z-50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0',
        className,
      )}
    />
  )
}

const sheetContentVariants = cva(
  [
    // Layout & Sizing
    'fixed z-50 flex flex-col',
    // Surfaces & Typography
    'bg-card text-foreground text-sm shadow-lg',
    // Focus & Accessibility
    'outline-none',
    // SVG icon sizing fallback constraint
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    // Transitions & Animations
    'transition duration-200 ease-in-out',
    'data-ending-style:opacity-0 data-starting-style:opacity-0',
  ],
  {
    variants: {
      side: {
        top: 'border-border inset-x-0 top-0 border-b data-ending-style:-translate-y-10 data-starting-style:-translate-y-10',
        bottom:
          'border-border inset-x-0 bottom-0 border-t data-ending-style:translate-y-10 data-starting-style:translate-y-10',
        left: 'border-border inset-y-0 left-0 h-full w-full max-w-full border-r data-ending-style:-translate-x-10 data-starting-style:-translate-x-10 sm:max-w-md',
        right:
          'border-border inset-y-0 right-0 h-full w-full max-w-full border-l data-ending-style:translate-x-10 data-starting-style:translate-x-10 sm:max-w-md',
      },
    },
    defaultVariants: {
      side: 'right',
    },
  },
)

type SheetContentSlotProps = {
  portal?: Omit<SheetPortalProps, 'children'>
  overlay?: Omit<SheetOverlayProps, 'children'>
}

interface SheetContentProps
  extends
    SheetPrimitive.Popup.Props,
    VariantProps<typeof sheetContentVariants> {
  showCloseButton?: boolean
  showOverlay?: boolean
  slotProps?: SheetContentSlotProps
}

function SheetContent({
  className,
  children,
  side = 'right',
  showCloseButton = true,
  showOverlay = true,
  slotProps,
  ...props
}: Readonly<SheetContentProps>) {
  return (
    <SheetPortal {...slotProps?.portal}>
      {showOverlay && <SheetOverlay {...slotProps?.overlay} />}
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-testid="sheet-content"
        data-side={side}
        data-close-button={showCloseButton ? 'true' : undefined}
        {...props}
        className={cn(sheetContentVariants({ side, className }))}
      >
        {children}
        {showCloseButton && (
          <SheetClose
            data-testid="sheet-close-button"
            className="absolute top-4 right-4 z-10"
          />
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

const sheetHeaderVariants = cva('relative flex min-w-0 flex-col gap-1 p-4', {
  variants: {
    border: {
      true: 'border-border border-b',
      false: '',
    },
  },
  defaultVariants: {
    border: false,
  },
})

type SheetHeaderProps = ComponentProps<'div'> &
  VariantProps<typeof sheetHeaderVariants>

function SheetHeader({
  className,
  border = false,
  ...props
}: Readonly<SheetHeaderProps>) {
  return (
    <div
      data-slot="sheet-header"
      data-testid="sheet-header"
      {...props}
      className={cn(
        sheetHeaderVariants({ border }),
        'in-data-[close-button=true]:pr-10',
        className,
      )}
    />
  )
}

type SheetHeaderAncillaryProps = ComponentProps<'div'>

function SheetHeaderAncillary({
  className,
  ...props
}: Readonly<SheetHeaderAncillaryProps>) {
  return (
    <div
      data-slot="sheet-header-ancillary"
      data-testid="sheet-header-ancillary"
      {...props}
      className={cn(
        'flex shrink-0 flex-nowrap items-start gap-2 empty:hidden',
        className,
      )}
    />
  )
}

type SheetBodyProps = ComponentProps<'div'>

function SheetBody({ className, ...props }: Readonly<SheetBodyProps>) {
  return (
    <div
      data-slot="sheet-body"
      data-testid="sheet-body"
      {...props}
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-sm leading-5',
        className,
      )}
    />
  )
}

const sheetFooterVariants = cva(
  'mt-auto flex flex-wrap items-center gap-4 p-4 **:data-[slot=sheet-footer-ancillary]:flex-1',
  {
    variants: {
      layout: {
        responsive:
          'flex-col-reverse flex-nowrap **:data-[slot=sheet-footer-ancillary]:order-last **:data-[slot=sheet-footer-ancillary]:mr-auto **:data-[slot=sheet-footer-ancillary]:w-full sm:flex-row sm:flex-wrap sm:justify-end sm:**:data-[slot=sheet-footer-ancillary]:order-0 sm:**:data-[slot=sheet-footer-ancillary]:w-auto [&>button]:w-full sm:[&>button]:w-auto',
        right: 'justify-end **:data-[slot=sheet-footer-ancillary]:mr-auto',
        left: 'justify-start **:data-[slot=sheet-footer-ancillary]:mr-0 **:data-[slot=sheet-footer-ancillary]:ml-auto **:data-[slot=sheet-footer-ancillary]:flex-none',
        'full-horizontal':
          '*:flex-1 **:data-[slot=sheet-footer-ancillary]:basis-full',
        'full-vertical': 'flex-col *:w-full',
      },
      border: {
        true: 'border-border border-t',
        false: '',
      },
    },
    defaultVariants: {
      layout: 'responsive',
      border: false,
    },
  },
)

interface SheetFooterProps
  extends ComponentProps<'div'>, VariantProps<typeof sheetFooterVariants> {
  ancillary?: ReactNode
}

function SheetFooter({
  className,
  layout = 'responsive',
  border = false,
  ancillary,
  children,
  ...props
}: Readonly<SheetFooterProps>) {
  const isLeftLayout = layout === 'left'

  return (
    <div
      data-slot="sheet-footer"
      data-testid="sheet-footer"
      {...props}
      className={cn(sheetFooterVariants({ layout, border }), className)}
    >
      {!isLeftLayout && ancillary}
      {children}
      {isLeftLayout && ancillary}
    </div>
  )
}

type SheetFooterAncillaryProps = ComponentProps<'div'>

function SheetFooterAncillary({
  className,
  ...props
}: Readonly<SheetFooterAncillaryProps>) {
  return (
    <div
      data-slot="sheet-footer-ancillary"
      data-testid="sheet-footer-ancillary"
      {...props}
      className={cn(
        'text-muted-foreground mr-auto flex flex-1 items-center gap-2 text-sm',
        className,
      )}
    />
  )
}

type SheetTitleProps = SheetPrimitive.Title.Props

function SheetTitle({ className, ...props }: Readonly<SheetTitleProps>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      data-testid="sheet-title"
      {...props}
      className={cn(
        'text-foreground text-base leading-6 font-semibold wrap-break-word',
        className,
      )}
    />
  )
}

type SheetDescriptionProps = SheetPrimitive.Description.Props

function SheetDescription({
  className,
  ...props
}: Readonly<SheetDescriptionProps>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      data-testid="sheet-description"
      {...props}
      className={cn(
        'text-muted-foreground text-sm leading-5 wrap-break-word',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetFooterAncillary,
  SheetHeader,
  SheetHeaderAncillary,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
}

// --- Variants ---
export { sheetContentVariants, sheetFooterVariants, sheetHeaderVariants }

// --- Types ---
export type {
  SheetBodyProps,
  SheetCloseProps,
  SheetContentProps,
  SheetContentSlotProps,
  SheetDescriptionProps,
  SheetFooterAncillaryProps,
  SheetFooterProps,
  SheetHeaderAncillaryProps,
  SheetHeaderProps,
  SheetOverlayProps,
  SheetPortalProps,
  SheetProps,
  SheetTitleProps,
  SheetTriggerProps,
}

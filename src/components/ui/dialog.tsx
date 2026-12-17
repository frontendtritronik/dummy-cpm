import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import {
  CheckIcon,
  CircleAlertIcon,
  InfoIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type DialogProps = DialogPrimitive.Root.Props

function Dialog(props: Readonly<DialogProps>) {
  return (
    <DialogPrimitive.Root data-slot="dialog" data-testid="dialog" {...props} />
  )
}

type DialogTriggerProps = DialogPrimitive.Trigger.Props

function DialogTrigger(props: Readonly<DialogTriggerProps>) {
  return (
    <DialogPrimitive.Trigger
      data-slot="dialog-trigger"
      data-testid="dialog-trigger"
      {...props}
    />
  )
}

type DialogPortalProps = DialogPrimitive.Portal.Props

function DialogPortal(props: Readonly<DialogPortalProps>) {
  return (
    <DialogPrimitive.Portal
      data-slot="dialog-portal"
      data-testid="dialog-portal"
      {...props}
    />
  )
}

type DialogOverlayProps = DialogPrimitive.Backdrop.Props

function DialogOverlay({ className, ...props }: Readonly<DialogOverlayProps>) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      data-testid="dialog-overlay"
      {...props}
      className={cn(
        'bg-backdrop data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 isolate z-50 duration-100 supports-backdrop-filter:backdrop-blur-xs',
        className,
      )}
    />
  )
}

type DialogCloseProps = DialogPrimitive.Close.Props

function DialogClose({
  children,
  render,
  className,
  ...props
}: Readonly<DialogCloseProps>) {
  const isDefaultIcon = children == null && render == null

  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      data-testid="dialog-close"
      aria-label="Close"
      render={render}
      {...props}
      className={cn(
        isDefaultIcon &&
          "text-mid-alt hover:text-foreground focus-visible:outline-ring-primary data-focus:outline-ring-primary inline-flex size-4 cursor-pointer items-center justify-center rounded-xs bg-transparent p-0 transition-colors outline-none hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      {children ?? (isDefaultIcon ? <XIcon className="size-4" /> : undefined)}
    </DialogPrimitive.Close>
  )
}

const statusIconMap = {
  info: InfoIcon,
  warning: TriangleAlertIcon,
  error: CircleAlertIcon,
  success: CheckIcon,
} as const

const dialogStatusIconVariants = cva(
  "text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-md [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      status: {
        info: 'bg-info-foreground',
        warning: 'bg-warning-foreground',
        error: 'bg-error-foreground',
        success: 'bg-success-foreground',
      },
    },
    defaultVariants: {
      status: 'info',
    },
  },
)

type DialogStatusIconProps = ComponentProps<'div'> &
  VariantProps<typeof dialogStatusIconVariants>

function DialogStatusIcon({
  className,
  status,
  children,
  ...props
}: Readonly<DialogStatusIconProps>) {
  const resolvedStatus = status ?? 'info'
  const IconComponent = statusIconMap[resolvedStatus]

  return (
    <div
      data-slot="dialog-status-icon"
      data-testid="dialog-status-icon"
      {...props}
      className={cn(
        dialogStatusIconVariants({ status: resolvedStatus }),
        className,
      )}
    >
      {children ?? (
        <IconComponent className="text-primary-foreground size-3.5" />
      )}
    </div>
  )
}

const dialogContentVariants = cva(
  [
    'relative flex flex-col overflow-hidden',
    'border-border bg-card text-card-foreground rounded-xl border shadow-lg',
    'outline-none',
  ],
  {
    variants: {
      size: {
        small: 'w-[calc(100%-2rem)] max-w-sm',
        default: 'w-[calc(100%-2rem)] max-w-lg',
        large: 'w-[calc(100%-2rem)] max-w-2xl',
        full: 'w-[calc(100%-2rem)]',
        responsive:
          'w-[calc(100%-2rem)] max-w-sm sm:max-w-md md:max-w-lg lg:max-w-2xl',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
)

type DialogContentSlotProps = {
  portal?: Omit<DialogPortalProps, 'children'>
  overlay?: Omit<DialogOverlayProps, 'children'>
}

interface DialogContentProps
  extends
    DialogPrimitive.Popup.Props,
    VariantProps<typeof dialogContentVariants> {
  showOverlay?: boolean
  slotProps?: DialogContentSlotProps
}

function DialogContent({
  className,
  children,
  size = 'default',
  showOverlay = true,
  slotProps,
  ...props
}: Readonly<DialogContentProps>) {
  return (
    <DialogPortal {...slotProps?.portal}>
      {showOverlay && <DialogOverlay {...slotProps?.overlay} />}
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        data-testid="dialog-content"
        {...props}
        className={cn(
          dialogContentVariants({ size }),
          'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 duration-100',
          className,
        )}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

const dialogHeaderVariants = cva(
  'relative flex min-w-0 items-start justify-between gap-3 p-4',
  {
    variants: {
      border: {
        true: 'border-border border-b',
        false: '',
      },
      align: {
        left: '',
        center:
          '**:data-[slot=dialog-title]:w-full **:data-[slot=dialog-description]:w-full',
      },
      showCloseButton: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        align: 'center',
        showCloseButton: true,
        className: '**:data-[slot=dialog-title]:px-12',
      },
    ],
    defaultVariants: {
      border: false,
      align: 'left',
      showCloseButton: true,
    },
  },
)

type DialogHeaderProps = ComponentProps<'div'> &
  VariantProps<typeof dialogHeaderVariants>

function DialogHeader({
  className,
  border = false,
  align = 'left',
  showCloseButton = true,
  children,
  ...props
}: Readonly<DialogHeaderProps>) {
  const isCenter = align === 'center'

  return (
    <div
      data-slot="dialog-header"
      data-testid="dialog-header"
      {...props}
      className={cn(
        dialogHeaderVariants({ border, align, showCloseButton }),
        className,
      )}
    >
      <div
        className={cn(
          'flex w-full min-w-0 flex-1 flex-col gap-1 *:data-[slot=dialog-status-icon]:mb-1',
          isCenter ? 'items-center text-center' : 'text-left',
        )}
      >
        {children}
      </div>
      {showCloseButton && (
        <div
          className={cn(
            'flex shrink-0',
            isCenter ? 'absolute top-4 right-4' : 'relative',
          )}
        >
          <DialogClose className="relative" />
        </div>
      )}
    </div>
  )
}

type DialogBodyProps = ComponentProps<'div'>

function DialogBody({ className, ...props }: Readonly<DialogBodyProps>) {
  return (
    <div
      data-slot="dialog-body"
      data-testid="dialog-body"
      {...props}
      className={cn(
        'flex min-w-0 flex-1 flex-col p-4 text-sm leading-5',
        className,
      )}
    />
  )
}

const dialogFooterVariants = cva(
  'flex flex-wrap items-center gap-4 p-4 **:data-[slot=dialog-footer-ancillary]:flex-1',
  {
    variants: {
      layout: {
        responsive:
          'flex-nowrap flex-col-reverse sm:flex-wrap sm:flex-row sm:justify-end [&>button]:w-full sm:[&>button]:w-auto **:data-[slot=dialog-footer-ancillary]:order-last **:data-[slot=dialog-footer-ancillary]:mr-auto **:data-[slot=dialog-footer-ancillary]:w-full sm:**:data-[slot=dialog-footer-ancillary]:order-0 sm:**:data-[slot=dialog-footer-ancillary]:w-auto',
        right: 'justify-end **:data-[slot=dialog-footer-ancillary]:mr-auto',
        left: 'justify-start **:data-[slot=dialog-footer-ancillary]:mr-0 **:data-[slot=dialog-footer-ancillary]:ml-auto **:data-[slot=dialog-footer-ancillary]:flex-none',
        'full-horizontal':
          '[&>button]:flex-1 **:data-[slot=dialog-footer-ancillary]:basis-full',
        'full-vertical': 'flex-col [&>button]:w-full',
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

type DialogFooterAncillaryProps = ComponentProps<'div'>

function DialogFooterAncillary({
  className,
  ...props
}: Readonly<DialogFooterAncillaryProps>) {
  return (
    <div
      data-slot="dialog-footer-ancillary"
      data-testid="dialog-footer-ancillary"
      {...props}
      className={cn(
        'text-muted-foreground mr-auto flex flex-1 items-center gap-2 text-sm',
        className,
      )}
    />
  )
}

interface DialogFooterProps
  extends ComponentProps<'div'>, VariantProps<typeof dialogFooterVariants> {
  ancillary?: ReactNode
}

function DialogFooter({
  className,
  layout = 'responsive',
  border = false,
  ancillary,
  children,
  ...props
}: Readonly<DialogFooterProps>) {
  const isLeftLayout = layout === 'left'

  return (
    <div
      data-slot="dialog-footer"
      data-testid="dialog-footer"
      {...props}
      className={cn(dialogFooterVariants({ layout, border }), className)}
    >
      {!isLeftLayout && ancillary}
      {children}
      {isLeftLayout && ancillary}
    </div>
  )
}

type DialogTitleProps = DialogPrimitive.Title.Props

function DialogTitle({ className, ...props }: Readonly<DialogTitleProps>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      data-testid="dialog-title"
      {...props}
      className={cn(
        'text-foreground text-base leading-6 font-semibold wrap-break-word',
        className,
      )}
    />
  )
}

type DialogDescriptionProps = DialogPrimitive.Description.Props

function DialogDescription({
  className,
  ...props
}: Readonly<DialogDescriptionProps>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      data-testid="dialog-description"
      {...props}
      className={cn(
        'text-muted-foreground *:[a]:hover:text-foreground text-sm leading-5 wrap-break-word *:[a]:underline *:[a]:underline-offset-3',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogFooterAncillary,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogStatusIcon,
  DialogTitle,
  DialogTrigger,
}

// --- Variants ---
export {
  dialogContentVariants,
  dialogFooterVariants,
  dialogHeaderVariants,
  dialogStatusIconVariants,
}

// --- Types ---
export type {
  DialogBodyProps,
  DialogCloseProps,
  DialogContentProps,
  DialogContentSlotProps,
  DialogDescriptionProps,
  DialogFooterAncillaryProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogOverlayProps,
  DialogPortalProps,
  DialogProps,
  DialogStatusIconProps,
  DialogTitleProps,
  DialogTriggerProps,
}

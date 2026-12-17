'use client'

import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type PopoverProps = PopoverPrimitive.Root.Props

function Popover(props: Readonly<PopoverProps>) {
  return (
    <PopoverPrimitive.Root
      data-slot="popover"
      data-testid="popover"
      {...props}
    />
  )
}

type PopoverTriggerProps = PopoverPrimitive.Trigger.Props

function PopoverTrigger(props: Readonly<PopoverTriggerProps>) {
  return (
    <PopoverPrimitive.Trigger
      data-slot="popover-trigger"
      data-testid="popover-trigger"
      {...props}
    />
  )
}

type PopoverPortalProps = PopoverPrimitive.Portal.Props

function PopoverPortal(props: Readonly<PopoverPortalProps>) {
  return (
    <PopoverPrimitive.Portal
      data-slot="popover-portal"
      data-testid="popover-portal"
      {...props}
    />
  )
}

type PopoverCloseProps = PopoverPrimitive.Close.Props

function PopoverClose(props: Readonly<PopoverCloseProps>) {
  return (
    <PopoverPrimitive.Close
      data-slot="popover-close"
      data-testid="popover-close"
      {...props}
    />
  )
}

type PopoverHeaderProps = ComponentProps<'div'>

function PopoverHeader({ className, ...props }: Readonly<PopoverHeaderProps>) {
  return (
    <div
      data-slot="popover-header"
      data-testid="popover-header"
      {...props}
      className={cn('flex flex-col gap-1 text-sm', className)}
    />
  )
}

type PopoverTitleProps = PopoverPrimitive.Title.Props

function PopoverTitle({ className, ...props }: Readonly<PopoverTitleProps>) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      data-testid="popover-title"
      {...props}
      className={cn('font-medium', className)}
    />
  )
}

type PopoverDescriptionProps = PopoverPrimitive.Description.Props

function PopoverDescription({
  className,
  ...props
}: Readonly<PopoverDescriptionProps>) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      data-testid="popover-description"
      {...props}
      className={cn('text-muted-foreground', className)}
    />
  )
}

type PopoverContentSlotProps = {
  portal?: PopoverPortalProps
  positioner?: Omit<PopoverPrimitive.Positioner.Props, 'children'>
}

interface PopoverContentProps
  extends
    PopoverPrimitive.Popup.Props,
    Pick<
      PopoverPrimitive.Positioner.Props,
      'align' | 'alignOffset' | 'side' | 'sideOffset'
    > {
  slotProps?: PopoverContentSlotProps
}

function PopoverContent({
  className,
  align = 'center',
  alignOffset = 0,
  side = 'bottom',
  sideOffset = 4,
  slotProps,
  children,
  ...props
}: Readonly<PopoverContentProps>) {
  return (
    <PopoverPortal {...slotProps?.portal}>
      <PopoverPrimitive.Positioner
        data-slot="popover-positioner"
        data-testid="popover-positioner"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        {...slotProps?.positioner}
        className={cn('isolate z-50', slotProps?.positioner?.className)}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          data-testid="popover-content"
          {...props}
          className={cn(
            [
              // Surface & typography tokens
              'border-border bg-popover text-popover-foreground',
              // Base layout & boundary
              'origin-(--transform-origin) rounded-lg border p-4 shadow-md outline-none',
              // Animation states
              'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
              'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
              // Relative placement animations
              'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
              'data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2',
              'data-[side=inline-end]:slide-in-from-left-2 rtl:data-[side=inline-end]:slide-in-from-right-2',
              'data-[side=inline-start]:slide-in-from-right-2 rtl:data-[side=inline-start]:slide-in-from-left-2',
            ],
            className,
          )}
        >
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPortal>
  )
}

// --- Components ---
export {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverPortal,
  PopoverTitle,
  PopoverTrigger,
}

// --- Types ---
export type {
  PopoverCloseProps,
  PopoverContentProps,
  PopoverContentSlotProps,
  PopoverDescriptionProps,
  PopoverHeaderProps,
  PopoverPortalProps,
  PopoverProps,
  PopoverTitleProps,
  PopoverTriggerProps,
}

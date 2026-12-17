import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const alertVariants = cva(
  [
    // Layout & Geometry
    'relative grid w-full items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm',
    // Default: 1 column full width (no leading icon, no trailing items)
    'grid-cols-1',
    // Leading icon only
    'has-[>[data-slot=alert-icon]]:grid-cols-[auto_1fr] has-[>[data-slot=alert-icon]]:gap-x-3',
    'has-[>svg:not([data-slot])]:grid-cols-[auto_1fr] has-[>svg:not([data-slot])]:gap-x-3',
    // Trailing close only
    'has-[>[data-slot=alert-close]]:grid-cols-[1fr_auto] has-[>[data-slot=alert-close]]:gap-x-3',
    // Leading icon + trailing close
    'has-[>[data-slot=alert-icon]]:has-[>[data-slot=alert-close]]:grid-cols-[auto_1fr_auto]',
    'has-[>svg:not([data-slot])]:has-[>[data-slot=alert-close]]:grid-cols-[auto_1fr_auto]',
    // Typography & Tokens
    'border-border text-foreground',
    // Child Constraints (SVG)
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        neutral: 'bg-card border-border text-foreground',
        error: 'bg-error border-error-border text-error-foreground',
        warning: 'bg-warning border-warning-border text-warning-foreground',
        info: 'bg-info border-info-border text-info-foreground',
        success: 'bg-success border-success-border text-success-foreground',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
)

type AlertProps = ComponentProps<'div'> & VariantProps<typeof alertVariants>

function Alert({
  className,
  variant = 'neutral',
  ...props
}: Readonly<AlertProps>) {
  return (
    <div
      data-slot="alert"
      data-testid="alert"
      data-variant={variant ?? 'neutral'}
      role="alert"
      {...props}

      className={cn('group/alert', alertVariants({ variant }), className)}
    />
  )
}

type AlertIconProps = ComponentProps<'div'>

function AlertIcon({ className, ...props }: Readonly<AlertIconProps>) {
  return (
    <div
      data-slot="alert-icon"
      data-testid="alert-icon"
      {...props}

      className={cn(
        'col-start-1 row-start-1 flex size-4 shrink-0 items-center justify-center pt-0.5 text-current',
        className,
      )}
    />
  )
}

type AlertTitleProps = ComponentProps<'div'>

function AlertTitle({
  className,
  title,
  children,
  ...props
}: Readonly<AlertTitleProps>) {
  const resolvedTitle =
    title ?? (typeof children === 'string' ? children : undefined)

  return (
    <div
      data-slot="alert-title"
      data-testid="alert-title"
      title={resolvedTitle}
      {...props}

      className={cn(
        'col-start-1 line-clamp-1 min-w-0 text-sm leading-5 font-medium tracking-wide wrap-break-word group-has-[>[data-slot=alert-icon]]/alert:col-start-2 group-has-[>svg:not([data-slot])]/alert:col-start-2',
        className,
      )}
    >
      {children}
    </div>
  )
}

type AlertDescriptionProps = ComponentProps<'div'>

function AlertDescription({
  className,
  ...props
}: Readonly<AlertDescriptionProps>) {
  return (
    <div
      data-slot="alert-description"
      data-testid="alert-description"
      {...props}

      className={cn(
        'text-muted-foreground col-start-1 grid min-w-0 justify-items-start gap-1 text-sm leading-5 tracking-wide wrap-break-word group-has-[>[data-slot=alert-icon]]/alert:col-start-2 group-has-[>svg:not([data-slot])]/alert:col-start-2 [&_p]:min-w-0 [&_p]:leading-5 [&_p]:wrap-break-word',
        className,
      )}
    />
  )
}

type AlertActionsProps = ComponentProps<'div'>

function AlertActions({ className, ...props }: Readonly<AlertActionsProps>) {
  return (
    <div
      data-slot="alert-actions"
      data-testid="alert-actions"
      {...props}

      className={cn(
        'col-start-1 mt-2 flex flex-wrap items-center gap-2 group-has-[>[data-slot=alert-icon]]/alert:col-start-2 group-has-[>svg:not([data-slot])]/alert:col-start-2 **:data-[slot=alert-action]:col-start-auto **:data-[slot=alert-action]:mt-0',
        className,
      )}
    />
  )
}

type AlertActionProps = ComponentProps<'button'>

function AlertAction({
  className,
  type = 'button',
  ...props
}: Readonly<AlertActionProps>) {
  return (
    <button
      type={type}
      data-slot="alert-action"
      data-testid="alert-action"
      {...props}

      className={cn(
        'group-data-[variant=neutral]/alert:text-primary focus-visible:outline-ring data-focus:outline-ring col-start-1 mt-2 inline-flex w-fit cursor-pointer items-center justify-center gap-2 rounded-sm text-xs leading-4 font-medium tracking-wider text-current transition-colors outline-none group-has-[>[data-slot=alert-icon]]/alert:col-start-2 group-has-[>svg:not([data-slot])]/alert:col-start-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid disabled:pointer-events-none disabled:opacity-50 data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        className,
      )}
    />
  )
}

type AlertCloseProps = ComponentProps<'button'>

function AlertClose({
  className,
  type = 'button',
  children,
  ...props
}: Readonly<AlertCloseProps>) {
  return (
    <button
      type={type}
      data-slot="alert-close"
      data-testid="alert-close"
      aria-label="Close alert"
      {...props}

      className={cn(
        'text-mid-alt hover:text-foreground focus-visible:outline-ring data-focus:outline-ring col-start-2 row-start-1 flex size-4 cursor-pointer items-center justify-center justify-self-end rounded-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid disabled:pointer-events-none disabled:opacity-50 data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        'group-has-[>[data-slot=alert-icon]]/alert:col-start-3 group-has-[>svg:not([data-slot])]/alert:col-start-3',
        className,
      )}
    >
      {children ?? <X className="size-4" />}
    </button>
  )
}

// --- Components ---
export {
  Alert,
  AlertAction,
  AlertActions,
  AlertClose,
  AlertDescription,
  AlertIcon,
  AlertTitle,
}

// --- Variants ---
export { alertVariants }

// --- Types ---
export type {
  AlertActionProps,
  AlertActionsProps,
  AlertCloseProps,
  AlertDescriptionProps,
  AlertIconProps,
  AlertProps,
  AlertTitleProps,
}

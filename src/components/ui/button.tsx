import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2, type LucideProps } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  [
    // Base layout & shape
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent font-medium whitespace-nowrap select-none',
    // Focus ring & accessibility (dual-binding)
    'outline-none transition-colors',
    'focus-visible:outline-ring-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
    'data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
    // Active interactive state (dual-binding)
    'active:not-aria-[haspopup]:scale-95 data-active:scale-95',
    // Disabled state (dual-binding)
    'disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50',
    // SVG icon sizing constraints
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary: [
          // Surface & foreground tokens
          'bg-primary text-primary-foreground shadow-xs',
          // Hover interactive state (dual-binding)
          'hover:bg-primary-hover data-hover:bg-primary-hover aria-expanded:bg-primary-hover',
          // Disabled state
          'disabled:bg-muted-primary data-disabled:bg-muted-primary',
        ],
        secondary: [
          // Surface & foreground tokens
          'bg-secondary text-secondary-foreground shadow-xs',
          // Hover & focus states (dual-binding)
          'hover:bg-secondary-hover data-hover:bg-secondary-hover aria-expanded:bg-secondary-hover',
          'focus-visible:bg-secondary-hover data-focus:bg-secondary-hover',
        ],
        outline: [
          // Surface & border tokens
          'border-border bg-background text-foreground shadow-xs',
          // Hover interactive state (dual-binding)
          'hover:bg-accent data-hover:bg-accent aria-expanded:bg-accent',
          // Focus border state (dual-binding)
          'focus-visible:border-border-4 data-focus:border-border-4',
          // Disabled state
          'disabled:shadow-sm data-disabled:shadow-sm',
        ],
        tertiary: [
          // Surface & foreground tokens
          'bg-ghost text-ghost-foreground',
          // Hover interactive state (dual-binding)
          'hover:bg-ghost-hover hover:text-foreground',
          'data-hover:bg-ghost-hover data-hover:text-foreground aria-expanded:bg-ghost-hover aria-expanded:text-foreground',
        ],
        destructive: [
          // Surface & foreground tokens
          'bg-destructive text-destructive-foreground shadow-xs',
          // Focus ring (error state)
          'focus-visible:outline-ring-error focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
          'data-focus:outline-ring-error data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        ],
        link: 'text-primary hover:text-primary-hover data-hover:text-primary-hover',
      },
      size: {
        mini: "h-6 gap-1.5 px-2 py-1 text-xs leading-4 tracking-wider [&_svg:not([class*='size-'])]:size-3",
        small: 'h-8 gap-1.5 px-2.5 py-1.5 text-sm leading-5 tracking-wide',
        default: 'h-9 gap-2 px-3 py-1.5 text-base leading-6',
        large: 'h-11 gap-2 px-4 py-2 text-lg leading-7',
        'icon-mini': 'size-6 p-1 [&_svg]:size-3',
        'icon-small': 'size-8 p-1.5 [&_svg]:size-4',
        icon: 'size-9 p-2 [&_svg]:size-4.5',
        'icon-large': 'size-11 p-2.5 [&_svg]:size-5',
      },
      roundness: {
        default: '',
        round: 'rounded-full',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'link',
        className: 'h-auto gap-2 p-0 active:scale-100 data-active:scale-100',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

interface ButtonSlotProps {
  loader?: ButtonLoaderProps
}

interface ButtonLoaderProps extends LucideProps {
  loadingIcon?: ReactNode
}

function ButtonLoader({
  className,
  loadingIcon,
  children,
  ...props
}: Readonly<ButtonLoaderProps>) {
  const icon = loadingIcon ?? children
  if (icon) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center',
          className,
        )}
      >
        {icon}
      </span>
    )
  }

  return (
    <Loader2 {...props} className={cn('shrink-0 animate-spin', className)} />
  )
}

interface ButtonProps
  extends
    ButtonPrimitive.Props,
    Omit<VariantProps<typeof buttonVariants>, 'variant'> {
  variant?:
    'primary' | 'secondary' | 'outline' | 'tertiary' | 'destructive' | 'link'
  loading?: boolean
  loadingPosition?: 'left' | 'center' | 'right'
  loadingIcon?: ReactNode
  startIcon?: ReactNode
  endIcon?: ReactNode
  slotProps?: ButtonSlotProps
}

function Button({
  className,
  variant = 'primary',
  size = 'default',
  roundness,
  fullWidth = false,
  loading = false,
  loadingPosition = 'left',
  loadingIcon,
  startIcon,
  endIcon,
  disabled,
  children,
  slotProps,
  ...props
}: Readonly<ButtonProps>) {
  if (
    size &&
    ['icon-mini', 'icon-small', 'icon', 'icon-large'].includes(size)
  ) {
    return (
      <ButtonPrimitive
        data-slot="button"
        data-testid="button"
        {...props}
        aria-busy={loading ? true : undefined}
        disabled={disabled || loading}
        className={cn(
          buttonVariants({
            variant,
            size,
            roundness,
            fullWidth,
            className,
          }),
        )}
      >
        {loading ? (
          <ButtonLoader loadingIcon={loadingIcon} {...slotProps?.loader} />
        ) : (
          children
        )}
      </ButtonPrimitive>
    )
  }

  const showCenterLoader = loading && loadingPosition === 'center'
  const showLeftLoader = loading && loadingPosition === 'left'
  const showRightLoader = loading && loadingPosition === 'right'

  const showStartIcon =
    Boolean(startIcon) && !showLeftLoader && !showCenterLoader
  const showEndIcon = Boolean(endIcon) && !showRightLoader && !showCenterLoader

  const renderChildren = () => {
    if (showCenterLoader) {
      return (
        <span className="inline-grid">
          <span className="invisible col-start-1 row-start-1">{children}</span>
          <span className="col-start-1 row-start-1 flex items-center justify-center">
            <ButtonLoader loadingIcon={loadingIcon} {...slotProps?.loader} />
          </span>
        </span>
      )
    }

    return children
  }

  return (
    <ButtonPrimitive
      data-slot="button"
      data-testid="button"
      {...props}
      aria-busy={loading ? true : undefined}
      disabled={disabled || loading}
      className={cn(
        buttonVariants({
          variant,
          size,
          roundness,
          fullWidth,
          className,
        }),
      )}
    >
      {showLeftLoader && (
        <ButtonLoader loadingIcon={loadingIcon} {...slotProps?.loader} />
      )}
      {showStartIcon && startIcon}
      {renderChildren()}
      {showRightLoader && (
        <ButtonLoader loadingIcon={loadingIcon} {...slotProps?.loader} />
      )}
      {showEndIcon && endIcon}
    </ButtonPrimitive>
  )
}

const iconButtonSizeMap = {
  default: 'icon',
  large: 'icon-large',
  small: 'icon-small',
  mini: 'icon-mini',
  icon: 'icon',
  'icon-large': 'icon-large',
  'icon-small': 'icon-small',
  'icon-mini': 'icon-mini',
} as const

interface IconButtonProps extends Omit<ButtonProps, 'aria-label' | 'size'> {
  'aria-label': string
  size?:
    | 'icon'
    | 'icon-large'
    | 'icon-small'
    | 'icon-mini'
    | 'default'
    | 'large'
    | 'small'
    | 'mini'
}

function IconButton({ size = 'icon', ...props }: Readonly<IconButtonProps>) {
  const resolvedSize = iconButtonSizeMap[size] ?? 'icon'
  return <Button {...props} size={resolvedSize} />
}

// --- Components ---
export { Button, IconButton }

// --- Variants ---
export { buttonVariants }

// --- Types ---
export type { ButtonLoaderProps, ButtonProps, ButtonSlotProps, IconButtonProps }

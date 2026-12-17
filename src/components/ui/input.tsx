import { Input as InputPrimitive } from '@base-ui/react/input'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2, XIcon } from 'lucide-react'
import type { ComponentProps, MouseEvent, ReactNode, Ref } from 'react'
import { useState } from 'react'

import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

const inputVariantsConfig = {
  size: {
    mini: 'h-6 gap-1 px-2 py-1 text-xs leading-4 tracking-[0.0042em]',
    small: 'h-8 gap-1.5 px-3 py-2 text-sm leading-5 tracking-[0.0018em]',
    default: 'h-10 gap-2 px-4 py-3 text-base leading-6',
    large: 'h-12 gap-3 px-5 py-4 text-lg leading-7',
  },
  roundness: {
    default: '',
    round: 'rounded-full',
  },
  fullWidth: {
    true: 'w-full',
    false: 'inline-flex',
  },
}

const inputContainerVariants = cva(
  [
    'group/input relative flex items-center border font-sans shadow-xs transition-colors outline-none',
    'border-border bg-input text-foreground placeholder:text-muted-foreground',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    // Focus states (native :focus-visible on input or data-focus=true)
    'has-focus-visible:border-ring has-focus-visible:outline-ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-solid',
    'has-data-[focus=true]:border-ring has-data-[focus=true]:outline-ring-primary has-data-[focus=true]:outline-2 has-data-[focus=true]:outline-offset-1 has-data-[focus=true]:outline-solid',
    'data-focus:border-ring data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
    'data-[focus=true]:border-ring data-[focus=true]:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
    // Error / Invalid states (aria-invalid on input or container)
    'has-aria-invalid:border-destructive-border aria-invalid:border-destructive-border has-aria-invalid:shadow-none aria-invalid:shadow-none',
    'has-aria-invalid:has-focus-visible:border-destructive-border has-aria-invalid:has-focus-visible:outline-ring-error has-aria-invalid:has-focus-visible:outline-2 has-aria-invalid:has-focus-visible:outline-offset-1 has-aria-invalid:has-focus-visible:outline-solid',
    'has-aria-invalid:has-data-[focus=true]:border-destructive-border has-aria-invalid:has-data-[focus=true]:outline-ring-error has-aria-invalid:has-data-[focus=true]:outline-2 has-aria-invalid:has-data-[focus=true]:outline-offset-1 has-aria-invalid:has-data-[focus=true]:outline-solid',
    'aria-invalid:has-focus-visible:border-destructive-border aria-invalid:has-focus-visible:outline-ring-error aria-invalid:has-focus-visible:outline-2 aria-invalid:has-focus-visible:outline-offset-1 aria-invalid:has-focus-visible:outline-solid',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-focus:outline-ring-error aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid',
    'aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-[focus=true]:outline-ring-error aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid',
    // Inside InputGroup (strip all borders, rings, and backgrounds)
    'in-data-[slot=input-group]:border-transparent in-data-[slot=input-group]:bg-transparent in-data-[slot=input-group]:shadow-none in-data-[slot=input-group]:outline-none',
    'in-data-[slot=input-group]:has-focus-visible:border-transparent in-data-[slot=input-group]:has-focus-visible:shadow-none in-data-[slot=input-group]:has-focus-visible:outline-none',
    'in-data-[slot=input-group]:has-data-[focus=true]:border-transparent in-data-[slot=input-group]:has-data-[focus=true]:shadow-none in-data-[slot=input-group]:has-data-[focus=true]:outline-none',
    'in-data-[slot=input-group]:has-aria-invalid:border-transparent in-data-[slot=input-group]:has-aria-invalid:shadow-none in-data-[slot=input-group]:has-aria-invalid:outline-none',
    'in-data-[slot=input-group]:has-aria-invalid:has-focus-visible:border-transparent in-data-[slot=input-group]:has-aria-invalid:has-focus-visible:shadow-none in-data-[slot=input-group]:has-aria-invalid:has-focus-visible:outline-none',
    'in-data-[slot=input-group]:has-aria-invalid:has-data-[focus=true]:border-transparent in-data-[slot=input-group]:has-aria-invalid:has-data-[focus=true]:shadow-none in-data-[slot=input-group]:has-aria-invalid:has-data-[focus=true]:outline-none',
    // Disabled states (disabled on input or data-disabled on container)
    'has-disabled:bg-mute-input has-disabled:text-foreground has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50',
    'data-disabled:bg-mute-input data-disabled:text-foreground data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
  ],
  {
    variants: inputVariantsConfig,
    compoundVariants: [
      { roundness: 'default', size: 'mini', className: 'rounded-sm' },
      { roundness: 'default', size: 'small', className: 'rounded-lg' },
      { roundness: 'default', size: 'default', className: 'rounded-lg' },
      { roundness: 'default', size: 'large', className: 'rounded-lg' },
    ],
    defaultVariants: {
      size: 'default',
      roundness: 'default',
      fullWidth: true,
    },
  },
)

type InputSlotProps = {
  container?: Omit<ComponentProps<'div'>, 'children'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  input?: ComponentProps<typeof InputPrimitive>
  startIcon?: ComponentProps<'span'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  endIcon?: ComponentProps<'span'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  prefix?: ComponentProps<'span'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  suffix?: ComponentProps<'span'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  clearButton?: Omit<ComponentProps<'button'>, 'children'> & {
    'data-slot'?: string
    'data-testid'?: string
  }
  loader?: ComponentProps<typeof Loader2>
}

interface InputProps
  extends
    Omit<ComponentProps<typeof InputPrimitive>, 'size' | 'prefix' | 'suffix'>,
    VariantProps<typeof inputContainerVariants> {
  ref?: Ref<HTMLInputElement>
  startIcon?: ReactNode
  endIcon?: ReactNode
  prefix?: ReactNode
  suffix?: ReactNode
  clearable?: boolean
  onClear?: () => void
  fullWidth?: boolean
  loading?: boolean
  loadingPosition?: 'start' | 'end'
  loadingIcon?: ReactNode
  slotProps?: InputSlotProps
}

function Input({
  className,
  type,
  size = 'default',
  roundness = 'default',
  fullWidth = true,
  startIcon,
  endIcon,
  prefix,
  suffix,
  clearable = false,
  onClear,
  loading = false,
  loadingPosition = 'end',
  loadingIcon,
  value,
  defaultValue,
  onChange,
  disabled,
  slotProps,
  ...props
}: Readonly<InputProps>) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')

  const isControlled = value !== undefined
  const currentValue = isControlled ? value : internalValue
  const hasValue =
    currentValue !== undefined &&
    currentValue !== null &&
    String(currentValue).length > 0
  const isDisabled = slotProps?.input?.disabled ?? Boolean(disabled || loading)

  const handleInternalChange: NonNullable<
    ComponentProps<typeof InputPrimitive>['onChange']
  > = (e) => {
    if (!isControlled && e?.target) setInternalValue(e.target.value)
  }

  const handleClear = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    e.preventDefault()
    if (!isControlled) setInternalValue('')
    onClear?.()
    const syntheticEvent = {
      target: { value: '' },
      currentTarget: { value: '' },
      preventBaseUIHandler: () => {},
    } as unknown as Parameters<
      NonNullable<ComponentProps<typeof InputPrimitive>['onChange']>
    >[0]
    onChange?.(syntheticEvent)
    slotProps?.input?.onChange?.(syntheticEvent)
  }

  const renderLoader = () => {
    if (loadingIcon) return loadingIcon
    return (
      <Loader2
        {...slotProps?.loader}
        className={cn(
          'text-muted-foreground size-4 animate-spin',
          slotProps?.loader?.className,
        )}
      />
    )
  }

  const effectiveStartIcon =
    loading && loadingPosition === 'start'
      ? renderLoader()
      : (slotProps?.startIcon?.children ?? startIcon)
  const effectiveEndIcon =
    loading && loadingPosition === 'end'
      ? renderLoader()
      : (slotProps?.endIcon?.children ?? endIcon)

  const effectivePrefix = slotProps?.prefix?.children ?? prefix
  const hasPrefix = Boolean(effectivePrefix || slotProps?.prefix)
  const effectiveSuffix = slotProps?.suffix?.children ?? suffix
  const hasSuffix = Boolean(effectiveSuffix || slotProps?.suffix)
  const resolvedType = slotProps?.input?.type ?? type ?? 'text'

  return (
    <div
      data-slot="input-container"
      data-testid="input-container"
      {...slotProps?.container}
      data-disabled={isDisabled || undefined}
      className={cn(
        inputContainerVariants({ size, roundness, fullWidth }),
        className,
        slotProps?.container?.className,
      )}
    >
      {hasPrefix && (
        <span
          data-slot="input-prefix"
          data-testid="input-prefix"
          {...slotProps?.prefix}
          className={cn(
            'text-muted-foreground shrink-0 font-medium select-none',
            slotProps?.prefix?.className,
          )}
        >
          {effectivePrefix}
        </span>
      )}

      {effectiveStartIcon && (
        <span
          data-slot="input-start-icon"
          data-testid="input-start-icon"
          {...slotProps?.startIcon}
          className={cn(
            "text-muted-foreground inline-flex shrink-0 items-center justify-center p-0.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            slotProps?.startIcon?.className,
          )}
        >
          {effectiveStartIcon}
        </span>
      )}

      <InputPrimitive
        {...mergeProps<ComponentProps<typeof InputPrimitive>>(
          {
            'data-slot': 'input',
            'data-testid': 'input',
            type: 'text',
            onChange: handleInternalChange,
            className: cn(
              'placeholder:text-muted-foreground file:text-foreground h-auto w-full min-w-0 bg-transparent outline-none file:inline-flex file:h-full file:cursor-pointer file:items-center file:border-0 file:bg-transparent file:p-0 file:font-medium disabled:cursor-not-allowed',
              resolvedType === 'file' &&
                cn(
                  'flex cursor-pointer items-center',
                  size === 'mini' && 'file:mr-1',
                  size === 'small' && 'file:mr-1.5',
                  size === 'default' && 'file:mr-2',
                  size === 'large' && 'file:mr-3',
                ),
            ),
          },
          {
            ...props,
            type,
            disabled: Boolean(disabled || loading),
            value: resolvedType === 'file' ? undefined : currentValue,
            onChange,
          },
          slotProps?.input,
        )}
      />

      {clearable && hasValue && !isDisabled && (
        <button
          {...mergeProps<ComponentProps<'button'>>(
            {
              type: 'button',
              'data-slot': 'input-clear-button',
              'data-testid': 'input-clear-button',
              onClick: handleClear,
              'aria-label': 'Clear value',
              className: cn(
                'bg-muted text-muted-foreground hover:bg-destructive-subtle hover:text-destructive-text focus-visible:outline-ring-primary z-20 hidden items-center justify-center rounded-sm transition-colors outline-none group-hover/input:inline-flex group-hover/input-group:inline-flex focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid active:scale-95',
                size === 'mini' ? 'size-3.5' : 'size-4',
              ),
            },
            slotProps?.clearButton,
          )}
        >
          <XIcon
            className={cn(
              'pointer-events-none shrink-0',
              size === 'mini' ? 'size-2.5' : 'size-3',
            )}
          />
        </button>
      )}

      {effectiveEndIcon && (
        <span
          data-slot="input-end-icon"
          data-testid="input-end-icon"
          {...slotProps?.endIcon}
          className={cn(
            "text-muted-foreground inline-flex shrink-0 items-center justify-center p-0.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            slotProps?.endIcon?.className,
          )}
        >
          {effectiveEndIcon}
        </span>
      )}

      {hasSuffix && (
        <span
          data-slot="input-suffix"
          data-testid="input-suffix"
          {...slotProps?.suffix}
          className={cn(
            'text-muted-foreground shrink-0 font-medium select-none',
            slotProps?.suffix?.className,
          )}
        >
          {effectiveSuffix}
        </span>
      )}
    </div>
  )
}

// --- Components ---
export { Input }

// --- Variants ---
export {
  inputContainerVariants,
  inputContainerVariants as inputVariants,
  inputVariantsConfig,
}

// --- Types ---
export type { InputProps, InputSlotProps }

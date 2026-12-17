import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cva, type VariantProps } from 'class-variance-authority'
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react'
import type {
  ComponentProps,
  ComponentPropsWithRef,
  ReactElement,
  ReactNode,
  Ref,
} from 'react'
import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useId,
  useMemo,
  useRef,
} from 'react'

import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

const ComboboxInternalContext = createContext<{
  hasItems: boolean
}>({ hasItems: false })

function getLabelFromItem(item: unknown): string | undefined {
  if (typeof item === 'string') return item
  if (typeof item === 'number' || typeof item === 'boolean') return String(item)
  if (item && typeof item === 'object') {
    if ('label' in item && typeof item.label === 'string') return item.label
    if ('value' in item) {
      if (typeof item.value === 'string') return item.value
      if (typeof item.value === 'number' || typeof item.value === 'boolean') {
        return String(item.value)
      }
    }
  }
  return undefined
}

function findItemLabel(val: unknown, item: unknown): string | undefined {
  if (typeof item === 'string' && item === val) return getLabelFromItem(item)
  if (!item || typeof item !== 'object') return undefined
  if ('value' in item && item.value === val) return getLabelFromItem(item)
  if ('items' in item && Array.isArray(item.items)) {
    return lookupLabelInItems(val, item.items)
  }
  return undefined
}

function callCustomLabelFn(
  val: unknown,
  itemsList: unknown,
): string | undefined {
  if (
    !itemsList ||
    typeof itemsList !== 'object' ||
    !('label' in itemsList) ||
    typeof itemsList.label !== 'function'
  ) {
    return undefined
  }
  try {
    return (itemsList as { label: (v: unknown) => string }).label(val)
  } catch {
    return undefined
  }
}

function lookupLabelInItems(
  val: unknown,
  itemsList: unknown,
): string | undefined {
  if (Array.isArray(itemsList)) {
    for (const item of itemsList) {
      const match = findItemLabel(val, item)
      if (match !== undefined) return match
    }
    return undefined
  }
  return callCustomLabelFn(val, itemsList)
}

function isItemMatchingValue(value: unknown, item: unknown): boolean {
  if (item === value) return true
  if (!item || typeof item !== 'object') return false

  if ('value' in item) {
    if (item.value === value) return true
    if (
      value &&
      typeof value === 'object' &&
      'value' in value &&
      item.value === value.value
    ) {
      return true
    }
  }

  if ('items' in item && Array.isArray(item.items)) {
    return isValueInFilteredItems(value, item.items)
  }

  return false
}

function isValueInFilteredItems(
  value: unknown,
  filteredItems: unknown,
): boolean {
  if (value === undefined || value === null) return true
  if (!Array.isArray(filteredItems)) return true
  return filteredItems.some((item) => isItemMatchingValue(value, item))
}

type ComboboxProps<
  Value = unknown,
  Multiple extends boolean | undefined = false,
  Item = Value,
> = ComboboxPrimitive.Root.Props<Value, Multiple, Item>

function Combobox<
  Value = unknown,
  Multiple extends boolean | undefined = false,
  Item = Value,
>({
  itemToStringLabel,
  items,
  children,
  ...props
}: Readonly<ComboboxProps<Value, Multiple, Item>>) {
  const hasItems = items !== undefined
  const contextValue = useMemo(() => ({ hasItems }), [hasItems])
  return (
    <ComboboxInternalContext.Provider value={contextValue}>
      <ComboboxPrimitive.Root<Value, Multiple, Item>
        data-slot="combobox"
        items={items}
        itemToStringLabel={
          itemToStringLabel ??
          ((item: Value) => {
            if (typeof item === 'string')
              return lookupLabelInItems(item, items) ?? item
            return getLabelFromItem(item) ?? ''
          })
        }
        {...props}
      >
        {children}
      </ComboboxPrimitive.Root>
    </ComboboxInternalContext.Provider>
  )
}
const ComboboxInputGroup = ComboboxPrimitive.InputGroup

type ComboboxGroupProps = ComboboxPrimitive.Group.Props

function ComboboxGroup({ className, ...props }: Readonly<ComboboxGroupProps>) {
  return (
    <ComboboxPrimitive.Group
      data-slot="combobox-group"
      data-testid="combobox-group"
      {...props}
      className={cn('scroll-my-1', className)}
    />
  )
}

interface ComboboxValueProps extends ComboboxPrimitive.Value.Props {
  className?: string
  ref?: Ref<HTMLSpanElement>
}

function ComboboxValue({ className, ...props }: Readonly<ComboboxValueProps>) {
  return (
    <span
      data-slot="combobox-value"
      data-testid="combobox-value"
      className={cn('block w-full min-w-0 flex-1 truncate', className)}
    >
      <ComboboxPrimitive.Value {...props} />
    </span>
  )
}

const comboboxSizeStyles = [
  {
    size: 'mini',
    height: 'h-6',
    minHeight: 'min-h-6',
    multilineHeight: 'h-12',
    chipsVerticalPadding: 'py-1',
    chipHeight: 'h-4',
    chipPadding: 'px-1',
    chipTypography: 'text-xs leading-4',
    gap: 'gap-1',
    rounded: 'rounded-sm',
    padding: 'px-2 py-1',
    typography: 'text-xs leading-4 tracking-[0.0042em]',
    clearPadding:
      'has-[>[data-slot=combobox-clear]]:*:data-[slot=combobox-trigger]:pr-7',
    clearPosition: 'right-2',
  },
  {
    size: 'small',
    height: 'h-8',
    minHeight: 'min-h-8',
    multilineHeight: 'h-14',
    chipsVerticalPadding: 'py-2',
    chipHeight: 'h-5',
    chipPadding: 'px-1.5',
    chipTypography: 'text-xs leading-4',
    gap: 'gap-1.5',
    rounded: 'rounded-lg',
    padding: 'px-3 py-2',
    typography: 'text-sm leading-5 tracking-[0.0018em]',
    clearPadding:
      'has-[>[data-slot=combobox-clear]]:*:data-[slot=combobox-trigger]:pr-9',
    clearPosition: 'right-3',
  },
  {
    size: 'default',
    height: 'h-10',
    minHeight: 'min-h-10',
    multilineHeight: 'h-16',
    chipsVerticalPadding: 'py-3',
    chipHeight: 'h-6',
    chipPadding: 'px-2',
    chipTypography: 'text-xs',
    gap: 'gap-2',
    rounded: 'rounded-lg',
    padding: 'px-4 py-3',
    typography: 'text-base leading-6',
    clearPadding:
      'has-[>[data-slot=combobox-clear]]:*:data-[slot=combobox-trigger]:pr-10',
    clearPosition: 'right-4',
  },
  {
    size: 'large',
    height: 'h-12',
    minHeight: 'min-h-12',
    multilineHeight: 'h-16',
    chipsVerticalPadding: 'py-4',
    chipHeight: 'h-7',
    chipPadding: 'px-2',
    chipTypography: 'text-sm leading-5',
    gap: 'gap-3',
    rounded: 'rounded-lg',
    padding: 'px-5 py-4',
    typography: 'text-lg leading-7',
    clearPadding:
      'has-[>[data-slot=combobox-clear]]:*:data-[slot=combobox-trigger]:pr-12',
    clearPosition: 'right-5',
  },
] as const

type ComboboxSize = (typeof comboboxSizeStyles)[number]['size']

function getComboboxSizeStyles(size: ComboboxSize) {
  const styles = comboboxSizeStyles.find((entry) => entry.size === size)
  if (!styles) throw new Error(`Unsupported Combobox size: ${size}`)
  return styles
}

function getComboboxTriggerSizeClasses(size: ComboboxSize) {
  const { height, gap, rounded, padding, typography } =
    getComboboxSizeStyles(size)
  return [height, gap, rounded, padding, typography].join(' ')
}

const comboboxTriggerVariants = cva(
  [
    // Base layout, dimensions & typography
    'flex w-fit max-w-full items-center justify-between rounded-lg border text-left text-sm leading-5 whitespace-nowrap shadow-xs transition-colors outline-none select-none',
    // Surface & border colors
    'bg-background border-border text-foreground',
    // Placeholder text color
    'data-placeholder:text-muted-foreground',
    // Keep the ring while open or for keyboard focus; pointer dismissal can leave the trigger focused.
    'focus-visible:border-ring focus-visible:outline-ring-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
    'data-focus:border-ring data-[focus=true]:border-ring data-focus:outline-ring-primary data-[focus=true]:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
    'data-popup-open:border-ring data-popup-open:outline-ring-primary data-popup-open:outline-2 data-popup-open:outline-offset-1 data-popup-open:outline-solid',
    'aria-expanded:border-ring aria-expanded:outline-ring-primary aria-expanded:outline-2 aria-expanded:outline-offset-1 aria-expanded:outline-solid',
    // Invalid / Error state
    'aria-invalid:border-destructive-border aria-invalid:shadow-none',
    'aria-invalid:focus-visible:border-destructive-border aria-invalid:focus-visible:outline-ring-error aria-invalid:focus-visible:outline-2 aria-invalid:focus-visible:outline-offset-1 aria-invalid:focus-visible:outline-solid',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-focus:outline-ring-error aria-invalid:data-[focus=true]:outline-ring-error aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid',
    'aria-invalid:data-popup-open:border-destructive-border aria-invalid:data-popup-open:outline-ring-error aria-invalid:data-popup-open:outline-2 aria-invalid:data-popup-open:outline-offset-1 aria-invalid:data-popup-open:outline-solid',
    'aria-invalid:aria-expanded:border-destructive-border aria-invalid:aria-expanded:outline-ring-error aria-invalid:aria-expanded:outline-2 aria-invalid:aria-expanded:outline-offset-1 aria-invalid:aria-expanded:outline-solid',
    // Disabled state
    'disabled:bg-mute-input data-disabled:bg-mute-input disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
    // Child value slot layout
    '*:data-[slot=combobox-value]:block *:data-[slot=combobox-value]:w-full *:data-[slot=combobox-value]:min-w-0 *:data-[slot=combobox-value]:truncate',
    // Child icon sizing
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      size: {
        mini: getComboboxTriggerSizeClasses('mini'),
        small: getComboboxTriggerSizeClasses('small'),
        default: getComboboxTriggerSizeClasses('default'),
        large: getComboboxTriggerSizeClasses('large'),
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
)

const comboboxInputGroupVariants = cva([
  // Base surface, border & layout
  'bg-background border-border w-full shadow-xs transition-colors outline-none',
  // Disable state
  'disabled:bg-mute-input data-disabled:bg-mute-input has-disabled:bg-mute-input has-data-disabled:bg-mute-input disabled:pointer-events-none has-disabled:pointer-events-none has-data-disabled:pointer-events-none data-disabled:pointer-events-none',
  // Focus state (normal): primary ring (--ring-primary) like Trigger
  'has-focus-visible:border-ring has-focus-visible:outline-ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-solid',
  'focus-within:border-ring focus-within:outline-ring-primary focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-solid',
  'has-data-focus:border-ring has-data-focus:outline-ring-primary has-data-focus:outline-2 has-data-focus:outline-offset-1 has-data-focus:outline-solid',
  'data-focus:border-ring data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
  'data-[focus=true]:border-ring data-[focus=true]:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
  // Error / Invalid state: red border
  'has-aria-invalid:border-destructive-border has-aria-invalid:shadow-none',
  'aria-invalid:border-destructive-border aria-invalid:shadow-none',
  // Error focus state: red focus ring (--ring-error)
  'has-aria-invalid:has-focus-visible:border-destructive-border has-aria-invalid:has-focus-visible:outline-ring-error has-aria-invalid:has-focus-visible:outline-2 has-aria-invalid:has-focus-visible:outline-offset-1 has-aria-invalid:has-focus-visible:outline-solid',
  'has-aria-invalid:focus-within:border-destructive-border has-aria-invalid:focus-within:outline-ring-error has-aria-invalid:focus-within:outline-2 has-aria-invalid:focus-within:outline-offset-1 has-aria-invalid:focus-within:outline-solid',
  'has-aria-invalid:has-data-focus:border-destructive-border has-aria-invalid:has-data-focus:outline-ring-error has-aria-invalid:has-data-focus:outline-2 has-aria-invalid:has-data-focus:outline-offset-1 has-aria-invalid:has-data-focus:outline-solid',
  'has-aria-invalid:data-focus:border-destructive-border has-aria-invalid:data-focus:outline-ring-error has-aria-invalid:data-focus:outline-2 has-aria-invalid:data-focus:outline-offset-1 has-aria-invalid:data-focus:outline-solid',
  'aria-invalid:has-focus-visible:border-destructive-border aria-invalid:has-focus-visible:outline-ring-error aria-invalid:has-focus-visible:outline-2 aria-invalid:has-focus-visible:outline-offset-1 aria-invalid:has-focus-visible:outline-solid',
  'aria-invalid:focus-within:border-destructive-border aria-invalid:focus-within:outline-ring-error aria-invalid:focus-within:outline-2 aria-invalid:focus-within:outline-offset-1 aria-invalid:focus-within:outline-solid',
  'aria-invalid:has-data-focus:border-destructive-border aria-invalid:has-data-focus:outline-ring-error aria-invalid:has-data-focus:outline-2 aria-invalid:has-data-focus:outline-offset-1 aria-invalid:has-data-focus:outline-solid',
  'aria-invalid:data-focus:border-destructive-border aria-invalid:data-focus:outline-ring-error aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid',
  'aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-[focus=true]:outline-ring-error aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid',
])

function resolveEndIcon(
  loading: boolean,
  showTrigger: boolean,
  endIcon: ReactNode,
): ReactNode {
  if (loading) return <Spinner className="text-mid-alt size-4" />
  if (!showTrigger && endIcon === undefined) return null
  if (endIcon !== undefined) return endIcon
  return <ChevronDownIcon className="text-mid-alt size-4" />
}

interface ComboboxTriggerProps
  extends
    Omit<ComboboxPrimitive.Trigger.Props, 'className'>,
    VariantProps<typeof comboboxTriggerVariants> {
  className?: string
  label?: ReactNode
  startIcon?: ReactNode
  endIcon?: ReactNode
  showClear?: boolean
  showTrigger?: boolean
  loading?: boolean
  wrapperClassName?: string
}

function ComboboxTrigger({
  className,
  size = 'default',
  children,
  label,
  startIcon,
  endIcon,
  showClear = true,
  showTrigger = true,
  disabled = false,
  loading = false,
  wrapperClassName,
  ...props
}: Readonly<ComboboxTriggerProps>) {
  const resolvedEndIcon = resolveEndIcon(loading, showTrigger, endIcon)
  const triggerIconDataProps = loading
    ? {}
    : {
        'data-slot': 'combobox-trigger-icon',
        'data-testid': 'combobox-trigger-icon',
      }

  const resolvedSize = size ?? 'default'

  const sizeStyles = getComboboxSizeStyles(resolvedSize)

  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      data-testid="combobox-trigger"
      disabled={disabled}
      {...props}
      className={cn(
        comboboxTriggerVariants({ size: resolvedSize }),
        'group/combobox',
        label && sizeStyles.multilineHeight,
        'w-full',
        wrapperClassName,
        className,
      )}
    >
      <span className={cn('flex min-w-0 flex-1 items-center', sizeStyles.gap)}>
        {startIcon && (
          <span className="flex shrink-0 items-center justify-center">
            {startIcon}
          </span>
        )}
        {label ? (
          <span className="flex min-w-0 flex-1 flex-col justify-center">
            <span className="text-muted-foreground block w-full min-w-0 truncate text-xs leading-4 font-bold">
              {label}
            </span>
            <span className="block w-full min-w-0 truncate">{children}</span>
          </span>
        ) : (
          children
        )}
      </span>
      <span className="flex shrink-0 items-center">
        {showClear && !disabled && !loading && (
          <ComboboxClear
            disabled={disabled}
            size={resolvedSize}
            className="group-hover/combobox:inline-flex"
          />
        )}
        {resolvedEndIcon && (
          <span className="flex shrink-0 items-center justify-center group-has-data-[slot=combobox-clear]/combobox:group-hover/combobox:hidden">
            <ComboboxPrimitive.Icon
              {...triggerIconDataProps}
              render={
                isValidElement(resolvedEndIcon) ? (
                  resolvedEndIcon
                ) : (
                  <span>{resolvedEndIcon}</span>
                )
              }
            />
          </span>
        )}
      </span>
    </ComboboxPrimitive.Trigger>
  )
}

interface ComboboxClearProps extends ComboboxPrimitive.Clear.Props {
  size?: ComboboxSize
}

function ComboboxClear({
  className,
  render,
  size = 'default',
  ...props
}: Readonly<ComboboxClearProps>) {
  return (
    <ComboboxPrimitive.Clear
      data-slot="combobox-clear"
      data-testid="combobox-clear"
      aria-label="Clear selection"
      render={(renderProps, state) => {
        if (state.disabled || !state.visible)
          return null as unknown as ReactElement
        if (typeof render === 'function') return render(renderProps, state)
        if (isValidElement(render)) return cloneElement(render, renderProps)
        return (
          <button
            type="button"
            {...renderProps}
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              renderProps.onClick?.(e)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                e.preventDefault()
                renderProps.onClick?.(e as never)
              }
            }}
          />
        )
      }}
      {...props}
      className={cn(
        'bg-muted text-muted-foreground hover:bg-destructive-subtle hover:text-destructive-text z-20 hidden items-center justify-center rounded-sm transition-colors active:scale-95',
        size === 'mini' ? 'size-3.5' : 'size-4',
        className,
      )}
    >
      <XIcon
        className={cn(
          'pointer-events-none shrink-0',
          size === 'mini' ? 'size-2.5' : 'size-3',
        )}
      />
    </ComboboxPrimitive.Clear>
  )
}

interface ComboboxInputProps extends Omit<
  ComboboxPrimitive.Input.Props,
  'size'
> {
  variant?: 'default' | 'menu'
  showTrigger?: boolean
  showClear?: boolean
  loading?: boolean
  size?: ComboboxSize
  startIcon?: ReactNode
  endIcon?: ReactNode
  label?: ReactNode
}

function ComboboxInput({
  className,
  children,
  disabled = false,
  loading = false,
  variant = 'default',
  showTrigger = true,
  showClear = variant !== 'menu',
  size = 'default',
  startIcon,
  endIcon,
  label,
  ...props
}: Readonly<ComboboxInputProps>) {
  if (variant === 'menu') {
    const menuStartIcon = startIcon ?? (
      <SearchIcon className="text-muted-foreground size-4 shrink-0" />
    )

    return (
      <div
        data-slot="combobox-search-wrapper"
        data-testid="combobox-search-wrapper"
        className={cn(
          'border-border flex h-10 w-full items-center gap-2 border-b bg-transparent px-3 text-sm outline-none',
          className,
        )}
      >
        {menuStartIcon && (
          <span className="flex shrink-0 items-center justify-center">
            {menuStartIcon}
          </span>
        )}
        <ComboboxPrimitive.Input
          data-slot="combobox-input"
          data-testid="combobox-input"
          disabled={disabled}
          {...props}
          className={cn(
            'placeholder:text-muted-foreground h-full w-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm leading-5 shadow-none ring-0 outline-none',
            'focus:shadow-none focus:ring-0 focus:outline-none focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-50',
          )}
        />
        {showClear && <ComboboxClear disabled={disabled} />}
        {endIcon && (
          <span className="flex shrink-0 items-center justify-center">
            {endIcon}
          </span>
        )}
        {children}
      </div>
    )
  }

  const resolvedSize = size ?? 'default'
  const sizeStyles = getComboboxSizeStyles(resolvedSize)
  const resolvedEndIcon = resolveEndIcon(loading, showTrigger, endIcon)
  const triggerIconDataProps = loading
    ? {}
    : {
        'data-slot': 'combobox-trigger-icon',
        'data-testid': 'combobox-trigger-icon',
      }

  return (
    <ComboboxPrimitive.InputGroup
      render={
        <InputGroup
          size={resolvedSize}
          className={cn(
            comboboxInputGroupVariants(),
            label && sizeStyles.multilineHeight,
            className,
          )}
        />
      }
    >
      {startIcon && (
        <InputGroupAddon align="inline-start">
          <span className="flex shrink-0 items-center justify-center">
            {startIcon}
          </span>
        </InputGroupAddon>
      )}
      {label ? (
        <label className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="text-muted-foreground w-full cursor-text truncate text-xs leading-4 font-bold select-none">
            {label}
          </span>
          <ComboboxPrimitive.Input
            data-slot="combobox-input"
            data-testid="combobox-input"
            disabled={disabled}
            aria-busy={loading || undefined}
            {...props}
            className={cn(
              'placeholder:text-muted-foreground w-full min-w-0 flex-1 border-0 bg-transparent p-0 shadow-none ring-0 outline-none',
              sizeStyles.typography,
              'focus:shadow-none focus:ring-0 focus:outline-none focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
              'aria-invalid:border-0 aria-invalid:shadow-none aria-invalid:ring-0 aria-invalid:outline-none',
              'disabled:cursor-not-allowed',
            )}
          />
        </label>
      ) : (
        <ComboboxPrimitive.Input
          data-slot="combobox-input"
          data-testid="combobox-input"
          disabled={disabled}
          aria-busy={loading || undefined}
          {...props}
          className={cn(
            'placeholder:text-muted-foreground w-full min-w-0 flex-1 border-0 bg-transparent p-0 shadow-none ring-0 outline-none',
            sizeStyles.typography,
            'focus:shadow-none focus:ring-0 focus:outline-none focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
            'aria-invalid:border-0 aria-invalid:shadow-none aria-invalid:ring-0 aria-invalid:outline-none',
            'disabled:cursor-not-allowed',
          )}
        />
      )}
      <InputGroupAddon align="inline-end">
        {showClear && !loading && (
          <ComboboxClear
            disabled={disabled}
            size={resolvedSize}
            className="group-hover/input-group:inline-flex"
          />
        )}
        {showTrigger ? (
          <ComboboxPrimitive.Trigger
            disabled={disabled}
            data-slot="combobox-trigger"
            data-testid="combobox-trigger"
            className="text-mid-alt hover:text-foreground inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors outline-none group-has-data-[slot=combobox-clear]/input-group:group-hover/input-group:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <ComboboxPrimitive.Icon
              {...triggerIconDataProps}
              render={
                isValidElement(resolvedEndIcon) ? (
                  resolvedEndIcon
                ) : (
                  <span>{resolvedEndIcon}</span>
                )
              }
            />
          </ComboboxPrimitive.Trigger>
        ) : (
          resolvedEndIcon && (
            <span className="text-mid-alt inline-flex shrink-0 items-center justify-center group-has-data-[slot=combobox-clear]/input-group:group-hover/input-group:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
              {resolvedEndIcon}
            </span>
          )
        )}
      </InputGroupAddon>
      {children}
    </ComboboxPrimitive.InputGroup>
  )
}

const comboboxContentVariants = cva(
  [
    // Base surface, border & elevation (Identical to Select)
    'border-border bg-card text-foreground relative isolate z-50 rounded-lg border shadow-md duration-100',
    // Dimension bounds & overflow scrolling
    'max-h-(--available-height) w-(--anchor-width) min-w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto',
    // Open & closed transition animations
    'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
    'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
    // Side placement animations
    'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
    'data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2',
    'data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2',
    // Flush padding when in-menu search input is placed inside popup
    'has-data-[slot=combobox-search-wrapper]:p-0',
  ],
  {
    variants: {
      spacing: {
        none: 'p-0',
        '2': 'p-0.5',
        '8': 'p-2',
        '16': 'p-4',
        '24': 'p-6',
      },
    },
    defaultVariants: {
      spacing: '2',
    },
  },
)

interface ComboboxContentContextValue {
  showIndicator?: boolean
}

const ComboboxContentContext = createContext<ComboboxContentContextValue>({
  showIndicator: false,
})

interface ComboboxContentProps
  extends
    ComboboxPrimitive.Popup.Props,
    Pick<
      ComboboxPrimitive.Positioner.Props,
      'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'
    >,
    VariantProps<typeof comboboxContentVariants> {
  showIndicator?: boolean
}

function ComboboxContent({
  className,
  children,
  spacing = '2',
  showIndicator = false,
  side = 'bottom',
  sideOffset = 4,
  align = 'start',
  alignOffset = 0,
  anchor,
  ...props
}: Readonly<ComboboxContentProps>) {
  const contextValue = useMemo(() => ({ showIndicator }), [showIndicator])

  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="isolate z-50"
      >
        <ComboboxContentContext.Provider value={contextValue}>
          <ComboboxPrimitive.Popup
            data-slot="combobox-content"
            data-testid="combobox-content"
            data-chips={!!anchor}
            {...props}
            className={cn(comboboxContentVariants({ spacing }), className)}
          >
            {children}
          </ComboboxPrimitive.Popup>
        </ComboboxContentContext.Provider>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

type ComboboxListProps = ComboboxPrimitive.List.Props

function ComboboxList({ className, ...props }: Readonly<ComboboxListProps>) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      data-testid="combobox-list"
      {...props}
      className={cn('scroll-py-1 p-1 data-empty:p-0', className)}
    />
  )
}

const comboboxItemVariants = cva(
  [
    // Base layout, typography & outline (Identical to Select)
    'relative flex w-full min-w-0 cursor-default items-center rounded-md text-sm leading-5 transition-colors outline-none select-none',
    // Interactive hover & active state (dual-binding)
    'hover:bg-accent data-hover:bg-accent',
    'active:bg-accent-2 data-active:bg-accent-2',
    // Focus state (dual-binding: native :focus-visible + Storybook data-focus)
    'focus-visible:outline-ring-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
    'data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
    'data-[focus=true]:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
    // Base UI selection
    'data-selected:bg-accent-2',
    // Disabled state
    'data-disabled:pointer-events-none data-disabled:opacity-50',
    // Child icon sizing
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      size: {
        default: 'min-h-8 gap-2 px-2 py-1.5',
        large: 'min-h-9 gap-3 px-3 py-2',
      },
      variant: {
        default: 'text-foreground',
        destructive: [
          // Destructive text color
          'text-destructive-text',
          // Destructive hover & active (dual-binding)
          'hover:bg-destructive-subtle data-hover:bg-destructive-subtle',
          'active:bg-destructive-subtle data-active:bg-destructive-subtle',
          // Destructive selected
          'data-selected:bg-destructive-subtle',
        ],
      },
    },
    defaultVariants: {
      size: 'default',
      variant: 'default',
    },
  },
)

interface ComboboxItemProps
  extends
    ComboboxPrimitive.Item.Props,
    VariantProps<typeof comboboxItemVariants> {
  id?: string
  startIcon?: ReactNode
  endIcon?: ReactNode
  showIndicator?: boolean
  'data-creatable'?: boolean | string
}

function ComboboxItem({
  className,
  children,
  size = 'default',
  variant = 'default',
  startIcon,
  endIcon,
  showIndicator: showIndicatorProp,
  value,
  'data-creatable': dataCreatable,
  ...props
}: Readonly<ComboboxItemProps>) {
  const { hasItems } = useContext(ComboboxInternalContext)
  const { showIndicator: contextShowIndicator } = useContext(
    ComboboxContentContext,
  )
  const effectiveShowIndicator =
    (showIndicatorProp ?? contextShowIndicator ?? false) && !endIcon
  const filteredItems = ComboboxPrimitive.useFilteredItems()

  let resolvedValue = value
  if (resolvedValue === undefined && typeof children === 'string') {
    resolvedValue = children
  }

  const isCreatable = Boolean(dataCreatable)

  if (
    !isCreatable &&
    hasItems &&
    filteredItems !== undefined &&
    !isValueInFilteredItems(resolvedValue, filteredItems)
  ) {
    return null
  }

  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      data-testid="combobox-item"
      data-creatable={dataCreatable}
      value={resolvedValue}
      {...props}
      className={cn(
        comboboxItemVariants({ size, variant }),
        effectiveShowIndicator && (size === 'large' ? 'pr-9' : 'pr-8'),
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap">
        {startIcon && (
          <span className="flex shrink-0 items-center justify-center">
            {startIcon}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {endIcon && (
          <span className="text-muted-foreground flex shrink-0 items-center justify-end text-xs">
            {endIcon}
          </span>
        )}
      </span>
      {effectiveShowIndicator && (
        <ComboboxPrimitive.ItemIndicator
          data-slot="combobox-item-indicator"
          data-testid="combobox-item-indicator"
          render={
            <span
              className={cn(
                'pointer-events-none absolute flex size-4 items-center justify-center',
                size === 'large' ? 'right-3' : 'right-2',
              )}
            />
          }
        >
          <CheckIcon className="text-muted-foreground size-4" />
        </ComboboxPrimitive.ItemIndicator>
      )}
    </ComboboxPrimitive.Item>
  )
}

interface ComboboxLabelProps extends ComboboxPrimitive.GroupLabel.Props {
  size?: 'small' | 'default'
  indented?: boolean
}

function ComboboxLabel({
  className,
  size = 'small',
  indented = false,
  ...props
}: Readonly<ComboboxLabelProps>) {
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-label"
      data-testid="combobox-label"
      {...props}
      className={cn(
        'text-muted-foreground block truncate select-none',
        size === 'default' && [
          'py-2 text-sm leading-5 font-semibold',
          indented ? 'pr-3 pl-10' : 'px-3',
        ],
        size === 'small' && [
          'py-1.5 text-xs leading-4 font-medium',
          indented ? 'pr-2 pl-10' : 'px-2',
        ],
        className,
      )}
    />
  )
}

type ComboboxCollectionProps = ComboboxPrimitive.Collection.Props

function ComboboxCollection({ ...props }: Readonly<ComboboxCollectionProps>) {
  return (
    <ComboboxPrimitive.Collection
      data-slot="combobox-collection"
      data-testid="combobox-collection"
      {...props}
    />
  )
}

type ComboboxEmptyProps = ComboboxPrimitive.Empty.Props

function ComboboxEmpty({ className, ...props }: Readonly<ComboboxEmptyProps>) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      data-testid="combobox-empty"
      aria-live="polite"
      {...props}
      className={cn(
        'text-muted-foreground flex w-full items-center justify-center px-3 py-2 text-center text-sm wrap-break-word whitespace-normal empty:hidden',
        className,
      )}
    />
  )
}

type ComboboxSeparatorProps = ComboboxPrimitive.Separator.Props

function ComboboxSeparator({
  className,
  ...props
}: Readonly<ComboboxSeparatorProps>) {
  return (
    <ComboboxPrimitive.Separator
      data-slot="combobox-separator"
      data-testid="combobox-separator"
      {...props}
      className={cn('bg-border pointer-events-none -mx-1 my-1 h-px', className)}
    />
  )
}

type ComboboxStatusProps = ComboboxPrimitive.Status.Props

function ComboboxStatus({
  className,
  ...props
}: Readonly<ComboboxStatusProps>) {
  return (
    <ComboboxPrimitive.Status
      data-slot="combobox-status"
      data-testid="combobox-status"
      {...props}
      className={cn('sr-only', className)}
    />
  )
}

interface ComboboxVirtualListProps<T = unknown> extends Omit<
  ComponentProps<'div'>,
  'children'
> {
  items?: readonly T[]
  estimateSize?: number
  overscan?: number
  children: (item: T, index: number) => ReactNode
}

function ComboboxVirtualList<T = unknown>({
  items: itemsProp,
  estimateSize = 36,
  overscan = 5,
  children,
  className,
  ...props
}: Readonly<ComboboxVirtualListProps<T>>) {
  const filteredItems = ComboboxPrimitive.useFilteredItems() as
    readonly T[] | undefined
  const items: readonly T[] = itemsProp ?? filteredItems ?? []
  const parentRef = useRef<HTMLDivElement | null>(null)

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize,
    overscan,
  })

  return (
    <ComboboxPrimitive.List
      ref={parentRef}
      data-slot="combobox-virtual-list"
      data-testid="combobox-virtual-list"
      {...props}
      className={cn('max-h-60 w-full overflow-y-auto p-1', className)}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.index}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              transform: `translateY(${virtualRow.start}px)`,
            }}
          >
            {children(items[virtualRow.index], virtualRow.index)}
          </div>
        ))}
      </div>
    </ComboboxPrimitive.List>
  )
}

interface ComboboxChipsProps extends ComponentPropsWithRef<
  typeof ComboboxPrimitive.Chips
> {
  size?: ComboboxSize
  label?: ReactNode
  startIcon?: ReactNode
  endIcon?: ReactNode
  loading?: boolean
  showTrigger?: boolean
  showClear?: boolean
  disabled?: boolean
}

function ComboboxChips({
  className,
  children,
  size = 'default',
  label,
  startIcon,
  endIcon,
  loading = false,
  showTrigger = true,
  showClear = true,
  disabled = false,
  'aria-label': ariaLabel,
  ref,
  ...props
}: Readonly<ComboboxChipsProps>) {
  const labelId = useId()
  const resolvedSize = size ?? 'default'
  const sizeStyles = getComboboxSizeStyles(resolvedSize)
  const resolvedEndIcon = resolveEndIcon(loading, showTrigger, endIcon)
  const triggerIconDataProps = loading
    ? {}
    : {
        'data-slot': 'combobox-trigger-icon',
        'data-testid': 'combobox-trigger-icon',
      }

  return (
    <ComboboxPrimitive.InputGroup
      render={
        <InputGroup
          ref={ref}
          size={resolvedSize}
          className={cn(
            comboboxInputGroupVariants(),
            sizeStyles.chipsVerticalPadding,
            sizeStyles.height,
            sizeStyles.minHeight,
            'has-data-[slot=combobox-chip]:h-auto',
            label && sizeStyles.multilineHeight,
            label && 'h-auto',
            loading && '**:data-[slot=combobox-chip-remove]:hidden',
            className,
          )}
        />
      }
    >
      {startIcon && (
        <InputGroupAddon align="inline-start">
          <span className="flex shrink-0 items-center justify-center">
            {startIcon}
          </span>
        </InputGroupAddon>
      )}
      {label ? (
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <span
            id={labelId}
            className="text-muted-foreground w-full truncate text-xs leading-4 font-bold select-none"
          >
            {label}
          </span>
          <ComboboxPrimitive.Chips
            data-slot="combobox-chips"
            data-testid="combobox-chips"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel ? undefined : labelId}
            {...props}
            className="flex min-w-0 flex-wrap items-center gap-1.5 *:data-[slot=combobox-value]:contents"
          >
            {children}
          </ComboboxPrimitive.Chips>
        </div>
      ) : (
        <ComboboxPrimitive.Chips
          data-slot="combobox-chips"
          data-testid="combobox-chips"
          aria-label={ariaLabel}
          {...props}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 *:data-[slot=combobox-value]:contents"
        >
          {children}
        </ComboboxPrimitive.Chips>
      )}
      <InputGroupAddon align="inline-end">
        {showClear && !loading && (
          <ComboboxClear
            disabled={disabled}
            size={resolvedSize}
            className="group-hover/input-group:inline-flex"
          />
        )}
        {showTrigger ? (
          <ComboboxPrimitive.Trigger
            disabled={disabled}
            data-slot="combobox-trigger"
            data-testid="combobox-trigger"
            className="text-mid-alt hover:text-foreground inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors outline-none group-has-data-[slot=combobox-clear]/input-group:group-hover/input-group:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <ComboboxPrimitive.Icon
              {...triggerIconDataProps}
              render={
                isValidElement(resolvedEndIcon) ? (
                  resolvedEndIcon
                ) : (
                  <span>{resolvedEndIcon}</span>
                )
              }
            />
          </ComboboxPrimitive.Trigger>
        ) : (
          resolvedEndIcon && (
            <span className="text-mid-alt inline-flex shrink-0 items-center justify-center group-has-data-[slot=combobox-clear]/input-group:group-hover/input-group:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
              {resolvedEndIcon}
            </span>
          )
        )}
      </InputGroupAddon>
    </ComboboxPrimitive.InputGroup>
  )
}

interface ComboboxChipProps extends ComboboxPrimitive.Chip.Props {
  showRemove?: boolean
  disabled?: boolean
  size?: ComboboxSize
}

function ComboboxChip({
  className,
  children,
  showRemove = true,
  disabled = false,
  size = 'default',
  ...props
}: Readonly<ComboboxChipProps>) {
  const sizeStyles = getComboboxSizeStyles(size)

  return (
    <ComboboxPrimitive.Chip
      data-slot="combobox-chip"
      data-testid="combobox-chip"
      aria-disabled={disabled || undefined}
      {...props}
      className={cn(
        'bg-muted text-foreground flex max-w-full min-w-0 items-center justify-center gap-1 rounded-md font-medium whitespace-nowrap has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-1',
        sizeStyles.chipHeight,
        sizeStyles.chipPadding,
        sizeStyles.chipTypography,
        className,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
      {showRemove && (
        <ComboboxPrimitive.ChipRemove
          render={
            <Button variant="tertiary" size="icon-mini" disabled={disabled} />
          }
          className="-mr-0.5 size-4 shrink-0 rounded-xs p-0 opacity-50 hover:bg-transparent hover:opacity-100"
          data-slot="combobox-chip-remove"
          data-testid="combobox-chip-remove"
        >
          <XIcon className="pointer-events-none size-3" />
        </ComboboxPrimitive.ChipRemove>
      )}
    </ComboboxPrimitive.Chip>
  )
}

interface ComboboxChipsInputProps extends Omit<
  ComboboxPrimitive.Input.Props,
  'size'
> {
  size?: ComboboxSize
}

function ComboboxChipsInput({
  className,
  disabled,
  size = 'default',
  ...props
}: Readonly<ComboboxChipsInputProps>) {
  const sizeStyles = getComboboxSizeStyles(size)

  return (
    <ComboboxPrimitive.Input
      data-slot="combobox-chip-input"
      data-testid="combobox-chip-input"
      disabled={disabled}
      {...props}
      className={cn(
        'placeholder:text-muted-foreground min-w-16 flex-1 border-0 bg-transparent p-0 shadow-none ring-0 outline-none',
        sizeStyles.typography,
        'focus:shadow-none focus:ring-0 focus:outline-none focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  )
}

function useComboboxAnchor() {
  return useRef<HTMLDivElement | null>(null)
}

interface ComboboxItemOption<T = string> {
  value: T
  label?: ReactNode
  disabled?: boolean
  variant?: 'default' | 'destructive'
  size?: 'default' | 'large'
  startIcon?: ReactNode
  endIcon?: ReactNode
  [key: string]: unknown
}

interface ComboboxGroupOption<T = string> {
  label?: ReactNode
  size?: 'small' | 'default'
  indented?: boolean
  items: (T | ComboboxItemOption<T>)[]
}

type ComboboxSearchProps = ComboboxInputProps

function ComboboxSearch({
  variant = 'menu',
  showClear = false,
  ...props
}: Readonly<ComboboxSearchProps>) {
  return <ComboboxInput variant={variant} showClear={showClear} {...props} />
}

const useFilteredItems = ComboboxPrimitive.useFilteredItems

// --- Components ---
export {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxClear,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSearch,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
  ComboboxValue,
  ComboboxVirtualList,
}

// --- Hooks ---
export { useComboboxAnchor, useFilteredItems }

// --- Variants ---
export {
  comboboxContentVariants,
  comboboxInputGroupVariants,
  comboboxItemVariants,
  comboboxTriggerVariants,
}

// --- Types ---
export type {
  ComboboxChipProps,
  ComboboxChipsInputProps,
  ComboboxChipsProps,
  ComboboxClearProps,
  ComboboxCollectionProps,
  ComboboxContentProps,
  ComboboxEmptyProps,
  ComboboxGroupOption,
  ComboboxGroupProps,
  ComboboxInputProps,
  ComboboxItemOption,
  ComboboxItemProps,
  ComboboxLabelProps,
  ComboboxListProps,
  ComboboxProps,
  ComboboxSearchProps,
  ComboboxSeparatorProps,
  ComboboxSize,
  ComboboxStatusProps,
  ComboboxTriggerProps,
  ComboboxValueProps,
  ComboboxVirtualListProps,
}

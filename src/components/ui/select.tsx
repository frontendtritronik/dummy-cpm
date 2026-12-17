import { Select as SelectPrimitive } from '@base-ui/react/select'
import { cva, type VariantProps } from 'class-variance-authority'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { createContext, isValidElement, useContext, useMemo } from 'react'

import { cn } from '@/lib/utils'

type SelectProps<Value = unknown> = SelectPrimitive.Root.Props<Value>

const Select = SelectPrimitive.Root

type SelectGroupProps = SelectPrimitive.Group.Props

function SelectGroup({ className, ...props }: Readonly<SelectGroupProps>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      data-testid="select-group"
      {...props}
      className={cn('scroll-my-1', className)}
    />
  )
}

type SelectValueProps = SelectPrimitive.Value.Props

function SelectValue({ className, ...props }: Readonly<SelectValueProps>) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      data-testid="select-value"
      {...props}
      className={cn('flex flex-1', className)}
    />
  )
}

const selectTriggerVariants = cva(
  [
    // Base layout, dimensions & typography
    'flex w-fit items-center justify-between rounded-lg border whitespace-nowrap shadow-xs transition-colors outline-none select-none',
    // Surface & border colors
    'bg-background border-border text-foreground',
    // Placeholder text color
    'data-placeholder:text-muted-foreground',
    // Keep the ring while open or for keyboard focus; pointer dismissal can leave the trigger focused.
    'focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring-primary',
    'data-focus:border-ring data-[focus=true]:border-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid data-[focus=true]:outline-ring-primary',
    'data-popup-open:border-ring data-popup-open:outline-2 data-popup-open:outline-offset-1 data-popup-open:outline-solid data-popup-open:outline-ring-primary',
    'aria-expanded:border-ring aria-expanded:outline-2 aria-expanded:outline-offset-1 aria-expanded:outline-solid aria-expanded:outline-ring-primary',
    // Invalid / Error state
    'aria-invalid:border-destructive-border aria-invalid:shadow-none',
    'aria-invalid:focus-visible:border-destructive-border aria-invalid:focus-visible:outline-2 aria-invalid:focus-visible:outline-offset-1 aria-invalid:focus-visible:outline-solid aria-invalid:focus-visible:outline-ring-error',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid aria-invalid:data-focus:outline-ring-error aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid aria-invalid:data-[focus=true]:outline-ring-error',
    'aria-invalid:data-popup-open:border-destructive-border aria-invalid:data-popup-open:outline-2 aria-invalid:data-popup-open:outline-offset-1 aria-invalid:data-popup-open:outline-solid aria-invalid:data-popup-open:outline-ring-error',
    'aria-invalid:aria-expanded:border-destructive-border aria-invalid:aria-expanded:outline-2 aria-invalid:aria-expanded:outline-offset-1 aria-invalid:aria-expanded:outline-solid aria-invalid:aria-expanded:outline-ring-error',
    // Disabled state
    'disabled:bg-mute-input data-disabled:bg-mute-input disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
    // Child value slot layout
    '*:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5',
    // Child icon sizing
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      size: {
        mini: 'h-6 gap-1 px-2 py-1 text-xs leading-4 tracking-[0.0042em]',
        small: 'h-8 gap-1.5 px-3 py-2 text-sm leading-5 tracking-[0.0018em]',
        default: 'h-10 gap-2 px-4 py-3 text-base leading-6',
        large: 'h-12 gap-3 px-5 py-4 text-lg leading-7',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
)

const triggerInnerGapMap = {
  mini: 'gap-1',
  small: 'gap-1.5',
  default: 'gap-2',
  large: 'gap-3',
} as const

const multilineHeightMap = {
  mini: 'h-12',
  small: 'h-14',
  default: 'h-16',
  large: 'h-16',
} as const

interface SelectTriggerProps
  extends
    Omit<SelectPrimitive.Trigger.Props, 'className'>,
    VariantProps<typeof selectTriggerVariants> {
  className?: string
  label?: ReactNode
  startIcon?: ReactNode
  endIcon?: ReactNode
  clearable?: boolean
  onClear?: () => void
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  label,
  startIcon,
  endIcon,
  clearable = false,
  onClear,
  ...props
}: Readonly<SelectTriggerProps>) {
  const resolvedEndIcon = endIcon ?? (
    <ChevronDownIcon className="text-mid-alt size-4" />
  )

  const resolvedSize = size ?? 'default'

  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-testid="select-trigger"
      nativeButton={!clearable}
      render={(triggerProps, state) => {
        const hasValue = !state.placeholder && state.value != null
        const isDisabled = Boolean(state.disabled)

        const handleClear = (e: MouseEvent<HTMLButtonElement>) => {
          e.stopPropagation()
          e.preventDefault()
          onClear?.()
        }

        const TriggerElement = clearable ? 'div' : 'button'

        return (
          <TriggerElement {...triggerProps}>
            <span
              className={cn(
                'flex min-w-0 flex-1 items-center',
                triggerInnerGapMap[resolvedSize],
              )}
            >
              {startIcon && (
                <span className="flex shrink-0 items-center justify-center">
                  {startIcon}
                </span>
              )}
              {label ? (
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <span className="text-muted-foreground line-clamp-1 text-xs leading-4 font-bold">
                    {label}
                  </span>
                  {children}
                </span>
              ) : (
                children
              )}
            </span>
            <span className="flex shrink-0 items-center">
              {clearable && hasValue && !isDisabled && (
                <button
                  type="button"
                  data-slot="select-clear"
                  data-testid="select-clear"
                  aria-label="Clear selection"
                  onClick={handleClear}
                  className={cn(
                    'bg-muted text-muted-foreground hover:bg-destructive-subtle hover:text-destructive-text focus-visible:outline-ring-primary z-20 hidden cursor-pointer items-center justify-center rounded-sm transition-colors outline-none group-hover/select:inline-flex focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid active:scale-95',
                    resolvedSize === 'mini' ? 'size-3.5' : 'size-4',
                  )}
                >
                  <XIcon
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none shrink-0',
                      resolvedSize === 'mini' ? 'size-2.5' : 'size-3',
                    )}
                  />
                </button>
              )}
              {resolvedEndIcon && (
                <span
                  className={cn(
                    'flex shrink-0 items-center justify-center',
                    clearable &&
                      hasValue &&
                      !isDisabled &&
                      'group-hover/select:hidden',
                  )}
                >
                  <SelectPrimitive.Icon
                    data-slot="select-icon"
                    data-testid="select-icon"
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
          </TriggerElement>
        )
      }}
      {...props}
      className={cn(
        selectTriggerVariants({ size: resolvedSize }),
        'group/select',
        label && multilineHeightMap[resolvedSize],
        className,
      )}
    />
  )
}

const selectContentVariants = cva(
  [
    // Base surface, border & elevation
    'border-border bg-card text-foreground relative isolate z-50 rounded-lg border shadow-md duration-100',
    // Dimension bounds & overflow scrolling
    'max-h-(--available-height) w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto',
    // Open & closed transition animations
    'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
    'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
    // Side placement animations
    'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
    'data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2',
    'data-[side=inline-start]:slide-in-from-right-2 data-[side=inline-end]:slide-in-from-left-2',
    // Trigger alignment override
    'data-[align-trigger=true]:animate-none',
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

interface SelectContentContextValue {
  showIndicator?: boolean
}

const SelectContentContext = createContext<SelectContentContextValue>({
  showIndicator: false,
})

interface SelectContentProps
  extends
    SelectPrimitive.Popup.Props,
    Pick<
      SelectPrimitive.Positioner.Props,
      'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
    > {
  spacing?: 'none' | '2' | '8' | '16' | '24'
  showIndicator?: boolean
}

function SelectContent({
  className,
  children,
  spacing = '2',
  showIndicator = false,
  side = 'bottom',
  sideOffset = 4,
  align = 'start',
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: Readonly<SelectContentProps>) {
  const contextValue = useMemo(() => ({ showIndicator }), [showIndicator])

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectContentContext.Provider value={contextValue}>
          <SelectPrimitive.Popup
            data-slot="select-content"
            data-testid="select-content"
            data-align-trigger={alignItemWithTrigger}
            {...props}
            className={cn(selectContentVariants({ spacing }), className)}
          >
            <SelectScrollUpButton />
            <SelectPrimitive.List>{children}</SelectPrimitive.List>
            <SelectScrollDownButton />
          </SelectPrimitive.Popup>
        </SelectContentContext.Provider>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

interface SelectLabelProps extends SelectPrimitive.GroupLabel.Props {
  size?: 'small' | 'default'
  indented?: boolean
}

function SelectLabel({
  className,
  size = 'small',
  indented = false,
  ...props
}: Readonly<SelectLabelProps>) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      data-testid="select-label"
      {...props}
      className={cn(
        'text-muted-foreground select-none',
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

const selectItemVariants = cva(
  [
    // Base layout, typography & outline
    'relative flex w-full cursor-default items-center rounded-md text-sm leading-5 outline-none transition-colors select-none',
    // Interactive hover & active state (dual-binding)
    'hover:bg-accent data-hover:bg-accent',
    'active:bg-accent-2 data-active:bg-accent-2',
    // Focus state (dual-binding: native :focus-visible + Storybook data-focus)
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring-primary',
    'data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring-primary',
    'data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid data-[focus=true]:outline-ring-primary',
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

interface SelectItemProps
  extends SelectPrimitive.Item.Props, VariantProps<typeof selectItemVariants> {
  id?: string
  startIcon?: ReactNode
  endIcon?: ReactNode
  description?: ReactNode
  showIndicator?: boolean
}

function SelectItem({
  className,
  children,
  size = 'default',
  variant = 'default',
  startIcon,
  endIcon,
  description,
  showIndicator: showIndicatorProp,
  ...props
}: Readonly<SelectItemProps>) {
  const { showIndicator: contextShowIndicator } =
    useContext(SelectContentContext)
  const effectiveShowIndicator =
    (showIndicatorProp ?? contextShowIndicator ?? false) && !endIcon

  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      data-testid="select-item"
      {...props}
      className={cn(
        selectItemVariants({ size, variant }),
        effectiveShowIndicator && (size === 'large' ? 'pr-9' : 'pr-8'),
        className,
      )}
    >
      <SelectPrimitive.ItemText
        data-slot="select-item-text"
        data-testid="select-item-text"
        className="flex flex-1 items-center gap-2 whitespace-nowrap"
      >
        {startIcon && (
          <span className="flex shrink-0 items-center justify-center">
            {startIcon}
          </span>
        )}
        {description ? (
          <span className="flex flex-1 flex-col items-start leading-tight">
            <span
              className="truncate"
              title={typeof children === 'string' ? children : undefined}
            >
              {children}
            </span>
            <span
              className={cn(
                'text-xs leading-4',
                variant === 'destructive'
                  ? 'text-destructive-text'
                  : 'text-muted-foreground',
              )}
            >
              {description}
            </span>
          </span>
        ) : (
          <span
            className="flex-1 truncate"
            title={typeof children === 'string' ? children : undefined}
          >
            {children}
          </span>
        )}
        {endIcon && (
          <span className="text-muted-foreground flex shrink-0 items-center justify-end text-xs">
            {endIcon}
          </span>
        )}
      </SelectPrimitive.ItemText>
      {effectiveShowIndicator && (
        <SelectPrimitive.ItemIndicator
          data-slot="select-item-indicator"
          data-testid="select-item-indicator"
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
        </SelectPrimitive.ItemIndicator>
      )}
    </SelectPrimitive.Item>
  )
}

type SelectSeparatorProps = SelectPrimitive.Separator.Props

function SelectSeparator({
  className,
  ...props
}: Readonly<SelectSeparatorProps>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      data-testid="select-separator"
      {...props}
      className={cn('bg-border pointer-events-none -mx-1 my-1 h-px', className)}
    />
  )
}

type SelectScrollUpButtonProps = SelectPrimitive.ScrollUpArrow.Props

function SelectScrollUpButton({
  className,
  ...props
}: Readonly<SelectScrollUpButtonProps>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      aria-label="Scroll up"
      data-testid="select-scroll-up-button"
      {...props}
      className={cn(
        "bg-card text-foreground sticky top-0 z-10 flex w-full cursor-default items-center justify-center py-1 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      <ChevronUpIcon aria-hidden="true" className="size-4" />
    </SelectPrimitive.ScrollUpArrow>
  )
}

type SelectScrollDownButtonProps = SelectPrimitive.ScrollDownArrow.Props

function SelectScrollDownButton({
  className,
  ...props
}: Readonly<SelectScrollDownButtonProps>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      aria-label="Scroll down"
      data-testid="select-scroll-down-button"
      {...props}
      className={cn(
        "bg-card text-foreground sticky bottom-0 z-10 flex w-full cursor-default items-center justify-center py-1 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      <ChevronDownIcon aria-hidden="true" className="size-4" />
    </SelectPrimitive.ScrollDownArrow>
  )
}

interface SelectItemOption {
  value: string
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  variant?: 'default' | 'destructive'
  size?: 'default' | 'large'
  startIcon?: ReactNode
  endIcon?: ReactNode
  className?: string
}

interface SelectGroupOption {
  label?: ReactNode
  size?: 'small' | 'default'
  indented?: boolean
  items: SelectItemOption[]
}

// --- Components ---
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}

// --- Variants ---
export { selectContentVariants, selectItemVariants, selectTriggerVariants }

// --- Contexts ---
export { SelectContentContext }

// --- Types ---
export type {
  SelectContentProps,
  SelectGroupOption,
  SelectGroupProps,
  SelectItemOption,
  SelectItemProps,
  SelectLabelProps,
  SelectProps,
  SelectScrollDownButtonProps,
  SelectScrollUpButtonProps,
  SelectSeparatorProps,
  SelectTriggerProps,
  SelectValueProps,
}

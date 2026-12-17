import { Switch as SwitchPrimitive } from '@base-ui/react/switch'
import { cva, type VariantProps } from 'class-variance-authority'
import type {
  ComponentProps,
  ComponentPropsWithRef,
  ReactNode,
  Ref,
} from 'react'
import { createContext, useContext, useId, useMemo } from 'react'

import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

type SwitchGroupContextValue = {
  disabled?: boolean
  variant?: 'box' | 'default'
  placement?: 'start' | 'end'
}

const SwitchGroupContext = createContext<SwitchGroupContextValue>({
  disabled: false,
  variant: 'box',
  placement: 'start',
})

interface SwitchProps extends SwitchPrimitive.Root.Props {
  size?: 'default' | 'small'
}

function Switch({
  className,
  size = 'default',
  disabled,
  ...props
}: Readonly<SwitchProps>) {
  const groupContext = useContext(SwitchGroupContext)
  const isDisabled = Boolean(disabled || groupContext.disabled)

  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-testid="switch"
      data-size={size}
      disabled={isDisabled}
      {...props}

      className={cn(
        'peer group/switch relative inline-flex shrink-0 items-center rounded-full p-px shadow-xs transition-colors outline-none after:absolute after:-inset-x-3 after:-inset-y-2',
        // Base / Unchecked state
        'bg-accent-2',
        // Checked state
        'data-checked:bg-primary',
        // Checked-Disabled state token (Issue #67)
        'data-checked:data-disabled:bg-muted-primary data-checked:disabled:bg-muted-primary',
        // Focus state (dual-binding native outline)
        'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
        'data-focus:outline-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        'data-checked:focus-visible:outline-ring-primary data-checked:data-focus:outline-ring-primary',
        // Error state (aria-invalid)
        'aria-invalid:focus-visible:outline-ring-error aria-invalid:data-focus:outline-ring-error',
        'aria-invalid:data-checked:focus-visible:outline-ring-error aria-invalid:data-checked:data-focus:outline-ring-error',
        // Disabled state
        'disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50',
        'disabled:focus-visible:outline-none data-disabled:focus-visible:outline-none disabled:data-focus:outline-none data-disabled:data-focus:outline-none',
        // Sizes
        'data-[size=default]:h-4.5 data-[size=default]:w-8 data-[size=small]:h-3.5 data-[size=small]:w-6',
        className,
      )}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        data-testid="switch-thumb"
        className="bg-background pointer-events-none block rounded-full shadow-xs transition-transform group-data-[size=default]/switch:size-4 group-data-[size=small]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-[calc(100%-2px)] group-data-[size=small]/switch:data-checked:translate-x-[calc(100%-2px)] group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=small]/switch:data-unchecked:translate-x-0"
      />
    </SwitchPrimitive.Root>
  )
}

interface SwitchGroupProps extends ComponentProps<'div'> {
  disabled?: boolean
  variant?: 'box' | 'default'
  placement?: 'start' | 'end'
}

function SwitchGroup({
  className,
  disabled = false,
  variant = 'box',
  placement = 'start',
  children,
  ...props
}: Readonly<SwitchGroupProps>) {
  const contextValue = useMemo(
    () => ({ disabled: Boolean(disabled), variant, placement }),
    [disabled, variant, placement],
  )

  return (
    <div
      data-slot="switch-group"
      data-testid="switch-group"
      data-disabled={disabled ? '' : undefined}
      {...props}

      className={cn('grid gap-2', className)}
    >
      <SwitchGroupContext.Provider value={contextValue}>
        {children}
      </SwitchGroupContext.Provider>
    </div>
  )
}

const switchGroupItemVariants = cva(
  'group/switch-group-item flex w-full cursor-pointer items-start gap-2 text-sm transition-colors select-none has-disabled:cursor-not-allowed has-data-disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        box: 'border-border bg-card rounded-lg border p-2.5 shadow-xs',
        default: 'border-transparent bg-transparent p-0 shadow-none',
      },
      placement: {
        start: '',
        end: 'justify-between',
      },
    },
    defaultVariants: {
      variant: 'box',
      placement: 'start',
    },
  },
)

type SwitchGroupItemSlotProps = {
  card?: ComponentPropsWithRef<'label'>
  switch?: ComponentPropsWithRef<typeof Switch>
  content?: ComponentPropsWithRef<'span'>
  title?: ComponentPropsWithRef<'span'>
  description?: ComponentPropsWithRef<'span'>
}

interface SwitchGroupItemProps
  extends
    Omit<SwitchProps, 'children' | 'title'>,
    VariantProps<typeof switchGroupItemVariants> {
  title?: ReactNode
  children?: ReactNode
  description?: ReactNode
  placement?: 'start' | 'end'
  slotProps?: SwitchGroupItemSlotProps
  ref?: Ref<HTMLLabelElement>
}

function SwitchGroupItem({
  className,
  title,
  children,
  description,
  variant,
  placement,
  disabled,
  slotProps,
  ref,
  ...props
}: Readonly<SwitchGroupItemProps>) {
  const generatedId = useId()
  const switchId = props.id || generatedId
  const resolvedTitle = slotProps?.title?.children ?? title ?? children
  const resolvedDesc = slotProps?.description?.children ?? description
  const groupContext = useContext(SwitchGroupContext)
  const isDisabled = Boolean(disabled || groupContext.disabled)
  const resolvedVariant = variant ?? groupContext.variant
  const resolvedPlacement = placement ?? groupContext.placement

  const {
    card: cardProps,
    switch: switchProps,
    content: contentProps,
    title: titleProps,
    description: descriptionProps,
  } = slotProps || {}

  const isInvalid =
    props['aria-invalid'] === true || props['aria-invalid'] === 'true'

  const switchElement = (
    <Switch
      {...mergeProps(
        {
          id: switchId,
          disabled: isDisabled,
        },
        props,
        switchProps,
      )}
    />
  )

  const content = (
    <span
      {...mergeProps(
        {
          className:
            'flex min-w-0 flex-1 flex-col gap-0.5 group-has-disabled/switch-group-item:opacity-50 group-has-data-disabled/switch-group-item:opacity-50',
        },
        contentProps,
      )}
    >
      <span
        data-slot="switch-group-title"
        data-testid="switch-group-title"
        {...mergeProps(
          {
            className: cn(
              'text-foreground group-has-aria-invalid/switch-group-item:text-error-foreground text-sm leading-5 font-medium',
              isInvalid && 'text-error-foreground',
            ),
            children: resolvedTitle,
          },
          titleProps,
        )}
      />
      {resolvedDesc != null && (
        <span
          data-slot="switch-group-description"
          data-testid="switch-group-description"
          {...mergeProps(
            {
              className: 'text-muted-foreground text-sm leading-5',
              children: resolvedDesc,
            },
            descriptionProps,
          )}
        />
      )}
    </span>
  )

  return (
    <label
      ref={ref}
      data-slot="switch-group-item"
      data-testid="switch-group-item"
      data-disabled={isDisabled ? '' : undefined}
      htmlFor={switchId}
      {...cardProps}

      className={cn(
        switchGroupItemVariants({
          variant: resolvedVariant,
          placement: resolvedPlacement,
        }),
        className,
        cardProps?.className,
      )}
    >
      {resolvedPlacement === 'end' ? (
        <>
          {content}
          {switchElement}
        </>
      ) : (
        <>
          {switchElement}
          {content}
        </>
      )}
    </label>
  )
}

// --- Components ---
export { Switch, SwitchGroup, SwitchGroupItem }

// --- Variants ---
export { switchGroupItemVariants }

// --- Types ---
export type {
  SwitchGroupContextValue,
  SwitchGroupItemProps,
  SwitchGroupItemSlotProps,
  SwitchGroupProps,
  SwitchProps,
}

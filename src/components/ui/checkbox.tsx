import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox'
import { CheckboxGroup as CheckboxGroupPrimitive } from '@base-ui/react/checkbox-group'
import { cva, type VariantProps } from 'class-variance-authority'
import { CheckIcon, MinusIcon } from 'lucide-react'
import type { ComponentPropsWithRef, ReactNode, Ref } from 'react'
import { createContext, useContext, useMemo } from 'react'

import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

type CheckboxGroupContextValue = {
  disabled?: boolean
  variant?: 'box' | 'default'
  placement?: 'start' | 'end'
}

const CheckboxGroupContext = createContext<CheckboxGroupContextValue>({
  disabled: false,
  variant: 'box',
  placement: 'start',
})

type CheckboxProps = CheckboxPrimitive.Root.Props

function Checkbox({ className, disabled, ...props }: Readonly<CheckboxProps>) {
  const groupContext = useContext(CheckboxGroupContext)
  const isDisabled = Boolean(disabled || groupContext.disabled)

  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      data-testid="checkbox"
      {...props}
      disabled={isDisabled}

      className={cn(
        // Base layout, surface & selection states
        'group/checkbox peer relative flex size-4 shrink-0 items-center justify-center rounded-sm border shadow-xs transition-colors outline-none',
        'border-border bg-input',
        'data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:text-background',
        'data-checked:border-primary data-checked:bg-primary data-checked:text-background',
        // Error states
        'aria-invalid:border-destructive',
        'aria-invalid:data-indeterminate:border-destructive aria-invalid:data-indeterminate:bg-destructive',
        'aria-invalid:data-checked:border-destructive aria-invalid:data-checked:bg-destructive',
        // Disabled states
        'data-disabled:bg-mute-input data-disabled:cursor-not-allowed data-disabled:opacity-50',
        'disabled:bg-mute-input disabled:cursor-not-allowed disabled:opacity-50',
        'data-disabled:data-indeterminate:border-muted-primary data-disabled:data-indeterminate:bg-muted-primary',
        'data-disabled:data-checked:border-muted-primary data-disabled:data-checked:bg-muted-primary',
        'disabled:data-indeterminate:border-muted-primary disabled:data-indeterminate:bg-muted-primary',
        'disabled:data-checked:border-muted-primary disabled:data-checked:bg-muted-primary',
        // Focus ring (dual-binding focus-visible & data-focus)
        'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
        'data-focus:outline-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        'focus-visible:border-ring data-focus:border-ring',
        'data-checked:focus-visible:outline-ring-primary data-checked:data-focus:outline-ring-primary',
        'data-checked:focus-visible:border-primary data-checked:data-focus:border-primary',
        'data-indeterminate:focus-visible:outline-ring-primary data-indeterminate:data-focus:outline-ring-primary',
        'data-indeterminate:focus-visible:border-primary data-indeterminate:data-focus:border-primary',
        // Error focus ring & border
        'aria-invalid:focus-visible:outline-ring-error aria-invalid:data-focus:outline-ring-error',
        'aria-invalid:focus-visible:border-destructive aria-invalid:data-focus:border-destructive',
        'aria-invalid:data-checked:focus-visible:outline-ring-error aria-invalid:data-checked:data-focus:outline-ring-error',
        'aria-invalid:data-checked:focus-visible:border-destructive aria-invalid:data-checked:data-focus:border-destructive',
        'aria-invalid:data-indeterminate:focus-visible:outline-ring-error aria-invalid:data-indeterminate:data-focus:outline-ring-error',
        'aria-invalid:data-indeterminate:focus-visible:border-destructive aria-invalid:data-indeterminate:data-focus:border-destructive',
        // Expand the hit area without changing the visible checkbox size
        'after:absolute after:-inset-x-3 after:-inset-y-2',
        className,
      )}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5"
      >
        <CheckIcon className="size-3.5 group-data-indeterminate/checkbox:hidden" />
        <MinusIcon className="hidden size-3.5 group-data-indeterminate/checkbox:block" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

interface CheckboxGroupProps extends CheckboxGroupPrimitive.Props {
  variant?: 'box' | 'default'
  placement?: 'start' | 'end'
}

function CheckboxGroup({
  className,
  disabled = false,
  variant = 'box',
  placement = 'start',
  children,
  ...props
}: Readonly<CheckboxGroupProps>) {
  const contextValue = useMemo(
    () => ({ disabled: Boolean(disabled), variant, placement }),
    [disabled, variant, placement],
  )

  return (
    <CheckboxGroupPrimitive
      data-slot="checkbox-group"
      data-testid="checkbox-group"
      disabled={disabled}
      {...props}

      className={cn('flex flex-col gap-3', className)}
    >
      <CheckboxGroupContext.Provider value={contextValue}>
        {children}
      </CheckboxGroupContext.Provider>
    </CheckboxGroupPrimitive>
  )
}

const checkboxGroupItemVariants = cva(
  'group/checkbox-group-item flex w-full cursor-pointer items-center gap-3 text-sm select-none transition-colors has-data-disabled:cursor-not-allowed has-disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        box: 'border-border bg-card shadow-xs rounded-lg border p-2.5',
        default: 'border-transparent bg-transparent shadow-none p-0',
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

type CheckboxGroupItemSlotProps = {
  card?: ComponentPropsWithRef<'label'>
  checkbox?: ComponentPropsWithRef<typeof Checkbox>
  content?: ComponentPropsWithRef<'span'>
  title?: ComponentPropsWithRef<'span'>
  description?: ComponentPropsWithRef<'span'>
}

interface CheckboxGroupItemProps
  extends
    Omit<CheckboxProps, 'children' | 'title'>,
    VariantProps<typeof checkboxGroupItemVariants> {
  title?: ReactNode
  children?: ReactNode
  description?: ReactNode
  placement?: 'start' | 'end'
  slotProps?: CheckboxGroupItemSlotProps
  ref?: Ref<HTMLLabelElement>
}

function CheckboxGroupItem({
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
}: Readonly<CheckboxGroupItemProps>) {
  const groupContext = useContext(CheckboxGroupContext)
  const isDisabled = Boolean(disabled || groupContext.disabled)
  const resolvedVariant = variant ?? groupContext.variant
  const resolvedPlacement = placement ?? groupContext.placement
  const resolvedTitle = slotProps?.title?.children ?? title ?? children
  const resolvedDesc = slotProps?.description?.children ?? description

  const {
    card: cardProps,
    checkbox: checkboxProps,
    content: contentProps,
    title: titleProps,
    description: descriptionProps,
  } = slotProps || {}

  const isInvalid =
    props['aria-invalid'] === true || props['aria-invalid'] === 'true'

  const checkbox = (
    <Checkbox
      {...mergeProps(
        {
          disabled: isDisabled,
        },
        props,
        checkboxProps,
      )}
    />
  )

  const content = (
    <span
      {...mergeProps(
        {
          className:
            'flex min-w-0 flex-1 flex-col gap-0.5 group-has-disabled/checkbox-group-item:opacity-50 group-has-data-disabled/checkbox-group-item:opacity-50',
        },
        contentProps,
      )}
    >
      <span
        data-slot="checkbox-group-title"
        data-testid="checkbox-group-title"
        {...mergeProps(
          {
            className: cn(
              'text-foreground group-has-aria-invalid/checkbox-group-item:text-error-foreground text-sm leading-5 font-medium',
              isInvalid && 'text-error-foreground',
            ),
            children: resolvedTitle,
          },
          titleProps,
        )}
      />
      {resolvedDesc != null && (
        <span
          data-slot="checkbox-group-description"
          data-testid="checkbox-group-description"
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
      htmlFor={props.id}
      data-slot="checkbox-group-item"
      data-testid="checkbox-group-item"
      {...cardProps}

      data-disabled={isDisabled ? '' : undefined}
      className={cn(
        checkboxGroupItemVariants({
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
          {checkbox}
        </>
      ) : (
        <>
          {checkbox}
          {content}
        </>
      )}
    </label>
  )
}

// --- Components ---
export { Checkbox, CheckboxGroup, CheckboxGroupItem }

// --- Variants ---
export { checkboxGroupItemVariants }

// --- Types ---
export type {
  CheckboxGroupContextValue,
  CheckboxGroupItemProps,
  CheckboxGroupItemSlotProps,
  CheckboxGroupProps,
  CheckboxProps,
}

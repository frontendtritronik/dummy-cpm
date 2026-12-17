import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { Button, type ButtonProps } from '@/components/ui/button'
import {
  Input,
  type InputProps,
  inputVariantsConfig,
} from '@/components/ui/input'
import { Textarea, type TextareaProps } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const inputGroupVariants = cva(
  [
    // Base layout, typography, & outline
    'group/input-group relative flex w-full min-w-0 items-center border font-sans shadow-xs transition-colors outline-none',
    // Base surface & text colors
    'border-border bg-input text-foreground',
    // Block alignments & textarea support
    'has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col',
    'has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col',
    'has-[>textarea]:h-auto',
    // Focus states (native child focus-visible & simulated data-focus)
    'has-focus-visible:border-ring has-focus-visible:outline-ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-solid',
    'data-focus:border-ring data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
    'data-[focus=true]:border-ring data-[focus=true]:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
    // Error / Invalid states (native child aria-invalid or root aria-invalid)
    'has-[[data-slot][aria-invalid=true]]:border-destructive-border has-[[data-slot][aria-invalid=true]]:shadow-none',
    'has-[[data-slot][aria-invalid=true]:focus-visible]:border-destructive-border has-[[data-slot][aria-invalid=true]:focus-visible]:outline-ring-error has-[[data-slot][aria-invalid=true]:focus-visible]:outline-2 has-[[data-slot][aria-invalid=true]:focus-visible]:outline-offset-1 has-[[data-slot][aria-invalid=true]:focus-visible]:outline-solid',
    'aria-invalid:border-destructive-border aria-invalid:shadow-none',
    'aria-invalid:has-focus-visible:border-destructive-border aria-invalid:has-focus-visible:outline-ring-error aria-invalid:has-focus-visible:outline-2 aria-invalid:has-focus-visible:outline-offset-1 aria-invalid:has-focus-visible:outline-solid',
    'data-focus:has-[[data-slot][aria-invalid=true]]:border-destructive-border data-focus:has-[[data-slot][aria-invalid=true]]:outline-ring-error data-focus:has-[[data-slot][aria-invalid=true]]:outline-2 data-focus:has-[[data-slot][aria-invalid=true]]:outline-offset-1 data-focus:has-[[data-slot][aria-invalid=true]]:outline-solid',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-focus:outline-ring-error aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid',
    'data-[focus=true]:has-[[data-slot][aria-invalid=true]]:border-destructive-border data-[focus=true]:outline-ring-error data-[focus=true]:outline-solid data-[focus=true]:has-[[data-slot][aria-invalid=true]]:outline-2 data-[focus=true]:has-[[data-slot][aria-invalid=true]]:outline-offset-1',
    'aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-[focus=true]:outline-ring-error aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid',
    // Disabled states (child disabled/data-disabled or root data-disabled)
    'has-disabled:bg-mute-input has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50',
    'has-data-disabled:bg-mute-input has-data-disabled:pointer-events-none has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50',
    'data-disabled:bg-mute-input data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
    // Context-specific overrides (e.g. inside Combobox)
    'in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:shadow-none',
    // Inset padding for inline buttons and addons containing buttons
    'has-[[data-align=inline-end]_button]:pr-1',
    'has-[[data-align=inline-start]_button]:pl-1',
    'has-[>button:last-child]:pr-1',
    'has-[>button:first-child]:pl-1',
  ],
  {
    variants: {
      size: inputVariantsConfig.size,
    },
    compoundVariants: [
      {
        size: 'mini',
        className:
          'rounded-sm has-[[data-align=inline-end]_button]:pr-0 has-[[data-align=inline-start]_button]:pl-0 has-[>[data-align=block-end]]:py-1 has-[>[data-align=block-start]]:py-1 has-[>button:first-child]:pl-0 has-[>button:last-child]:pr-0 [&_>button:first-child]:rounded-l-sm [&_>button:first-child]:rounded-r-none [&_>button:last-child]:rounded-l-none [&_>button:last-child]:rounded-r-sm [&_[data-align=inline-end]_button]:rounded-l-none [&_[data-align=inline-end]_button]:rounded-r-sm [&_[data-align=inline-start]_button]:rounded-l-sm [&_[data-align=inline-start]_button]:rounded-r-none',
      },
      {
        size: 'small',
        className:
          'rounded-lg has-[[data-align=inline-end]_button]:pr-1 has-[[data-align=inline-start]_button]:pl-1 has-[>[data-align=block-end]]:py-1.5 has-[>[data-align=block-start]]:py-1.5 has-[>button:first-child]:pl-1 has-[>button:last-child]:pr-1',
      },
      {
        size: 'default',
        className:
          'rounded-lg has-[[data-align=inline-end]_button]:pr-1 has-[[data-align=inline-start]_button]:pl-1 has-[>[data-align=block-end]]:py-2 has-[>[data-align=block-start]]:py-2 has-[>button:first-child]:pl-1 has-[>button:last-child]:pr-1',
      },
      {
        size: 'large',
        className:
          'rounded-lg has-[[data-align=inline-end]_button]:pr-1 has-[[data-align=inline-start]_button]:pl-1 has-[>[data-align=block-end]]:py-3 has-[>[data-align=block-start]]:py-3 has-[>button:first-child]:pl-1 has-[>button:last-child]:pr-1',
      },
    ],
    defaultVariants: {
      size: 'default',
    },
  },
)

interface InputGroupProps
  extends ComponentProps<'div'>, VariantProps<typeof inputGroupVariants> {
  disabled?: boolean
}

function InputGroup({
  ref,
  className,
  size = 'default',
  disabled,
  ...props
}: Readonly<InputGroupProps>) {
  return (
    <div
      ref={ref}
      data-size={size}
      data-disabled={disabled || undefined}
      data-slot="input-group"
      data-testid="input-group"
      {...props}
      className={cn(inputGroupVariants({ size }), className)}
    />
  )
}

const inputGroupAddonVariants = cva(
  [
    // Base layout, typography, & interaction
    'text-muted-foreground flex h-auto shrink-0 items-center justify-center font-medium select-none',
    // Dynamic gap based on InputGroup size
    'group-data-[size=mini]/input-group:gap-1',
    'group-data-[size=small]/input-group:gap-1.5',
    'group-data-[size=default]/input-group:gap-2',
    'group-data-[size=large]/input-group:gap-3',
    // Sub-element styling (kbd and Lucide SVG)
    '[&>kbd]:rounded-xs',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "group-data-[size=mini]/input-group:[&_svg:not([class*='size-'])]:size-3",
    "group-data-[size=small]/input-group:[&_svg:not([class*='size-'])]:size-3.5",
    "group-data-[size=default]/input-group:[&_svg:not([class*='size-'])]:size-4",
    "group-data-[size=large]/input-group:[&_svg:not([class*='size-'])]:size-5",
  ],
  {
    variants: {
      align: {
        'inline-start': 'order-first',
        'inline-end': 'order-last',
        'block-start': 'order-first w-full justify-start',
        'block-end': 'order-last w-full justify-start',
      },
    },
    defaultVariants: {
      align: 'inline-start',
    },
  },
)

type InputGroupAddonProps = ComponentProps<'div'> &
  VariantProps<typeof inputGroupAddonVariants>

function InputGroupAddon({
  ref,
  className,
  align = 'inline-start',
  ...props
}: Readonly<InputGroupAddonProps>) {
  return (
    <div
      ref={ref}
      data-align={align}
      data-slot="input-group-addon"
      data-testid="input-group-addon"
      {...props}
      className={cn(inputGroupAddonVariants({ align }), className)}
    />
  )
}

const inputGroupButtonVariants = cva('flex items-center shadow-none', {
  variants: {
    size: {
      mini: "h-6 gap-1 rounded-sm px-1.5 text-xs leading-4 [&_svg:not([class*='size-'])]:size-3",
      small:
        "h-8 gap-1.5 rounded-md px-2.5 text-xs leading-4 [&_svg:not([class*='size-'])]:size-4",
      default:
        "h-10 gap-2 rounded-md px-3 text-sm leading-5 [&_svg:not([class*='size-'])]:size-4",
      large:
        "h-12 gap-2.5 rounded-md px-4 text-base leading-6 [&_svg:not([class*='size-'])]:size-5",
      'icon-mini': 'size-6 rounded-sm p-0 has-[>svg]:p-0',
      'icon-small': 'size-8 rounded-md p-0 has-[>svg]:p-0',
      icon: 'size-10 rounded-md p-0 has-[>svg]:p-0',
      'icon-large': 'size-12 rounded-md p-0 has-[>svg]:p-0',
    },
  },
  defaultVariants: {
    size: 'mini',
  },
})

interface InputGroupButtonProps
  extends
    Omit<ButtonProps, 'size' | 'type'>,
    VariantProps<typeof inputGroupButtonVariants> {
  type?: 'button' | 'submit' | 'reset'
}

function InputGroupButton({
  ref,
  className,
  type = 'button',
  variant = 'tertiary',
  size = 'mini',
  ...props
}: Readonly<InputGroupButtonProps>) {
  return (
    <Button
      ref={ref}
      type={type}
      variant={variant}
      size={size}
      data-size={size}
      data-slot="input-group-button"
      data-testid="input-group-button"
      {...props}
      className={cn(inputGroupButtonVariants({ size }), className)}
    />
  )
}

type InputGroupTextProps = ComponentProps<'span'>

function InputGroupText({
  ref,
  className,
  ...props
}: Readonly<InputGroupTextProps>) {
  return (
    <span
      ref={ref}
      data-slot="input-group-text"
      data-testid="input-group-text"
      {...props}
      className={cn(
        "text-muted-foreground flex shrink-0 items-center font-normal group-data-[size=default]/input-group:gap-2 group-data-[size=large]/input-group:gap-3 group-data-[size=mini]/input-group:gap-1 group-data-[size=small]/input-group:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 group-data-[size=default]/input-group:[&_svg:not([class*='size-'])]:size-4 group-data-[size=large]/input-group:[&_svg:not([class*='size-'])]:size-5 group-data-[size=mini]/input-group:[&_svg:not([class*='size-'])]:size-3 group-data-[size=small]/input-group:[&_svg:not([class*='size-'])]:size-3.5",
        className,
      )}
    />
  )
}

type InputGroupInputProps = Omit<InputProps, 'fullWidth' | 'roundness' | 'size'>

function InputGroupInput({
  ref,
  className,
  slotProps,
  ...props
}: Readonly<InputGroupInputProps>) {
  const {
    container: containerSlotProps,
    input: inputSlotProps,
    ...restSlotProps
  } = slotProps ?? {}

  return (
    <Input
      ref={ref}
      fullWidth
      data-slot="input-group-control"
      data-testid="input-group-input"
      slotProps={{
        ...restSlotProps,
        container: containerSlotProps,
        input: {
          ...inputSlotProps,
          className: cn(
            // Reset native input element styling
            'placeholder:text-muted-foreground w-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 shadow-none ring-0 outline-none focus-visible:ring-0 focus-visible:outline-none aria-invalid:ring-0 aria-invalid:outline-none',
            // Disabled state for native input
            'disabled:cursor-not-allowed disabled:bg-transparent',
            className,
            inputSlotProps?.className,
          ),
        },
      }}
      {...props}
      className={cn(
        // Base layout, dimensions, & border reset
        'h-auto min-w-0 flex-1 gap-0 rounded-none border-0 border-transparent bg-transparent px-0 shadow-none',
        // Neutralize focus states (native & simulated)
        'has-focus-visible:border-transparent has-focus-visible:shadow-none has-focus-visible:outline-none',
        'has-data-[focus=true]:border-transparent has-data-[focus=true]:shadow-none has-data-[focus=true]:outline-none',
        'data-[focus=true]:border-transparent data-[focus=true]:shadow-none data-[focus=true]:outline-none',
        // Neutralize error / invalid states
        'has-aria-invalid:border-transparent has-aria-invalid:shadow-none',
        'aria-invalid:border-transparent aria-invalid:shadow-none',
        'has-aria-invalid:has-focus-visible:border-transparent has-aria-invalid:has-focus-visible:shadow-none has-aria-invalid:has-focus-visible:outline-none',
        'has-aria-invalid:has-data-[focus=true]:border-transparent has-aria-invalid:has-data-[focus=true]:shadow-none has-aria-invalid:has-data-[focus=true]:outline-none',
        'aria-invalid:has-focus-visible:border-transparent aria-invalid:has-focus-visible:shadow-none aria-invalid:has-focus-visible:outline-none',
        'aria-invalid:data-[focus=true]:border-transparent aria-invalid:data-[focus=true]:shadow-none aria-invalid:data-[focus=true]:outline-none',
        // Neutralize disabled states
        'has-disabled:bg-transparent has-disabled:opacity-100',
        'data-disabled:bg-transparent data-disabled:opacity-100',
        // Size-specific adjustments matching InputGroup size
        'group-data-[size=mini]/input-group:text-xs group-data-[size=mini]/input-group:leading-4 group-data-[size=mini]/input-group:tracking-[0.0042em]',
        'group-data-[size=small]/input-group:text-sm group-data-[size=small]/input-group:leading-5 group-data-[size=small]/input-group:tracking-[0.0018em]',
        'group-data-[size=default]/input-group:text-base group-data-[size=default]/input-group:leading-6',
        'group-data-[size=large]/input-group:text-lg group-data-[size=large]/input-group:leading-7',
      )}
    />
  )
}

type InputGroupTextareaProps = Omit<
  TextareaProps,
  'fullWidth' | 'roundness' | 'size'
>

function InputGroupTextarea({
  ref,
  className,
  ...props
}: Readonly<InputGroupTextareaProps>) {
  return (
    <Textarea
      ref={ref}
      fullWidth
      data-slot="input-group-control"
      data-testid="input-group-textarea"
      {...props}
      className={cn(
        // Base layout, dimensions, & reset
        'flex-1 resize-none rounded-none border-0 bg-transparent p-0 shadow-none ring-0 outline-none',
        // Neutralize focus states
        'focus-visible:border-transparent focus-visible:shadow-none focus-visible:ring-0 focus-visible:outline-none',
        // Neutralize invalid states
        'aria-invalid:border-transparent aria-invalid:ring-0 aria-invalid:outline-none aria-invalid:focus-visible:shadow-none',
        // Neutralize disabled & dark states
        'disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent',
        // Size-specific adjustments matching InputGroup size
        'group-data-[size=mini]/input-group:text-xs group-data-[size=mini]/input-group:leading-4 group-data-[size=mini]/input-group:tracking-[0.0042em]',
        'group-data-[size=small]/input-group:text-sm group-data-[size=small]/input-group:leading-5 group-data-[size=small]/input-group:tracking-[0.0018em]',
        'group-data-[size=default]/input-group:text-base group-data-[size=default]/input-group:leading-6',
        'group-data-[size=large]/input-group:text-lg group-data-[size=large]/input-group:leading-7',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
}

// --- Variants ---
export { inputGroupAddonVariants, inputGroupButtonVariants, inputGroupVariants }

// --- Types ---
export type {
  InputGroupAddonProps,
  InputGroupButtonProps,
  InputGroupInputProps,
  InputGroupProps,
  InputGroupTextareaProps,
  InputGroupTextProps,
}

import { cva, type VariantProps } from 'class-variance-authority'
import { XIcon } from 'lucide-react'
import type { ComponentProps, MouseEvent, Ref } from 'react'
import { useState } from 'react'

import { cn } from '@/lib/utils'

const textareaVariantsConfig = {
  size: {
    mini: 'text-xs leading-4 tracking-[0.0042em]',
    small: 'text-sm leading-5 tracking-[0.0018em]',
    default: 'text-base leading-6',
    large: 'text-lg leading-7',
  },
  roundness: {
    default: 'rounded-lg p-2',
    round: 'rounded-3xl p-3',
  },
  resize: {
    none: 'resize-none',
    vertical: 'resize-y',
    horizontal: 'resize-x',
    both: 'resize',
  },
  fullWidth: {
    true: 'w-full',
    false: '',
  },
  autoGrow: {
    true: 'field-sizing-content',
    false: '',
  },
}

const textareaVariants = cva(
  [
    // Base layout & typography
    'border font-sans shadow-xs transition-colors outline-none',
    // Base colors
    'border-border bg-input text-foreground placeholder:text-muted-foreground',
    // Focus states (dual-binding focus-visible & data-focus)
    'focus-visible:border-ring focus-visible:outline-ring-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
    'data-focus:border-ring data-focus:outline-ring-primary data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
    'data-[focus=true]:border-ring data-[focus=true]:outline-ring-primary data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid',
    // Invalid / Error states
    'aria-invalid:border-destructive-border aria-invalid:shadow-none',
    'aria-invalid:focus-visible:border-destructive-border aria-invalid:focus-visible:outline-ring-error aria-invalid:focus-visible:outline-2 aria-invalid:focus-visible:outline-offset-1 aria-invalid:focus-visible:outline-solid',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-focus:outline-ring-error aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid',
    'aria-invalid:data-[focus=true]:outline-ring-error aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid',
    // Disabled states
    'disabled:bg-mute-input disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
  ],
  {
    variants: textareaVariantsConfig,
    defaultVariants: {
      size: 'default',
      roundness: 'default',
      resize: 'vertical',
      fullWidth: true,
      autoGrow: false,
    },
  },
)

interface TextareaProps
  extends ComponentProps<'textarea'>, VariantProps<typeof textareaVariants> {
  ref?: Ref<HTMLTextAreaElement>
  clearable?: boolean
  onClear?: () => void
}

function Textarea({
  ref,
  className,
  size = 'default',
  roundness,
  resize,
  autoGrow,
  fullWidth = true,
  rows = 3,
  clearable = false,
  onClear,
  value,
  defaultValue,
  onChange,
  disabled,
  ...props
}: Readonly<TextareaProps>) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '')

  const isControlled = value !== undefined
  const currentValue = isControlled ? value : internalValue
  const hasValue =
    currentValue !== undefined &&
    currentValue !== null &&
    String(currentValue).length > 0
  const isDisabled = Boolean(disabled)

  const handleChange: NonNullable<ComponentProps<'textarea'>['onChange']> = (
    e,
  ) => {
    if (!isControlled && e?.target) setInternalValue(e.target.value)
    onChange?.(e)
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
      NonNullable<ComponentProps<'textarea'>['onChange']>
    >[0]
    onChange?.(syntheticEvent)
  }

  const textareaElement = (
    <textarea
      data-slot="textarea"
      data-testid="textarea"
      ref={ref}
      rows={rows}
      disabled={disabled}
      {...props}
      value={currentValue}
      onChange={handleChange}
      className={cn(
        textareaVariants({
          size,
          roundness,
          resize,
          autoGrow,
          fullWidth,
          className: cn(
            clearable && (size === 'mini' ? 'pr-7' : 'pr-8'),
            className,
          ),
        }),
      )}
    />
  )

  if (!clearable) return textareaElement

  return (
    <div
      data-slot="textarea-container"
      data-testid="textarea-container"
      className={cn(
        'group/textarea relative',
        fullWidth ? 'w-full' : 'inline-block',
      )}
    >
      {textareaElement}
      {hasValue && !isDisabled && (
        <button
          type="button"
          data-slot="textarea-clear-button"
          data-testid="textarea-clear-button"
          onClick={handleClear}
          aria-label="Clear value"
          className={cn(
            'bg-muted text-muted-foreground hover:bg-destructive-subtle hover:text-destructive-text absolute z-20 hidden items-center justify-center rounded-sm transition-colors group-hover/textarea:inline-flex active:scale-95',
            "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
            'top-2 right-2',
            size === 'mini' ? 'size-3.5' : 'size-4',
          )}
        >
          <XIcon
            aria-hidden="true"
            className={cn(
              'pointer-events-none shrink-0',
              size === 'mini' ? 'size-2.5' : 'size-3',
            )}
          />
        </button>
      )}
    </div>
  )
}

// --- Components ---
export { Textarea }

// --- Variants ---
export { textareaVariants, textareaVariantsConfig }

// --- Types ---
export type { TextareaProps }

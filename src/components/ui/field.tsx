import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactNode } from 'react'
import { useMemo } from 'react'

import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

type FieldSetProps = ComponentProps<'fieldset'>

function FieldSet({ className, ...props }: Readonly<FieldSetProps>) {
  return (
    <fieldset
      data-slot="field-set"
      data-testid="field-set"
      {...props}
      className={cn(
        'flex flex-col gap-6',
        'has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
        className,
      )}
    />
  )
}

interface FieldLegendProps extends ComponentProps<'legend'> {
  variant?: 'legend' | 'label'
}

function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: Readonly<FieldLegendProps>) {
  return (
    <legend
      data-slot="field-legend"
      data-testid="field-legend"
      data-variant={variant}
      {...props}
      className={cn(
        'mb-3 font-medium',
        'data-[variant=legend]:text-base',
        'data-[variant=label]:text-sm',
        className,
      )}
    />
  )
}

type FieldGroupProps = ComponentProps<'div'>

function FieldGroup({ className, ...props }: Readonly<FieldGroupProps>) {
  return (
    <div
      data-slot="field-group"
      data-testid="field-group"
      {...props}
      className={cn(
        'group/field-group @container/field-group flex w-full flex-col gap-4 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4',
        className,
      )}
    />
  )
}

const fieldVariants = cva(
  'group/field data-[invalid=true]:text-destructive-text flex w-full gap-1',
  {
    variants: {
      orientation: {
        vertical: ['flex-col *:w-full [&>.sr-only]:w-auto'],
        horizontal: [
          'items-center',
          '*:data-[slot=field-label]:w-30 *:data-[slot=field-label]:shrink-0',
          'has-[>[data-slot=field-content]]:items-start has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        ],
        responsive: [
          'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto [&>.sr-only]:w-auto',
          '@md/field-group:*:data-[slot=field-label]:w-30 @md/field-group:*:data-[slot=field-label]:shrink-0',
          '@md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        ],
      },
    },
    defaultVariants: {
      orientation: 'vertical',
    },
  },
)

interface FieldProps
  extends ComponentProps<'div'>, VariantProps<typeof fieldVariants> {
  'data-invalid'?: boolean | string
  'data-disabled'?: boolean | string
}

function Field({
  className,
  orientation = 'vertical',
  ...props
}: Readonly<FieldProps>) {
  return (
    <div
      data-slot="field"
      data-testid="field"
      data-orientation={orientation}
      {...props}
      className={cn(fieldVariants({ orientation }), className)}
    />
  )
}

type FieldContentProps = ComponentProps<'div'>

function FieldContent({ className, ...props }: Readonly<FieldContentProps>) {
  return (
    <div
      data-slot="field-content"
      data-testid="field-content"
      {...props}
      className={cn(
        'group/field-content flex flex-1 flex-col gap-1 leading-snug',
        className,
      )}
    />
  )
}

interface FieldLabelProps extends ComponentProps<typeof Label> {
  required?: boolean
  info?: ReactNode
}

function FieldLabel({
  className,
  required,
  info,
  children,
  ...props
}: Readonly<FieldLabelProps>) {
  return (
    <Label
      data-slot="field-label"
      data-testid="field-label"
      required={required}
      info={info}
      {...props}
      className={cn(
        'group/field-label peer/field-label text-foreground group-data-[disabled=true]/field:text-muted-foreground flex w-fit items-center gap-1 text-sm leading-5 font-medium transition-colors',
        'has-[>[data-slot=field]]:border-border has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:cursor-pointer has-[>[data-slot=field]]:flex-col has-[>[data-slot=field]]:rounded-lg has-[>[data-slot=field]]:border has-[>[data-slot=field]]:outline-none has-[>[data-slot=field]]:select-none *:data-[slot=field]:p-4',
        'has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-muted',
        'has-[>[data-slot=field]]:has-focus-visible:border-ring has-[>[data-slot=field]]:has-focus-visible:outline-ring-primary has-[>[data-slot=field]]:has-focus-visible:outline-2 has-[>[data-slot=field]]:has-focus-visible:outline-offset-1 has-[>[data-slot=field]]:has-focus-visible:outline-solid',
        'has-data-checked:border-primary has-data-checked:bg-accent',
        'has-[:disabled,[data-disabled]]:cursor-not-allowed has-[:disabled,[data-disabled]]:opacity-50',
        className,
      )}
    >
      {children}
    </Label>
  )
}

type FieldTitleProps = ComponentProps<'div'>

function FieldTitle({ className, ...props }: Readonly<FieldTitleProps>) {
  return (
    <div
      data-slot="field-title"
      data-testid="field-title"
      {...props}
      className={cn(
        'group-data-[disabled=true]/field:text-muted-foreground flex w-fit items-center gap-2 text-sm leading-snug font-medium',
        className,
      )}
    />
  )
}

type FieldDescriptionProps = ComponentProps<'p'>

function FieldDescription({
  className,
  ...props
}: Readonly<FieldDescriptionProps>) {
  return (
    <p
      data-slot="field-description"
      data-testid="field-description"
      {...props}
      className={cn(
        'text-muted-foreground text-xs leading-4 group-has-data-[orientation=horizontal]/field:text-balance',
        'last:mt-0 nth-last-2:-mt-1 [[data-variant=legend]+&]:-mt-1.5',
        '[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4',
        className,
      )}
    />
  )
}

type FieldSeparatorProps = ComponentProps<'div'>

function FieldSeparator({
  children,
  className,
  ...props
}: Readonly<FieldSeparatorProps>) {
  return (
    <div
      data-slot="field-separator"
      data-testid="field-separator"
      data-content={Boolean(children)}
      {...props}
      className={cn(
        'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2',
        className,
      )}
    >
      <Separator className="absolute inset-0 top-1/2" />
      {children && (
        <span
          className="bg-background text-muted-foreground relative mx-auto block w-fit px-2"
          data-slot="field-separator-content"
          data-testid="field-separator-content"
        >
          {children}
        </span>
      )}
    </div>
  )
}

interface FieldErrorProps extends ComponentProps<'div'> {
  errors?: Array<{ message?: string } | undefined>
}

function FieldError({
  className,
  children,
  errors,
  ...props
}: Readonly<FieldErrorProps>) {
  const content = useMemo(() => {
    if (children) return children
    if (!errors?.length) return null

    const validErrors = errors.filter(
      (error): error is { message: string } =>
        typeof error?.message === 'string' && error.message.length > 0,
    )

    if (!validErrors.length) return null

    const uniqueMessages = Array.from(
      new Set(validErrors.map((error) => error.message)),
    )

    if (uniqueMessages.length === 1) return uniqueMessages[0]

    return (
      <ul className="ml-4 flex list-disc flex-col gap-1">
        {uniqueMessages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    )
  }, [children, errors])

  if (!content) return null

  return (
    <div
      role="alert"
      data-slot="field-error"
      data-testid="field-error"
      {...props}
      className={cn('text-destructive-text text-xs', className)}
    >
      {content}
    </div>
  )
}

// --- Components ---
export {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
}

// --- Variants ---
export { fieldVariants }

// --- Types ---
export type {
  FieldContentProps,
  FieldDescriptionProps,
  FieldErrorProps,
  FieldGroupProps,
  FieldLabelProps,
  FieldLegendProps,
  FieldProps,
  FieldSeparatorProps,
  FieldSetProps,
  FieldTitleProps,
}

import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion'
import { cva, type VariantProps } from 'class-variance-authority'
import { ChevronDown } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

const accordionItemVariants = cva([
  // Border tokens and bottom divider
  'border-border border-b',
  // State border neutralization on focus
  'has-focus-visible:border-b-transparent data-focus:border-b-transparent',
  // Hover border neutralization: border-b becomes transparent when item is closed and not disabled
  'data-closed:not-data-disabled:has-[:hover]:border-b-transparent data-closed:not-data-disabled:data-hover:border-b-transparent',
])

const accordionTriggerVariants = cva([
  // Base layout, display, & transitions (16px / leading-6 font-medium from Figma spec)
  'group flex w-full min-w-0 items-center justify-between gap-2 py-4 text-base leading-6 font-medium transition-colors outline-none',
  // Surface & typography tokens
  'bg-background text-foreground',
  // Interactive hover state (only when enabled; no style changes when disabled)
  'enabled:hover:bg-secondary-hover not-data-disabled:data-hover:bg-secondary-hover enabled:hover:rounded-lg not-data-disabled:data-hover:rounded-lg',
  // Native focus outline from Figma (2px ring with 1px offset)
  'focus-visible:outline-ring-primary focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid',
  'data-focus:outline-ring-primary data-focus:rounded-lg data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
  // Disabled state (dual-binding: disabled + data-disabled)
  'disabled:text-muted-foreground data-disabled:text-muted-foreground disabled:pointer-events-none data-disabled:pointer-events-none',
  // Child icon sizing fallback constraint
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
])

const accordionContentVariants = cva([
  'h-(--accordion-panel-height) overflow-hidden text-sm leading-5 font-normal transition-[height] duration-200 data-ending-style:h-0 data-starting-style:h-0',
])

type AccordionProps<Value = unknown> = AccordionPrimitive.Root.Props<Value>

function Accordion<Value = unknown>(props: Readonly<AccordionProps<Value>>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      data-testid="accordion"
      {...props}
    />
  )
}

interface AccordionItemProps<Value = unknown>
  extends
    Omit<ComponentProps<typeof AccordionPrimitive.Item>, 'value'>,
    VariantProps<typeof accordionItemVariants> {
  value?: Value
}

function AccordionItem<Value = unknown>({
  className,
  ...props
}: Readonly<AccordionItemProps<Value>>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      data-testid="accordion-item"
      {...props}

      className={cn(accordionItemVariants(), className)}
    />
  )
}

type AccordionBadgeProps = ComponentProps<typeof Badge>

function AccordionBadge({
  className,
  variant = 'primary',
  children,
  title,
  ...props
}: Readonly<AccordionBadgeProps>) {
  const resolvedTitle =
    title ??
    (typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : undefined)

  return (
    <Badge
      variant={variant}
      data-slot="accordion-badge"
      data-testid="accordion-badge"
      {...props}
      title={resolvedTitle}

      className={cn('max-w-24 truncate', className)}
    >
      <span className="truncate">{children}</span>
    </Badge>
  )
}

type AccordionTriggerSlotProps = {
  badge?: Partial<AccordionBadgeProps>
}

function renderAccordionBadge(
  badge: ReactNode,
  badgeVariant?: AccordionBadgeProps['variant'],
  slotPropsBadge?: Partial<AccordionBadgeProps>,
): ReactNode {
  if (badge === undefined || badge === null) return null

  if (typeof badge === 'string' || typeof badge === 'number') {
    return (
      <AccordionBadge
        {...mergeProps<AccordionBadgeProps>(
          {
            variant: badgeVariant ?? 'primary',
            title: String(badge),
            children: badge,
          },
          slotPropsBadge,
        )}
      />
    )
  }

  return badge
}

interface AccordionTriggerProps
  extends
    ComponentProps<typeof AccordionPrimitive.Trigger>,
    VariantProps<typeof accordionTriggerVariants> {
  startIcon?: ReactNode
  badge?: ReactNode
  badgeVariant?: AccordionBadgeProps['variant']
  slotProps?: AccordionTriggerSlotProps
}

function AccordionTrigger({
  className,
  children,
  startIcon,
  badge,
  badgeVariant,
  slotProps,
  ...props
}: Readonly<AccordionTriggerProps>) {
  const renderedBadge = renderAccordionBadge(
    badge,
    badgeVariant,
    slotProps?.badge,
  )

  return (
    <AccordionPrimitive.Header className="flex w-full">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        data-testid="accordion-trigger"
        {...props}

        className={cn(accordionTriggerVariants(), className)}
      >
        {startIcon ? (
          <span
            data-slot="accordion-trigger-start-icon"
            className="text-mid-alt group-disabled:text-muted-foreground group-data-disabled:text-muted-foreground inline-flex shrink-0 items-center justify-center transition-colors [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-6"
          >
            {startIcon}
          </span>
        ) : null}
        <span className="min-w-0 flex-1 text-left wrap-break-word">
          {children}
        </span>
        {renderedBadge}
        <ChevronDown
          aria-hidden="true"
          className="text-mid-alt group-disabled:text-muted-foreground group-data-disabled:text-muted-foreground size-4 transition-transform duration-200 group-data-panel-open:rotate-180"
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

type AccordionContentProps = ComponentProps<typeof AccordionPrimitive.Panel>

function AccordionContent({
  className,
  children,
  ...props
}: Readonly<AccordionContentProps>) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      data-testid="accordion-content"
      {...props}

      className={accordionContentVariants()}
    >
      <div
        className={cn(
          'text-foreground pb-4 leading-5 font-normal tracking-wide wrap-break-word',
          className,
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Panel>
  )
}

// --- Components ---
export {
  Accordion,
  AccordionBadge,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
}

// --- Variants ---
export {
  accordionContentVariants,
  accordionItemVariants,
  accordionTriggerVariants,
}

// --- Types ---
export type {
  AccordionBadgeProps,
  AccordionContentProps,
  AccordionItemProps,
  AccordionProps,
  AccordionTriggerProps,
  AccordionTriggerSlotProps,
}

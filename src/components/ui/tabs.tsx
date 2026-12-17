import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'

import { Badge, type BadgeProps } from '@/components/ui/badge'
import { mergeProps } from '@/lib/merge-props'
import { cn } from '@/lib/utils'

const tabsListVariants = cva(
  ['group/tabs-list inline-flex transition-colors'],
  {
    variants: {
      variant: {
        line: 'text-muted-foreground',
        segment: 'bg-accent text-foreground',
      },
      size: {
        small: 'text-xs',
        regular: 'text-sm',
        large: 'text-sm',
      },
      orientation: {
        horizontal: 'items-center',
        vertical: 'shrink-0 flex-col items-stretch',
      },
    },
    compoundVariants: [
      {
        variant: 'line',
        className: 'p-0',
      },
      {
        variant: 'segment',
        size: 'small',
        className: 'rounded-lg p-0.5',
      },
      {
        variant: 'segment',
        size: 'regular',
        className: 'rounded p-1',
      },
      {
        variant: 'segment',
        size: 'large',
        className: 'rounded-xl p-1',
      },
    ],
    defaultVariants: {
      variant: 'line',
      size: 'regular',
      orientation: 'horizontal',
    },
  },
)

const tabsTriggerVariantsConfig = {
  variant: {
    line: [
      // Base surface & layout adjustments for line variant
      'relative rounded-none text-muted-foreground',
      // Hover state (dual-binding: native :hover + Storybook data-hover)
      'hover:bg-outline-hover hover:text-muted-foreground',
      'data-hover:bg-outline-hover data-hover:text-muted-foreground',
      // Inactive focus state (dual-binding: native :focus-visible + Storybook data-focus)
      'focus-visible:bg-outline-hover focus-visible:text-foreground focus-visible:outline-none',
      'data-focus:bg-outline-hover data-focus:text-foreground data-focus:outline-none',
      // Active / Selected state
      'data-[state=active]:text-foreground data-[state=active]:border-primary',
      'data-selected:text-foreground data-selected:border-primary',
      'aria-selected:text-foreground aria-selected:border-primary',
      'data-active:text-foreground data-active:border-primary',
      // Active hover state (dual-binding)
      'data-[state=active]:hover:text-foreground data-[state=active]:data-hover:text-foreground',
      'data-selected:hover:text-foreground data-selected:data-hover:text-foreground',
      'aria-selected:hover:text-foreground aria-selected:data-hover:text-foreground',
      'data-active:hover:text-foreground data-active:data-hover:text-foreground',
      // Active focus state (dual-binding: native :focus-visible + Storybook data-focus)
      'data-[state=active]:focus-visible:border-ring-primary data-[state=active]:focus-visible:outline-none',
      'data-[state=active]:data-focus:border-ring-primary data-[state=active]:data-focus:outline-none',
      'data-selected:focus-visible:border-ring-primary data-selected:focus-visible:outline-none',
      'data-selected:data-focus:border-ring-primary data-selected:data-focus:outline-none',
      'aria-selected:focus-visible:border-ring-primary aria-selected:focus-visible:outline-none',
      'aria-selected:data-focus:border-ring-primary aria-selected:data-focus:outline-none',
      'data-active:focus-visible:border-ring-primary data-active:focus-visible:outline-none',
      'data-active:data-focus:border-ring-primary data-active:data-focus:outline-none',
    ],
    segment: [
      // Base surface & border for segment variant
      'border border-transparent text-foreground',
      // Hover state (dual-binding: native :hover + Storybook data-hover)
      'hover:bg-outline-hover hover:text-foreground',
      'data-hover:bg-outline-hover data-hover:text-foreground',
      // Inactive focus state (dual-binding: native :focus-visible + Storybook data-focus)
      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring focus-visible:bg-outline-hover',
      'data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring data-focus:bg-outline-hover',
      // Active / Selected state
      'data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm data-[state=active]:border-transparent',
      'data-selected:bg-background data-selected:text-foreground data-selected:shadow-sm data-selected:border-transparent',
      'aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-sm aria-selected:border-transparent',
      'data-active:bg-background data-active:text-foreground data-active:shadow-sm data-active:border-transparent',
      // Active hover state (dual-binding: retains active background)
      'data-[state=active]:hover:bg-background data-[state=active]:data-hover:bg-background',
      'data-selected:hover:bg-background data-selected:data-hover:bg-background',
      'aria-selected:hover:bg-background aria-selected:data-hover:bg-background',
      'data-active:hover:bg-background data-active:data-hover:bg-background',
      // Active focus state (dual-binding: native :focus-visible + Storybook data-focus)
      'data-[state=active]:focus-visible:outline-2 data-[state=active]:focus-visible:outline-offset-1 data-[state=active]:focus-visible:outline-solid data-[state=active]:focus-visible:outline-ring data-[state=active]:focus-visible:bg-background',
      'data-[state=active]:data-focus:outline-2 data-[state=active]:data-focus:outline-offset-1 data-[state=active]:data-focus:outline-solid data-[state=active]:data-focus:outline-ring data-[state=active]:data-focus:bg-background',
      'data-selected:focus-visible:outline-2 data-selected:focus-visible:outline-offset-1 data-selected:focus-visible:outline-solid data-selected:focus-visible:outline-ring data-selected:focus-visible:bg-background',
      'data-selected:data-focus:outline-2 data-selected:data-focus:outline-offset-1 data-selected:data-focus:outline-solid data-selected:data-focus:outline-ring data-selected:data-focus:bg-background',
      'aria-selected:focus-visible:outline-2 aria-selected:focus-visible:outline-offset-1 aria-selected:focus-visible:outline-solid aria-selected:focus-visible:outline-ring aria-selected:focus-visible:bg-background',
      'aria-selected:data-focus:outline-2 aria-selected:data-focus:outline-offset-1 aria-selected:data-focus:outline-solid aria-selected:data-focus:outline-ring aria-selected:data-focus:bg-background',
      'data-active:focus-visible:outline-2 data-active:focus-visible:outline-offset-1 data-active:focus-visible:outline-solid data-active:focus-visible:outline-ring data-active:focus-visible:bg-background',
      'data-active:data-focus:outline-2 data-active:data-focus:outline-offset-1 data-active:data-focus:outline-solid data-active:data-focus:outline-ring data-active:data-focus:bg-background',
    ],
  },

  size: {
    small: 'gap-1.5 px-1.5 py-0.5 text-xs tracking-[0.05em]',
    regular: 'gap-1.5 px-2 py-1 text-sm tracking-[0.025em]',
    large: 'gap-1.5 px-2.5 py-1.5 text-sm tracking-[0.025em]',
  },

  orientation: {
    horizontal: '',
    vertical: '',
  },
}

const tabsTriggerVariants = cva(
  [
    // Base trigger styles
    'group/tabs-trigger inline-flex cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-colors outline-none select-none',
    // Disabled state (dual-binding)
    'disabled:text-foreground disabled:pointer-events-none disabled:opacity-50',
    'data-disabled:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
    // SVG icon sizing constraints
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: tabsTriggerVariantsConfig,
    compoundVariants: [
      {
        variant: 'line',
        orientation: 'horizontal',
        className: [
          '-mb-px border-b-2 border-transparent',
          'focus-visible:border-border-3 data-focus:border-border-3',
          'data-[state=active]:focus-visible:border-ring-primary data-[state=active]:data-focus:border-ring-primary',
          'data-selected:focus-visible:border-ring-primary data-selected:data-focus:border-ring-primary',
        ],
      },
      {
        variant: 'line',
        orientation: 'vertical',
        className: [
          '-mr-px border-r-2 border-transparent',
          'focus-visible:border-border-3 data-focus:border-border-3',
          'data-[state=active]:focus-visible:border-ring-primary data-[state=active]:data-focus:border-ring-primary',
          'data-selected:focus-visible:border-ring-primary data-selected:data-focus:border-ring-primary',
        ],
      },
      {
        variant: 'segment',
        size: 'small',
        className: 'rounded-md',
      },
      {
        variant: 'segment',
        size: 'regular',
        className: 'rounded',
      },
      {
        variant: 'segment',
        size: 'large',
        className: 'rounded',
      },
    ],
    defaultVariants: {
      variant: 'line',
      size: 'regular',
      orientation: 'horizontal',
    },
  },
)

type TabsContextValue = {
  variant?: 'line' | 'segment' | null
  size?: 'small' | 'regular' | 'large' | null
  orientation?: 'horizontal' | 'vertical' | null
  disabled?: boolean
}

const TabsContext = createContext<TabsContextValue>({
  variant: 'line',
  size: 'regular',
  orientation: 'horizontal',
  disabled: false,
})

interface TabsProps
  extends
    Omit<ComponentProps<typeof TabsPrimitive.Root>, 'orientation'>,
    VariantProps<typeof tabsListVariants> {
  disabled?: boolean
}

function Tabs({
  className,
  variant = 'line',
  size = 'regular',
  orientation = 'horizontal',
  disabled = false,
  value: valueProp,
  defaultValue,
  onValueChange,
  children,
  ...props
}: Readonly<TabsProps>) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)
  const isControlled = valueProp !== undefined
  const value = isControlled ? valueProp : uncontrolledValue

  const handleValueChange = useCallback<
    NonNullable<ComponentProps<typeof TabsPrimitive.Root>['onValueChange']>
  >(
    (newValue, eventDetails) => {
      if (!isControlled) setUncontrolledValue(newValue)
      onValueChange?.(newValue, eventDetails)
    },
    [isControlled, onValueChange],
  )

  const contextValue = useMemo(
    () => ({ variant, size, orientation, disabled }),
    [variant, size, orientation, disabled],
  )

  return (
    <TabsContext.Provider value={contextValue}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-testid="tabs"
        orientation={orientation ?? 'horizontal'}
        {...props}
        value={value}
        onValueChange={handleValueChange}
        className={cn(
          'group/tabs',
          orientation === 'vertical' && 'flex gap-4',
          className,
        )}
      >
        {children}
      </TabsPrimitive.Root>
    </TabsContext.Provider>
  )
}

type TabsListProps = Omit<
  ComponentProps<typeof TabsPrimitive.List>,
  'orientation'
> &
  VariantProps<typeof tabsListVariants>

function TabsList({
  className,
  variant: propVariant,
  size: propSize,
  orientation: propOrientation,
  ...props
}: Readonly<TabsListProps>) {
  const context = useContext(TabsContext)
  const variant = propVariant ?? context.variant ?? 'line'
  const size = propSize ?? context.size ?? 'regular'
  const orientation = propOrientation ?? context.orientation ?? 'horizontal'

  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-testid="tabs-list"
      {...props}
      className={cn(
        tabsListVariants({
          variant,
          size,
          orientation,
          className,
        }),
      )}
    />
  )
}

type TabsTriggerSlotProps = {
  badge?: Partial<TabsBadgeProps>
}

interface TabsTriggerProps
  extends
    Omit<ComponentProps<typeof TabsPrimitive.Tab>, 'orientation'>,
    VariantProps<typeof tabsTriggerVariants> {
  startIcon?: ReactNode
  endIcon?: ReactNode
  badge?: ReactNode
  badgeVariant?: TabsBadgeProps['variant']
  slotProps?: TabsTriggerSlotProps
}

function TabsTrigger({
  className,
  variant: propVariant,
  size: propSize,
  orientation: propOrientation,
  disabled: propDisabled,
  startIcon,
  endIcon,
  badge,
  badgeVariant,
  slotProps,
  children,
  ...props
}: Readonly<TabsTriggerProps>) {
  const context = useContext(TabsContext)
  const variant = propVariant ?? context.variant ?? 'line'
  const size = propSize ?? context.size ?? 'regular'
  const orientation = propOrientation ?? context.orientation ?? 'horizontal'
  const disabled = propDisabled ?? context.disabled ?? false

  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      data-testid="tabs-trigger"
      disabled={disabled}
      {...props}
      className={cn(
        tabsTriggerVariants({
          variant,
          size,
          orientation,
          className,
        }),
      )}
    >
      {startIcon && (
        <span
          data-slot="tabs-trigger-start-icon"
          className={cn(
            'group-disabled/tabs-trigger:text-mid-alt group-data-disabled/tabs-trigger:text-mid-alt inline-flex shrink-0 items-center justify-center transition-colors',
            size === 'small'
              ? "[&_svg:not([class*='size-'])]:size-4"
              : "[&_svg:not([class*='size-'])]:size-5",
          )}
        >
          {startIcon}
        </span>
      )}
      {children !== undefined && children !== null && children !== false && (
        <span
          data-slot="tabs-trigger-label"
          title={typeof children === 'string' ? children : undefined}
          className="truncate"
        >
          {children}
        </span>
      )}
      {badge !== undefined &&
        badge !== null &&
        (typeof badge === 'string' || typeof badge === 'number' ? (
          <TabsBadge
            {...mergeProps<TabsBadgeProps>(
              {
                variant: badgeVariant ?? 'secondary',
                'data-slot': 'tabs-trigger-badge',
                children: badge,
              },
              slotProps?.badge,
            )}
          />
        ) : (
          <span
            data-slot="tabs-trigger-badge"
            className="inline-flex shrink-0 items-center justify-center"
          >
            {badge}
          </span>
        ))}
      {endIcon && (
        <span
          data-slot="tabs-trigger-end-icon"
          className={cn(
            'group-disabled/tabs-trigger:text-mid-alt group-data-disabled/tabs-trigger:text-mid-alt inline-flex shrink-0 items-center justify-center transition-colors',
            size === 'small'
              ? "[&_svg:not([class*='size-'])]:size-4"
              : "[&_svg:not([class*='size-'])]:size-5",
          )}
        >
          {endIcon}
        </span>
      )}
    </TabsPrimitive.Tab>
  )
}

const TabsTab = TabsTrigger

type TabsIndicatorProps = ComponentProps<typeof TabsPrimitive.Indicator>

function TabsIndicator({ className, ...props }: Readonly<TabsIndicatorProps>) {
  return (
    <TabsPrimitive.Indicator
      data-slot="tabs-indicator"
      data-testid="tabs-indicator"
      {...props}
      className={cn(
        'bg-primary absolute bottom-0 h-0.5 transition-all duration-200',
        className,
      )}
    />
  )
}

type TabsContentProps = ComponentProps<typeof TabsPrimitive.Panel>

function TabsContent({ className, ...props }: Readonly<TabsContentProps>) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      data-testid="tabs-content"
      {...props}
      className={cn(
        'focus-visible:outline-ring data-focus:outline-ring flex-1 transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        'data-[orientation=horizontal]:mt-2',
        className,
      )}
    />
  )
}

const TabsPanel = TabsContent

type TabsBadgeProps = BadgeProps

function TabsBadge({
  className,
  variant = 'secondary',
  ...props
}: Readonly<TabsBadgeProps>) {
  return (
    <Badge
      data-slot="tabs-badge"
      data-testid="tabs-badge"
      variant={variant}
      {...props}
      className={cn(
        'inline-flex aspect-square h-4 min-w-4 shrink-0 items-center justify-center rounded-full border-none p-0 px-1 text-xs leading-4 font-semibold transition-colors',
        'bg-accent-3 text-foreground',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  Tabs,
  TabsBadge,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTrigger,
}

// --- Variants ---
export { tabsListVariants, tabsTriggerVariants }

// --- Types ---
export type {
  TabsBadgeProps,
  TabsContentProps,
  TabsIndicatorProps,
  TabsListProps,
  TabsProps,
  TabsTriggerProps,
  TabsTriggerSlotProps,
}

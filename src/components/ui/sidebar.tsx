'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { Button, type ButtonProps } from '@/components/ui/button'
import { Input, type InputProps } from '@/components/ui/input'
import { Separator, type SeparatorProps } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  type TooltipContentProps,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

const SIDEBAR_COOKIE_NAME = 'sidebar_state'
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7
const SIDEBAR_WIDTH = '15rem'
const SIDEBAR_WIDTH_MOBILE = '18rem'
const SIDEBAR_WIDTH_ICON = '4rem'
const SIDEBAR_KEYBOARD_SHORTCUT = 'b'

type SidebarContextProps = {
  state: 'expanded' | 'collapsed'
  open: boolean
  setOpen: (open: boolean | ((value: boolean) => boolean)) => void
  openMobile: boolean
  setOpenMobile: (open: boolean | ((value: boolean) => boolean)) => void
  isMobile: boolean
  forceDesktop: boolean
  toggleSidebar: () => void
}

const SidebarContext = createContext<SidebarContextProps | null>(null)

function useSidebar() {
  const context = useContext(SidebarContext)
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider.')
  }

  return context
}

interface SidebarProviderProps extends ComponentProps<'div'> {
  defaultOpen?: boolean
  defaultOpenMobile?: boolean
  forceDesktop?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function SidebarProvider({
  defaultOpen = true,
  defaultOpenMobile = false,
  forceDesktop = false,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: Readonly<SidebarProviderProps>) {
  const detectedIsMobile = useIsMobile()
  const isMobile = forceDesktop ? false : detectedIsMobile
  const [openMobile, setOpenMobile] = useState(defaultOpenMobile)

  // Internal state of the sidebar when uncontrolled.
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const open = openProp ?? internalOpen
  const setOpen = useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === 'function' ? value(open) : value
      if (setOpenProp) {
        setOpenProp(openState)
      } else {
        setInternalOpen(openState)
      }

      // Persist state in cookie for SSR consistency across navigations
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`
    },
    [setOpenProp, open],
  )

  // Helper to toggle the sidebar.
  const toggleSidebar = useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open)
  }, [isMobile, setOpen, setOpenMobile])

  // Adds a keyboard shortcut to toggle the sidebar.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault()
        toggleSidebar()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [toggleSidebar])

  const state = open ? 'expanded' : 'collapsed'

  const contextValue = useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      forceDesktop,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    }),
    [
      state,
      open,
      setOpen,
      isMobile,
      forceDesktop,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    ],
  )

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        data-slot="sidebar-wrapper"
        {...props}
        style={
          {
            '--sidebar-width': SIDEBAR_WIDTH,
            '--sidebar-width-icon': SIDEBAR_WIDTH_ICON,
            ...style,
          } as CSSProperties
        }
        className={cn(
          'group/sidebar-wrapper has-data-[variant=inset]:bg-sidebar flex min-h-svh w-full',
          className,
        )}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  )
}

interface SidebarProps extends ComponentProps<'div'> {
  side?: 'left' | 'right'
  variant?: 'sidebar' | 'floating' | 'inset'
  collapsible?: 'offcanvas' | 'icon' | 'none'
  mobileTitle?: ReactNode
  mobileDescription?: ReactNode
}

function resolveMobileSidebarWidth(style: CSSProperties | undefined): string {
  const styleVars = style as Record<string, unknown> | undefined
  const customMobileWidth = styleVars?.['--sidebar-width-mobile']
  if (typeof customMobileWidth === 'string') return customMobileWidth
  const customWidth = styleVars?.['--sidebar-width']
  if (typeof customWidth === 'string') return customWidth
  return SIDEBAR_WIDTH_MOBILE
}

function Sidebar({
  side = 'left',
  variant = 'sidebar',
  collapsible = 'offcanvas',
  mobileTitle = 'Sidebar',
  mobileDescription = 'Displays the mobile sidebar.',
  className,
  style,
  children,
  dir,
  ...props
}: Readonly<SidebarProps>) {
  const { isMobile, forceDesktop, state, openMobile, setOpenMobile } =
    useSidebar()

  if (collapsible === 'none') {
    return (
      <div
        data-slot="sidebar"
        style={style}
        {...props}
        className={cn(
          'bg-sidebar text-sidebar-foreground flex h-full w-(--sidebar-width) flex-col',
          className,
        )}
      >
        {children}
      </div>
    )
  }

  if (isMobile) {
    const mobileWidth = resolveMobileSidebarWidth(style)

    return (
      <Sheet {...props} open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          showCloseButton={false}
          className="bg-sidebar text-sidebar-foreground w-(--sidebar-width) p-0 [&>button]:hidden"
          style={
            {
              ...style,
              '--sidebar-width': mobileWidth,
            } as CSSProperties
          }
          side={side}
        >
          <SheetHeader className="sr-only absolute p-0">
            <SheetTitle>{mobileTitle ?? 'Sidebar'}</SheetTitle>
            <SheetDescription>
              {mobileDescription ?? 'Displays the mobile sidebar.'}
            </SheetDescription>
          </SheetHeader>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div
      style={style}
      className={cn(
        'group peer text-sidebar-foreground',
        !forceDesktop && 'hidden md:block',
      )}
      data-state={state}
      data-collapsible={state === 'collapsed' ? collapsible : ''}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* Handles sidebar gap geometry on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          'relative w-(--sidebar-width) bg-transparent transition-[width] duration-200 ease-linear',
          'group-data-[collapsible=offcanvas]:w-0',
          'group-data-[side=right]:rotate-180',
          variant === 'floating' || variant === 'inset'
            ? 'group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]'
            : 'group-data-[collapsible=icon]:w-(--sidebar-width-icon)',
        )}
      />
      <div
        data-slot="sidebar-container"
        data-side={side}
        {...props}
        className={cn(
          'fixed inset-y-0 z-10 h-svh w-(--sidebar-width) transition-[left,right,width] duration-200 ease-linear data-[side=left]:left-0 data-[side=left]:group-data-[collapsible=offcanvas]:-left-(--sidebar-width) data-[side=right]:right-0 data-[side=right]:group-data-[collapsible=offcanvas]:-right-(--sidebar-width)',
          !forceDesktop && 'hidden md:flex',
          // Adjust padding for floating and inset variants
          variant === 'floating' || variant === 'inset'
            ? 'p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]'
            : 'group-data-[collapsible=icon]:w-(--sidebar-width-icon) group-data-[side=left]:border-r group-data-[side=right]:border-l',
          className,
        )}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="bg-background group-data-[variant=floating]:ring-sidebar-border flex size-full flex-col group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:shadow-sm group-data-[variant=floating]:ring-1"
        >
          {children}
        </div>
      </div>
    </div>
  )
}

interface SidebarTriggerProps extends ButtonProps {
  srText?: string
}

function SidebarTrigger({
  className,
  onClick,
  children,
  srText = 'Toggle Sidebar',
  ...props
}: Readonly<SidebarTriggerProps>) {
  const { state, toggleSidebar } = useSidebar()

  return (
    <Button
      data-testid="sidebar-trigger"
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="outline"
      size="icon"
      {...props}
      onClick={(event) => {
        onClick?.(event)
        toggleSidebar()
      }}
      className={cn(
        'in-data-[slot=sidebar-header]:absolute in-data-[slot=sidebar-header]:top-4 in-data-[slot=sidebar-header]:z-20',
        'in-data-[slot=sidebar-header]:text-sidebar-muted in-data-[slot=sidebar-header]:transition-colors',
        'in-data-[slot=sidebar-header]:hover:bg-sidebar-accent in-data-[slot=sidebar-header]:hover:text-sidebar-accent-foreground',
        'in-data-[slot=sidebar-header]:focus-visible:outline-sidebar-ring in-data-[slot=sidebar-header]:data-focus:outline-sidebar-ring',
        state === 'expanded'
          ? 'in-data-[slot=sidebar-header]:right-0 in-data-[slot=sidebar-header]:translate-x-1/2'
          : 'in-data-[slot=sidebar-header]:-right-6',
        className,
      )}
    >
      {children ?? (
        <>
          {state === 'expanded' ? (
            <ArrowLeft className="size-4" />
          ) : (
            <ArrowRight className="size-4" />
          )}
          <span className="sr-only">{srText ?? 'Toggle Sidebar'}</span>
        </>
      )}
    </Button>
  )
}

type SidebarRailProps = ComponentProps<'button'>

function SidebarRail({ className, ...props }: Readonly<SidebarRailProps>) {
  const { toggleSidebar } = useSidebar()

  return (
    <button
      data-testid="sidebar-rail"
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="Toggle Sidebar"
      title="Toggle Sidebar"
      tabIndex={-1}
      {...props}
      onClick={toggleSidebar}
      className={cn(
        'hover:after:bg-sidebar-border absolute inset-y-0 z-20 hidden w-4 transition-all ease-linear outline-none group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:inset-s-1/2 after:w-0.5 sm:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2',
        'in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize',
        '[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize',
        'hover:group-data-[collapsible=offcanvas]:bg-sidebar group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full',
        '[[data-side=left][data-collapsible=offcanvas]_&]:-right-2',
        '[[data-side=right][data-collapsible=offcanvas]_&]:-left-2',
        className,
      )}
    />
  )
}

type SidebarInsetProps = ComponentProps<'main'>

function SidebarInset({ className, ...props }: Readonly<SidebarInsetProps>) {
  return (
    <main
      data-slot="sidebar-inset"
      {...props}
      className={cn(
        'bg-background relative flex w-full flex-1 flex-col md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-xl md:peer-data-[variant=inset]:shadow-sm md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2',
        className,
      )}
    />
  )
}

type SidebarInputProps = InputProps

function SidebarInput({ className, ...props }: Readonly<SidebarInputProps>) {
  return (
    <Input
      data-testid="sidebar-input"
      data-slot="sidebar-input"
      data-sidebar="input"
      {...props}
      className={cn('bg-background h-8 w-full shadow-none', className)}
    />
  )
}

type SidebarHeaderProps = ComponentProps<'div'>

function SidebarHeader({ className, ...props }: Readonly<SidebarHeaderProps>) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      {...props}
      className={cn(
        'relative flex flex-col gap-2 p-2 group-data-[collapsible=icon]:h-16 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center',
        className,
      )}
    />
  )
}

type SidebarFooterProps = ComponentProps<'div'>

function SidebarFooter({ className, ...props }: Readonly<SidebarFooterProps>) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      {...props}
      className={cn('flex flex-col gap-2 p-2', className)}
    />
  )
}

type SidebarSeparatorProps = SeparatorProps

function SidebarSeparator({
  className,
  ...props
}: Readonly<SidebarSeparatorProps>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      {...props}
      className={cn('bg-sidebar-border mx-2', className)}
    />
  )
}

type SidebarContentProps = ComponentProps<'div'>

function SidebarContent({
  className,
  ...props
}: Readonly<SidebarContentProps>) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      {...props}
      className={cn(
        'no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-2 group-data-[collapsible=icon]:gap-4 group-data-[collapsible=icon]:overflow-hidden',
        className,
      )}
    />
  )
}

type SidebarGroupProps = ComponentProps<'div'>

function SidebarGroup({ className, ...props }: Readonly<SidebarGroupProps>) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      {...props}
      className={cn('relative flex w-full min-w-0 flex-col', className)}
    />
  )
}

type SidebarGroupLabelProps = useRender.ComponentProps<'div'> &
  ComponentProps<'div'>

function SidebarGroupLabel({
  className,
  render,
  ...props
}: Readonly<SidebarGroupLabelProps>) {
  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        className: cn(
          'text-sidebar-muted flex h-8 shrink-0 items-center rounded-md px-3 py-2 text-xs font-medium outline-none transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-sidebar-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-sidebar-ring [&>svg]:size-4 [&>svg]:shrink-0',
          className,
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-group-label',
      sidebar: 'group-label',
    },
  })
}

type SidebarGroupActionProps = useRender.ComponentProps<'button'> &
  ComponentProps<'button'>

function SidebarGroupAction({
  className,
  render,
  ...props
}: Readonly<SidebarGroupActionProps>) {
  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(
          'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute top-3.5 right-3 flex aspect-square w-5 items-center justify-center rounded-md p-0 outline-none transition-colors group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-sidebar-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-sidebar-ring md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0',
          className,
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-group-action',
      sidebar: 'group-action',
      testid: 'sidebar-group-action',
    },
  })
}

type SidebarGroupContentProps = ComponentProps<'div'>

function SidebarGroupContent({
  className,
  ...props
}: Readonly<SidebarGroupContentProps>) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      {...props}
      className={cn('text-sm', className)}
    />
  )
}

type SidebarMenuProps = ComponentProps<'ul'>

function SidebarMenu({ className, ...props }: Readonly<SidebarMenuProps>) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      {...props}
      className={cn('flex w-full min-w-0 flex-col', className)}
    />
  )
}

type SidebarMenuItemProps = ComponentProps<'li'>

function SidebarMenuItem({
  className,
  ...props
}: Readonly<SidebarMenuItemProps>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      {...props}
      className={cn('group/menu-item relative', className)}
    />
  )
}

const sidebarMenuButtonVariants = cva(
  [
    // Layout & Sizing
    'flex w-full items-center gap-2 overflow-hidden px-3 py-1',
    // Shape & Tokens
    'rounded-md text-sm outline-none transition-colors',
    // Interaction
    'cursor-pointer text-left',
    'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
    'active:bg-sidebar-accent active:text-sidebar-accent-foreground',
    'data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground',
    'data-active:bg-primary data-active:text-primary-foreground',
    'data-active:hover:bg-primary data-active:hover:text-primary-foreground',
    'data-active:font-normal',
    // Focus & States
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-sidebar-ring',
    'data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-sidebar-ring',
    // Disabled
    'disabled:pointer-events-none disabled:opacity-50',
    'aria-disabled:pointer-events-none aria-disabled:opacity-50',
    // Nested & Child Constraints
    'peer/menu-button group/menu-button',
    'group-has-data-[sidebar=menu-action]/menu-item:pr-8',
    'group-data-[collapsible=icon]:h-8! group-data-[collapsible=icon]:w-full!',
    'group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:px-3! group-data-[collapsible=icon]:py-1!',
    'group-data-[collapsible=icon]:[&>span]:hidden',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    '[&>span:last-child]:truncate',
  ],
  {
    variants: {
      variant: {
        default: 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        outline:
          'bg-background hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ring-1 ring-sidebar-border hover:ring-sidebar-accent',
      },
      size: {
        default: 'h-8 text-sm',
        large: 'h-12 text-sm group-data-[collapsible=icon]:p-0!',
        small: 'h-7 text-xs',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

interface SidebarMenuButtonProps
  extends
    ComponentProps<'button'>,
    useRender.ComponentProps<'button'>,
    VariantProps<typeof sidebarMenuButtonVariants> {
  isActive?: boolean
  tooltip?: string | TooltipContentProps
}

function SidebarMenuButton({
  render,
  isActive = false,
  variant = 'default',
  size = 'default',
  tooltip,
  className,
  ...props
}: Readonly<SidebarMenuButtonProps>) {
  const { isMobile, state } = useSidebar()
  const comp = useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(sidebarMenuButtonVariants({ variant, size }), className),
      },
      props,
    ),
    render: !tooltip ? render : <TooltipTrigger render={render} />,
    state: {
      slot: 'sidebar-menu-button',
      sidebar: 'menu-button',
      testid: 'sidebar-menu-button',
      size,
      active: isActive,
    },
  })

  if (!tooltip) return comp

  const tooltipProps =
    typeof tooltip === 'string'
      ? {
          children: tooltip,
        }
      : tooltip

  return (
    <Tooltip>
      {comp}
      <TooltipContent
        side="right"
        align="center"
        hidden={state !== 'collapsed' || isMobile}
        {...tooltipProps}
      />
    </Tooltip>
  )
}

interface SidebarMenuActionProps
  extends ComponentProps<'button'>, useRender.ComponentProps<'button'> {
  showOnHover?: boolean
}

function SidebarMenuAction({
  className,
  render,
  showOnHover = false,
  ...props
}: Readonly<SidebarMenuActionProps>) {
  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        className: cn(
          'text-sidebar-foreground peer-hover/menu-button:text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute top-1.5 right-1 flex aspect-square w-5 items-center justify-center rounded-md p-0 outline-none transition-colors group-data-[collapsible=icon]:hidden peer-data-[size=default]/menu-button:top-1.5 peer-data-[size=large]/menu-button:top-2.5 peer-data-[size=small]/menu-button:top-1 peer-data-[size=lg]/menu-button:top-2.5 peer-data-[size=sm]/menu-button:top-1 after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-sidebar-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-sidebar-ring md:after:hidden [&>svg]:size-4 [&>svg]:shrink-0',
          showOnHover &&
            'peer-data-active/menu-button:text-sidebar-accent-foreground group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 aria-expanded:opacity-100 md:opacity-0',
          className,
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-menu-action',
      sidebar: 'menu-action',
      testid: 'sidebar-menu-action',
    },
  })
}

type SidebarMenuBadgeProps = ComponentProps<'div'>

function SidebarMenuBadge({
  className,
  ...props
}: Readonly<SidebarMenuBadgeProps>) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      {...props}
      className={cn(
        'text-sidebar-foreground peer-hover/menu-button:text-sidebar-accent-foreground peer-data-active/menu-button:text-sidebar-accent-foreground pointer-events-none absolute right-1 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-medium tabular-nums select-none group-data-[collapsible=icon]:hidden peer-data-[size=default]/menu-button:top-1.5 peer-data-[size=large]/menu-button:top-2.5 peer-data-[size=lg]/menu-button:top-2.5 peer-data-[size=sm]/menu-button:top-1 peer-data-[size=small]/menu-button:top-1',
        className,
      )}
    />
  )
}

interface SidebarMenuSkeletonProps extends ComponentProps<'div'> {
  showIcon?: boolean
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: Readonly<SidebarMenuSkeletonProps>) {
  // Random width between 50 to 90%.
  const [width] = useState(() => {
    return `${Math.floor(Math.random() * 40) + 50}%` // NOSONAR typescript:S2245 -- Non-cryptographic UI skeleton width variation
  })

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      {...props}
      className={cn('flex h-8 items-center gap-2 rounded-md px-2', className)}
    >
      {showIcon && (
        <Skeleton
          className="size-4 rounded-md"
          data-sidebar="menu-skeleton-icon"
        />
      )}
      <Skeleton
        className="h-4 max-w-(--skeleton-width) flex-1"
        data-sidebar="menu-skeleton-text"
        style={
          {
            '--skeleton-width': width,
          } as CSSProperties
        }
      />
    </div>
  )
}

type SidebarMenuSubProps = ComponentProps<'ul'>

function SidebarMenuSub({
  className,
  ...props
}: Readonly<SidebarMenuSubProps>) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      {...props}
      className={cn(
        'border-sidebar-border mx-3.5 flex min-w-0 translate-x-px flex-col gap-1 border-l px-2.5 py-0.5 group-data-[collapsible=icon]:hidden',
        className,
      )}
    />
  )
}

type SidebarMenuSubItemProps = ComponentProps<'li'>

function SidebarMenuSubItem({
  className,
  ...props
}: Readonly<SidebarMenuSubItemProps>) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      {...props}
      className={cn('group/menu-sub-item relative', className)}
    />
  )
}

interface SidebarMenuSubButtonProps
  extends ComponentProps<'a'>, useRender.ComponentProps<'a'> {
  size?: 'small' | 'default'
  isActive?: boolean
}

function SidebarMenuSubButton({
  render,
  size = 'default',
  isActive = false,
  className,
  ...props
}: Readonly<SidebarMenuSubButtonProps>) {
  return useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>(
      {
        className: cn(
          'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground [&>svg]:text-sidebar-accent-foreground flex h-7 min-w-0 -translate-x-px items-center gap-2 overflow-hidden rounded-md px-2 outline-none transition-colors group-data-[collapsible=icon]:hidden focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-sidebar-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-sidebar-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:font-medium data-[size=md]:h-8 data-[size=md]:text-sm data-[size=sm]:h-7 data-[size=sm]:text-xs [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0',
          className,
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'sidebar-menu-sub-button',
      sidebar: 'menu-sub-button',
      testid: 'sidebar-menu-sub-button',
      size,
      active: isActive,
    },
  })
}

// --- Components ---
export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
}

// --- Variants ---
export { sidebarMenuButtonVariants }

// --- Types ---
export type {
  SidebarContentProps,
  SidebarContextProps,
  SidebarFooterProps,
  SidebarGroupActionProps,
  SidebarGroupContentProps,
  SidebarGroupLabelProps,
  SidebarGroupProps,
  SidebarHeaderProps,
  SidebarInputProps,
  SidebarInsetProps,
  SidebarMenuActionProps,
  SidebarMenuBadgeProps,
  SidebarMenuButtonProps,
  SidebarMenuItemProps,
  SidebarMenuProps,
  SidebarMenuSkeletonProps,
  SidebarMenuSubButtonProps,
  SidebarMenuSubItemProps,
  SidebarMenuSubProps,
  SidebarProps,
  SidebarProviderProps,
  SidebarRailProps,
  SidebarSeparatorProps,
  SidebarTriggerProps,
}

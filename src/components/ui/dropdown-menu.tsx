import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import { cva, type VariantProps } from 'class-variance-authority'
import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type DropdownMenuProps = MenuPrimitive.Root.Props

function DropdownMenu({ ...props }: Readonly<DropdownMenuProps>) {
  return (
    <MenuPrimitive.Root
      data-slot="dropdown-menu"
      data-testid="dropdown-menu"
      {...props}
    />
  )
}

type DropdownMenuPortalProps = MenuPrimitive.Portal.Props

function DropdownMenuPortal({ ...props }: Readonly<DropdownMenuPortalProps>) {
  return (
    <MenuPrimitive.Portal
      data-slot="dropdown-menu-portal"
      data-testid="dropdown-menu-portal"
      {...props}
    />
  )
}

type DropdownMenuTriggerProps = MenuPrimitive.Trigger.Props

function DropdownMenuTrigger({
  className,
  ...props
}: Readonly<DropdownMenuTriggerProps>) {
  return (
    <MenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      data-testid="dropdown-menu-trigger"
      {...props}

      className={cn('cursor-pointer', className)}
    />
  )
}

type DropdownMenuContentProps = MenuPrimitive.Popup.Props &
  Pick<
    MenuPrimitive.Positioner.Props,
    'align' | 'alignOffset' | 'side' | 'sideOffset'
  >

function DropdownMenuContent({
  align = 'start',
  alignOffset = 0,
  side = 'bottom',
  sideOffset = 4,
  className,
  ...props
}: Readonly<DropdownMenuContentProps>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          data-testid="dropdown-menu-content"
          {...props}
          className={cn(
            'border-border bg-card text-card-foreground data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 z-50 max-h-(--available-height) w-60 min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg border p-0 shadow-md ring-0 duration-100 outline-none data-closed:overflow-hidden',
            className,
          )}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

const dropdownMenuGroupVariants = cva('flex flex-col', {
  variants: {
    variant: {
      default: 'gap-2 p-2',
      header: 'border-b border-border gap-0 p-3',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

type DropdownMenuGroupProps = MenuPrimitive.Group.Props &
  VariantProps<typeof dropdownMenuGroupVariants>

function DropdownMenuGroup({
  className,
  variant = 'default',
  ...props
}: Readonly<DropdownMenuGroupProps>) {
  return (
    <MenuPrimitive.Group
      data-slot="dropdown-menu-group"
      data-testid="dropdown-menu-group"
      data-variant={variant}
      {...props}

      className={cn(dropdownMenuGroupVariants({ variant }), className)}
    />
  )
}

interface DropdownMenuLabelProps extends MenuPrimitive.GroupLabel.Props {
  inset?: boolean
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: Readonly<DropdownMenuLabelProps>) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      data-testid="dropdown-menu-label"
      data-inset={inset}
      {...props}

      className={cn(
        'text-muted-foreground px-1.5 py-1 text-xs font-medium data-inset:pl-7',
        className,
      )}
    />
  )
}

const dropdownMenuItemVariants = cva(
  [
    'group/dropdown-menu-item relative flex h-8 cursor-default items-center gap-2',
    'rounded-md px-3 py-1 text-sm leading-5 tracking-[0.0018em]',
    'outline-none select-none transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring-primary',
    'data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring-primary',
    'data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-7',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: [
          'text-foreground',
          'hover:bg-accent hover:text-accent-foreground',
          'focus-visible:bg-accent focus-visible:text-accent-foreground',
          'data-focus:bg-accent data-focus:text-accent-foreground',
          'data-hover:bg-accent data-hover:text-accent-foreground',
          'not-data-[variant=destructive]:hover:**:text-accent-foreground',
          'not-data-[variant=destructive]:focus-visible:**:text-accent-foreground',
          'not-data-[variant=destructive]:data-focus:**:text-accent-foreground',
          'not-data-[variant=destructive]:data-hover:**:text-accent-foreground',
        ],
        destructive: [
          'text-destructive',
          'hover:bg-destructive hover:text-destructive-foreground hover:**:text-destructive-foreground',
          'focus-visible:bg-destructive focus-visible:text-destructive-foreground focus-visible:**:text-destructive-foreground',
          'data-focus:bg-destructive data-focus:text-destructive-foreground data-focus:**:text-destructive-foreground',
          'data-hover:bg-destructive data-hover:text-destructive-foreground data-hover:**:text-destructive-foreground',
          'focus-visible:outline-ring-error data-focus:outline-ring-error',
        ],
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

interface DropdownMenuItemProps
  extends
    MenuPrimitive.Item.Props,
    VariantProps<typeof dropdownMenuItemVariants> {
  inset?: boolean
}

function DropdownMenuItem({
  className,
  inset,
  variant = 'default',
  ...props
}: Readonly<DropdownMenuItemProps>) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-testid="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      {...props}

      className={cn(dropdownMenuItemVariants({ variant }), className)}
    />
  )
}

type DropdownMenuSubProps = MenuPrimitive.SubmenuRoot.Props

function DropdownMenuSub({ ...props }: Readonly<DropdownMenuSubProps>) {
  return (
    <MenuPrimitive.SubmenuRoot
      data-slot="dropdown-menu-sub"
      data-testid="dropdown-menu-sub"
      {...props}
    />
  )
}

interface DropdownMenuSubTriggerProps
  extends MenuPrimitive.SubmenuTrigger.Props {
  inset?: boolean
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: Readonly<DropdownMenuSubTriggerProps>) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-testid="dropdown-menu-sub-trigger"
      data-inset={inset}
      {...props}

      className={cn(
        'hover:bg-accent hover:text-accent-foreground hover:**:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:**:text-accent-foreground data-focus:bg-accent data-focus:text-accent-foreground data-focus:**:text-accent-foreground data-hover:bg-accent data-hover:text-accent-foreground data-hover:**:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground data-popup-open:**:text-accent-foreground data-open:bg-accent data-open:text-accent-foreground data-open:**:text-accent-foreground',
        'focus-visible:outline-ring-primary data-focus:outline-ring-primary transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        "flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm select-none data-inset:pl-7 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-4" />
    </MenuPrimitive.SubmenuTrigger>
  )
}

function DropdownMenuSubContent({
  align = 'start',
  alignOffset = -3,
  side = 'right',
  sideOffset = 0,
  className,
  ...props
}: Readonly<DropdownMenuContentProps>) {
  return (
    <DropdownMenuContent
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      data-slot="dropdown-menu-sub-content"
      data-testid="dropdown-menu-sub-content"
      {...props}

      className={cn(
        'border-border bg-card text-card-foreground data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 min-w-24 rounded-lg border p-1 shadow-lg duration-100',
        className,
      )}
    />
  )
}

interface DropdownMenuCheckboxItemProps
  extends MenuPrimitive.CheckboxItem.Props {
  inset?: boolean
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  inset,
  ...props
}: Readonly<DropdownMenuCheckboxItemProps>) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      data-testid="dropdown-menu-checkbox-item"
      data-inset={inset}
      checked={checked}
      {...props}

      className={cn(
        'hover:bg-accent hover:text-accent-foreground hover:**:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:**:text-accent-foreground data-focus:bg-accent data-focus:text-accent-foreground data-focus:**:text-accent-foreground data-hover:bg-accent data-hover:text-accent-foreground data-hover:**:text-accent-foreground',
        'focus-visible:outline-ring-primary data-focus:outline-ring-primary transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        "relative flex cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-7 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-checkbox-item-indicator"
        data-testid="dropdown-menu-checkbox-item-indicator"
      >
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon className="size-4" />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  )
}

type DropdownMenuRadioGroupProps = MenuPrimitive.RadioGroup.Props

function DropdownMenuRadioGroup({
  ...props
}: Readonly<DropdownMenuRadioGroupProps>) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      data-testid="dropdown-menu-radio-group"
      {...props}
    />
  )
}

interface DropdownMenuRadioItemProps extends MenuPrimitive.RadioItem.Props {
  inset?: boolean
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  ...props
}: Readonly<DropdownMenuRadioItemProps>) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      data-testid="dropdown-menu-radio-item"
      data-inset={inset}
      {...props}

      className={cn(
        'hover:bg-accent hover:text-accent-foreground hover:**:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:**:text-accent-foreground data-focus:bg-accent data-focus:text-accent-foreground data-focus:**:text-accent-foreground data-hover:bg-accent data-hover:text-accent-foreground data-hover:**:text-accent-foreground',
        'focus-visible:outline-ring-primary data-focus:outline-ring-primary transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        "relative flex cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-7 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-radio-item-indicator"
        data-testid="dropdown-menu-radio-item-indicator"
      >
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon className="size-4" />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  )
}

type DropdownMenuSeparatorProps = MenuPrimitive.Separator.Props

function DropdownMenuSeparator({
  className,
  ...props
}: Readonly<DropdownMenuSeparatorProps>) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      data-testid="dropdown-menu-separator"
      {...props}

      className={cn('bg-border -mx-1 my-1 h-px', className)}
    />
  )
}

type DropdownMenuShortcutProps = ComponentProps<'span'>

function DropdownMenuShortcut({
  className,
  ...props
}: Readonly<DropdownMenuShortcutProps>) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      data-testid="dropdown-menu-shortcut"
      {...props}

      className={cn(
        'text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground group-data-[variant=destructive]/dropdown-menu-item:group-hover/dropdown-menu-item:text-destructive-foreground group-data-[variant=destructive]/dropdown-menu-item:group-focus/dropdown-menu-item:text-destructive-foreground group-data-[variant=destructive]/dropdown-menu-item:group-focus-visible/dropdown-menu-item:text-destructive-foreground group-data-[variant=destructive]/dropdown-menu-item:group-data-focus/dropdown-menu-item:text-destructive-foreground group-data-[variant=destructive]/dropdown-menu-item:group-data-hover/dropdown-menu-item:text-destructive-foreground ml-auto text-xs tracking-widest',
        className,
      )}
    />
  )
}

// --- Components ---
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}

// --- Variants ---
export { dropdownMenuGroupVariants, dropdownMenuItemVariants }

// --- Types ---
export type {
  DropdownMenuCheckboxItemProps,
  DropdownMenuContentProps,
  DropdownMenuGroupProps,
  DropdownMenuItemProps,
  DropdownMenuLabelProps,
  DropdownMenuPortalProps,
  DropdownMenuProps,
  DropdownMenuRadioGroupProps,
  DropdownMenuRadioItemProps,
  DropdownMenuSeparatorProps,
  DropdownMenuShortcutProps,
  DropdownMenuSubProps,
  DropdownMenuSubTriggerProps,
  DropdownMenuTriggerProps,
}

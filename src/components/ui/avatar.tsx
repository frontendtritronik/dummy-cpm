'use client'

import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const avatarVariants = cva(
  'group/avatar bg-primary text-primary-foreground relative flex shrink-0 items-center justify-center select-none',
  {
    variants: {
      size: {
        large:
          'size-12 text-sm leading-5 font-semibold tracking-wide [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-7',
        default:
          'size-10 text-sm leading-5 font-semibold tracking-wide [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-6',
        regular:
          'size-8 text-sm leading-5 font-semibold tracking-wide [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-5',
        small:
          'size-6 text-xs leading-none font-semibold [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
        mini: 'size-5 text-[8px] leading-3 font-medium [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-3',
      },
      roundness: {
        round: 'rounded-full',
        roundrect: 'rounded',
      },
    },
    compoundVariants: [
      {
        size: 'small',
        roundness: 'roundrect',
        className: 'rounded-md',
      },
      {
        size: 'mini',
        roundness: 'roundrect',
        className: 'rounded-sm',
      },
    ],
    defaultVariants: {
      size: 'default',
      roundness: 'round',
    },
  },
)

type AvatarProps = ComponentProps<typeof AvatarPrimitive.Root> &
  VariantProps<typeof avatarVariants>

function Avatar({
  className,
  size = 'default',
  roundness = 'round',
  ...props
}: Readonly<AvatarProps>) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-testid="avatar"
      data-size={size}
      data-roundness={roundness}
      {...props}
      className={cn(avatarVariants({ size, roundness, className }))}
    />
  )
}

type AvatarImageProps = ComponentProps<typeof AvatarPrimitive.Image>

function AvatarImage({ className, ...props }: Readonly<AvatarImageProps>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      data-testid="avatar-image"
      {...props}
      className={cn(
        'aspect-square size-full rounded-[inherit] object-cover',
        className,
      )}
    />
  )
}

type AvatarFallbackProps = ComponentProps<typeof AvatarPrimitive.Fallback>

function AvatarFallback({
  className,
  ...props
}: Readonly<AvatarFallbackProps>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      data-testid="avatar-fallback"
      {...props}
      className={cn(
        'bg-primary text-primary-foreground flex size-full items-center justify-center rounded-[inherit] text-center',
        className,
      )}
    />
  )
}

const avatarBadgeVariants = cva(
  'absolute z-10 size-2 rounded-full select-none group-data-[size=default]/avatar:size-2 group-data-[size=large]/avatar:size-2.5 group-data-[size=mini]/avatar:size-1 group-data-[size=regular]/avatar:size-1.5 group-data-[size=small]/avatar:size-1',
  {
    variants: {
      variant: {
        positive: 'bg-badge-positive',
        negative: 'bg-badge-negative',
        warning: 'bg-badge-warning',
        info: 'bg-badge-info',
      },
      position: {
        auto: [
          'right-0.5 bottom-0.5 group-data-[roundness=round]/avatar:right-0.5 group-data-[roundness=round]/avatar:bottom-0.5 group-data-[size=mini]/avatar:right-px group-data-[size=mini]/avatar:bottom-px',
          'group-data-[roundness=roundrect]/avatar:-top-1 group-data-[roundness=roundrect]/avatar:-right-px group-data-[roundness=roundrect]/avatar:bottom-auto group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-top-1 group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-top-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-right-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-top-px group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:top-0 group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:right-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:top-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:right-0',
        ],
        'top-right': [
          'top-0.5 right-0.5 group-data-[size=mini]/avatar:top-px group-data-[size=mini]/avatar:right-px',
          'group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-top-px group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-top-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-right-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-top-px group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:top-0 group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:right-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:top-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:right-0',
        ],
        'bottom-right': [
          'right-0.5 bottom-0.5 group-data-[size=mini]/avatar:right-px group-data-[size=mini]/avatar:bottom-px',
          'group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=default]/avatar:-bottom-px group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-right-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=large]/avatar:-bottom-0.5 group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-right-px group-data-[roundness=roundrect]/avatar:group-data-[size=mini]/avatar:-bottom-px group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:right-0 group-data-[roundness=roundrect]/avatar:group-data-[size=regular]/avatar:bottom-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:right-0 group-data-[roundness=roundrect]/avatar:group-data-[size=small]/avatar:bottom-0',
        ],
      },
    },
    defaultVariants: {
      variant: 'positive',
      position: 'auto',
    },
  },
)

type AvatarBadgeProps = ComponentProps<'span'> &
  VariantProps<typeof avatarBadgeVariants>

function AvatarBadge({
  className,
  variant = 'positive',
  position = 'auto',
  ...props
}: Readonly<AvatarBadgeProps>) {
  return (
    <span
      data-slot="avatar-badge"
      data-testid="avatar-badge"
      {...props}
      className={cn(avatarBadgeVariants({ variant, position, className }))}
    />
  )
}

type AvatarGroupProps = ComponentProps<'div'>

function AvatarGroup({ className, ...props }: Readonly<AvatarGroupProps>) {
  return (
    <div
      data-slot="avatar-group"
      data-testid="avatar-group"
      {...props}
      className={cn(
        'group/avatar-group *:data-[slot=avatar]:ring-background flex items-center -space-x-2 *:data-[slot=avatar]:ring-2',
        className,
      )}
    />
  )
}

interface AvatarGroupCountProps extends Omit<AvatarProps, 'children'> {
  count: number
  fallbackClassName?: string
}

function AvatarGroupCount({
  count,
  className,
  fallbackClassName,
  size,
  roundness,
  ...props
}: Readonly<AvatarGroupCountProps>) {
  return (
    <Avatar size={size} roundness={roundness} {...props} className={className}>
      <AvatarFallback
        className={cn(
          'bg-primary text-primary-foreground font-semibold',
          fallbackClassName,
        )}
      >
        +{count}
      </AvatarFallback>
    </Avatar>
  )
}

// --- Components ---
export {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
}

// --- Variants ---
export { avatarBadgeVariants, avatarVariants }

// --- Types ---
export type {
  AvatarBadgeProps,
  AvatarFallbackProps,
  AvatarGroupCountProps,
  AvatarGroupProps,
  AvatarImageProps,
  AvatarProps,
}

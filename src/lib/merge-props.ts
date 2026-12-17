import type { Ref } from 'react'

import { cn } from '@/lib/utils'

export type AnyProps = Record<string, unknown>

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null
}

function isRef(val: unknown): val is Ref<unknown> {
  return (
    typeof val === 'function' ||
    (typeof val === 'object' && val !== null && 'current' in val)
  )
}

function isEventHandler(
  key: string,
  val: unknown,
): val is (...args: unknown[]) => void {
  return (
    key.startsWith('on') &&
    key.length > 2 &&
    key[2] === key[2].toUpperCase() &&
    typeof val === 'function'
  )
}

function mergeClassNames(prev: unknown, next: unknown): string {
  const prevClass = typeof prev === 'string' ? prev : undefined
  const nextClass = typeof next === 'string' ? next : undefined
  return cn(prevClass, nextClass)
}

function mergeStyles(prev: unknown, next: unknown) {
  const prevStyle = isObject(prev) ? prev : undefined
  const nextStyle = isObject(next) ? next : undefined
  return { ...prevStyle, ...nextStyle }
}

function mergeRefs(prev: unknown, next: unknown) {
  const prevRef = isRef(prev) ? prev : undefined
  const nextRef = isRef(next) ? next : undefined
  return composeRefs(prevRef, nextRef)
}

function mergeEventHandlers(
  prev: (...args: unknown[]) => void,
  next: (...args: unknown[]) => void,
) {
  return (...args: unknown[]) => {
    prev(...args)
    next(...args)
  }
}

function mergeSlotPropsRecord(prev: unknown, next: unknown) {
  if (!isObject(prev) || !isObject(next)) {
    return next ?? prev
  }

  const merged: Record<string, unknown> = { ...prev }
  for (const slotKey of Object.keys(next)) {
    const prevSlot = merged[slotKey]
    const nextSlot = next[slotKey]

    if (isObject(prevSlot) && isObject(nextSlot)) {
      merged[slotKey] = mergeProps(prevSlot, nextSlot)
    } else if (nextSlot !== undefined) {
      merged[slotKey] = nextSlot
    }
  }
  return merged
}

/**
 * Compose multiple React refs into a single callback ref.
 * Supports callback refs and RefObject instances.
 */
export function composeRefs<T>(...refs: (Ref<T> | undefined | null)[]) {
  return (node: T) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === 'function') {
        ref(node)
      } else if (typeof ref === 'object' && 'current' in ref) {
        ;(ref as { current: T | null }).current = node
      }
    }
  }
}

function mergeSingleProp(
  key: string,
  prevVal: unknown,
  nextVal: unknown,
): unknown {
  if (key === 'className') {
    return mergeClassNames(prevVal, nextVal)
  }
  if (key === 'style') {
    return mergeStyles(prevVal, nextVal)
  }
  if (key === 'ref') {
    return mergeRefs(prevVal, nextVal)
  }
  if (isEventHandler(key, prevVal) && isEventHandler(key, nextVal)) {
    return mergeEventHandlers(prevVal, nextVal)
  }
  if (key === 'slotProps') {
    return mergeSlotPropsRecord(prevVal, nextVal)
  }
  return nextVal
}

function mergeInto(target: AnyProps, source: AnyProps) {
  for (const key of Object.keys(source)) {
    const nextVal = source[key]
    if (nextVal === undefined) continue

    const prevVal = target[key]
    target[key] =
      prevVal === undefined ? nextVal : mergeSingleProp(key, prevVal, nextVal)
  }
}

/**
 * Universal props merger for Tritronik UI components.
 * Merges props from left to right:
 * - className: merged with `cn(...)`
 * - style: merged shallowly `{ ...styleA, ...styleB }`
 * - event handlers (on[A-Z]*): chained sequentially
 * - refs: composed together
 * - slotProps: recursively merged per slot
 * - other props: right overrides left (undefined is ignored)
 */
export function mergeProps<T extends object = Record<string, unknown>>(
  ...propsList: (object | undefined | null)[]
): T {
  const result: Record<string, unknown> = {}

  for (const props of propsList) {
    if (props) {
      mergeInto(result, props as Record<string, unknown>)
    }
  }

  return result as unknown as T
}

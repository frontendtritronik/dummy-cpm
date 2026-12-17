import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merge Tailwind CSS classes with proper precedence handling.
 * Uses clsx for conditional class merging and tailwind-merge to resolve conflicts.
 *
 * @param inputs - Class values to merge (strings, objects, arrays, etc.)
 * @returns Merged class string with Tailwind conflicts resolved
 *
 * @example
 * cn("px-2 py-1", "px-4") // => "py-1 px-4"
 * cn("btn", isActive && "btn-active", "btn-primary") // => "btn btn-active btn-primary"
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Returns the original string if it is non-empty, or `undefined` when nullish or empty (`''`).
 * Preserves empty-string fallback semantics when chained with `??`.
 */
export function nonEmptyString(
  value: string | null | undefined,
): string | undefined {
  if (typeof value !== 'string' || value.length === 0) {
    return undefined
  }
  return value
}

/**
 * Trims a string and returns it if non-empty, or `undefined` when nullish or whitespace-only.
 */
export function trimToUndefined(
  value: string | null | undefined,
): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) {
    return undefined
  }
  return trimmed
}

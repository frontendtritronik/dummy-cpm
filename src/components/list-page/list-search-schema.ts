import { z } from 'zod'

import type { DataTableSortModel } from '@/components/composed/data-table'
import { DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tanstack-table'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validates strict `YYYY-MM-DD` calendar dates (rejects impossible dates like `2026-02-30`).
 */
export const isoDateStringSchema = z
  .string()
  .regex(ISO_DATE_REGEX, 'Date must follow YYYY-MM-DD format')
  .refine((value) => {
    const [yearStr, monthStr, dayStr] = value.split('-')
    const year = Number(yearStr)
    const month = Number(monthStr)
    const day = Number(dayStr)
    const date = new Date(Date.UTC(year, month - 1, day))
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    )
  }, 'Invalid calendar date')

/**
 * Validates an optional date range where `dateFrom <= dateTo` when both bounds exist.
 */
export const dateRangeValueSchema = z
  .object({
    dateFrom: isoDateStringSchema.optional(),
    dateTo: isoDateStringSchema.optional(),
  })
  .refine(
    ({ dateFrom, dateTo }) => !(dateFrom && dateTo && dateFrom > dateTo),
    {
      message: 'Start date must be on or before end date',
      path: ['dateTo'],
    },
  )

/**
 * Converts a validated `YYYY-MM-DD` string into a local midnight `Date` instance.
 */
export function parseIsoDateToDate(value?: string): Date | undefined {
  if (!value || !isoDateStringSchema.safeParse(value).success) return undefined
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/**
 * Formats a `Date` instance into a local `YYYY-MM-DD` ISO date string.
 */
export function formatDateToIsoDate(date?: Date): string | undefined {
  if (!date || Number.isNaN(date.getTime())) return undefined
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Parses a URL `sort` parameter (`field:asc` | `field:desc`) into `DataTableSortModel`.
 */
export function parseSortParamValue(
  value?: string,
  allowedFields?: readonly string[],
): DataTableSortModel {
  if (!value) return null
  const separatorIndex = value.lastIndexOf(':')
  if (separatorIndex <= 0) return null

  const field = value.slice(0, separatorIndex)
  const direction = value.slice(separatorIndex + 1)
  if (direction !== 'asc' && direction !== 'desc') return null
  if (allowedFields && !allowedFields.includes(field)) return null

  return { field, direction }
}

/**
 * Serializes `DataTableSortModel` into a URL-safe `field:asc` | `field:desc` string.
 */
export function formatSortParamValue(
  sort: DataTableSortModel,
): string | undefined {
  if (!sort) return undefined
  return `${sort.field}:${sort.direction}`
}

export interface CreateListSearchSchemaOptions<
  TFiltersShape extends z.ZodRawShape = Record<string, never>,
> {
  pageSizeOptions?: readonly number[]
  defaultPageSize?: number
  sortableFields?: readonly string[]
  filtersSchema?: TFiltersShape
}

function normalizeOptionalIsoDate(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return isoDateStringSchema.safeParse(trimmed).success ? trimmed : undefined
}

export interface BaseListSearchParams {
  page: number
  pageSize: number
  q?: string
  sort?: string
  date?: string
  dateFrom?: string
  dateTo?: string
}

/**
 * Parses URL multi-select enum values from either repeated params (`string[]`) or comma-separated strings,
 * deduplicating and dropping unknown values so malformed URLs recover safely.
 */
export function createMultiEnumSearchSchema<
  const TValues extends readonly [string, ...string[]],
>(allowedValues: TValues) {
  const allowedSet = new Set<string>(allowedValues)
  return z
    .unknown()
    .transform((raw): TValues[number][] | undefined => {
      let candidates: string[] = []
      if (Array.isArray(raw)) {
        candidates = raw.filter(
          (item): item is string => typeof item === 'string',
        )
      } else if (typeof raw === 'string') {
        candidates = raw.split(',').map((item) => item.trim())
      }

      const valid = Array.from(
        new Set(
          candidates.filter((item): item is TValues[number] =>
            allowedSet.has(item),
          ),
        ),
      )

      return valid.length > 0 ? valid : undefined
    })
    .optional()
    .catch(undefined)
}

/**
 * Parses an optional URL boolean flag (`true` | `'true'`), returning `undefined` otherwise.
 */
export const optionalBooleanFlagSearchSchema = z
  .unknown()
  .transform((raw): boolean | undefined =>
    raw === true || raw === 'true' ? true : undefined,
  )
  .optional()
  .catch(undefined)

/**
 * Builds a resilient Zod schema for TanStack Router `validateSearch` that recovers
 * cleanly from malformed page, pageSize, sort, or date/date-range URL query parameters.
 */
export function createListSearchSchema<
  TFiltersShape extends z.ZodRawShape = Record<string, never>,
>({
  pageSizeOptions = DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
  defaultPageSize = 10,
  sortableFields,
  filtersSchema,
}: CreateListSearchSchemaOptions<TFiltersShape> = {}): z.ZodType<
  BaseListSearchParams & z.infer<z.ZodObject<TFiltersShape>>
> {
  const allowedPageSizes = new Set(pageSizeOptions)

  const baseSchema = z.object({
    page: z.coerce.number().int().min(1).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .refine((n) => allowedPageSizes.has(n))
      .catch(defaultPageSize),
    q: z
      .unknown()
      .transform((val) => {
        if (typeof val !== 'string') return undefined
        const trimmed = val.trim()
        return trimmed.length > 0 ? trimmed : undefined
      })
      .catch(undefined),
    sort: z
      .unknown()
      .transform((val) => {
        if (typeof val !== 'string') return undefined
        const parsed = parseSortParamValue(val, sortableFields)
        return parsed ? formatSortParamValue(parsed) : undefined
      })
      .catch(undefined),
    date: z
      .unknown()
      .transform((val) => normalizeOptionalIsoDate(val))
      .catch(undefined),
    dateFrom: z
      .unknown()
      .transform((val) => normalizeOptionalIsoDate(val))
      .catch(undefined),
    dateTo: z
      .unknown()
      .transform((val) => normalizeOptionalIsoDate(val))
      .catch(undefined),
  })

  const extendedSchema = filtersSchema
    ? baseSchema.extend(filtersSchema)
    : baseSchema

  return extendedSchema.transform((data) => {
    const record = data as BaseListSearchParams &
      z.infer<z.ZodObject<TFiltersShape>>
    const rangeCheck = dateRangeValueSchema.safeParse({
      dateFrom: record.dateFrom,
      dateTo: record.dateTo,
    })

    if (!rangeCheck.success) {
      return {
        ...record,
        dateFrom: undefined,
        dateTo: undefined,
      }
    }

    return record
  })
}

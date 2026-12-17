import { z } from 'zod'

import {
  formatSortParamValue,
  parseSortParamValue,
} from '@/components/list-page'
import { DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tanstack-table'

export const JOB_SORTABLE_FIELDS = [
  'jobName',
  'lastRunStartedAt',
  'nextRunAt',
] as const

export type JobSortableField = (typeof JOB_SORTABLE_FIELDS)[number]

export const JOB_SCHEDULE_STATUS_VALUES = [
  'active',
  'paused',
  'stopped',
] as const

export type JobScheduleStatusValue = (typeof JOB_SCHEDULE_STATUS_VALUES)[number]

export const DEFAULT_JOBS_PAGE_SIZE = 10
export const DEFAULT_JOBS_SORT = 'jobName:asc' as const
export const NONE_JOBS_SORT = 'none' as const

const ALLOWED_PAGE_SIZES = new Set<number>(DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS)
const ALLOWED_SCHEDULE_STATUSES = new Set<string>(JOB_SCHEDULE_STATUS_VALUES)

function normalizeOptionalTrimmedString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function extractScheduleStatusCandidates(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string')
  }
  if (typeof raw === 'string') {
    return raw.split(',').map((item) => item.trim())
  }
  return []
}

function parseScheduleStatusSearchParam(
  raw: unknown,
): JobScheduleStatusValue[] | undefined {
  const candidates = extractScheduleStatusCandidates(raw)

  const valid = Array.from(
    new Set(
      candidates
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is JobScheduleStatusValue =>
          ALLOWED_SCHEDULE_STATUSES.has(item),
        ),
    ),
  )

  if (
    valid.length === 0 ||
    valid.length === JOB_SCHEDULE_STATUS_VALUES.length
  ) {
    return undefined
  }

  return valid
}

function parseEpochMsFromString(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isSafeInteger(numeric) && numeric >= 0 ? numeric : undefined
  }
  const parsedMs = Date.parse(trimmed)
  if (!Number.isFinite(parsedMs) || parsedMs < 0) return undefined
  return Math.trunc(parsedMs)
}

function parseEpochMsSearchParam(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    const isValidNumber =
      Number.isFinite(raw) && Number.isSafeInteger(raw) && raw >= 0
    return isValidNumber ? raw : undefined
  }
  if (typeof raw === 'string') {
    return parseEpochMsFromString(raw)
  }
  return undefined
}

export const jobsSearchSchema = z
  .object({
    page: z.coerce.number().int().min(1).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .refine((n) => ALLOWED_PAGE_SIZES.has(n))
      .catch(DEFAULT_JOBS_PAGE_SIZE),
    q: z.unknown().transform(normalizeOptionalTrimmedString).catch(undefined),
    ownerNameContains: z
      .unknown()
      .transform(normalizeOptionalTrimmedString)
      .catch(undefined),
    scheduleStatus: z
      .unknown()
      .transform(parseScheduleStatusSearchParam)
      .catch(undefined),
    nextRunAtStart: z
      .unknown()
      .transform(parseEpochMsSearchParam)
      .catch(undefined),
    nextRunAtEnd: z
      .unknown()
      .transform(parseEpochMsSearchParam)
      .catch(undefined),
    sort: z
      .unknown()
      .transform((raw) => {
        if (typeof raw !== 'string') return DEFAULT_JOBS_SORT
        const trimmed = raw.trim()
        if (!trimmed) return DEFAULT_JOBS_SORT
        if (trimmed.toLowerCase() === NONE_JOBS_SORT) return NONE_JOBS_SORT
        const parsed = parseSortParamValue(trimmed, JOB_SORTABLE_FIELDS)
        return parsed
          ? (formatSortParamValue(parsed) ?? DEFAULT_JOBS_SORT)
          : DEFAULT_JOBS_SORT
      })
      .catch(DEFAULT_JOBS_SORT),
  })
  .transform((data) => {
    if (
      data.nextRunAtStart !== undefined &&
      data.nextRunAtEnd !== undefined &&
      data.nextRunAtStart > data.nextRunAtEnd
    ) {
      return {
        ...data,
        nextRunAtStart: undefined,
        nextRunAtEnd: undefined,
      }
    }
    return data
  })

export type JobsSearchParams = z.infer<typeof jobsSearchSchema>

export function jobsRouteValidateSearch(
  search: Record<string, unknown>,
): JobsSearchParams {
  return jobsSearchSchema.parse(search)
}

import { z } from 'zod'
import {
  formatSortParamValue,
  parseSortParamValue,
} from '@/components/list-page'
import { DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tanstack-table'
import {
  JOB_SCHEDULE_STATUS_VALUES,
  JOB_SORTABLE_FIELDS,
  type JobScheduleStatusValue,
  type JobsSearchParams,
  NONE_JOBS_SORT,
} from './jobs-search.schema'

const JOB_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ALLOWED_PAGE_SIZES = new Set<number>(DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS)
const ALLOWED_SCHEDULE_STATUSES = new Set<string>(JOB_SCHEDULE_STATUS_VALUES)

export function isValidJobUuid(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false
  return JOB_UUID_REGEX.test(value)
}

function normalizeOptionalTrimmedString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function parseOptionalPositiveInt(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isSafeInteger(num) || num < 1) return undefined
  return num
}

function parseOptionalPageSize(raw: unknown): number | undefined {
  const num = parseOptionalPositiveInt(raw)
  if (num === undefined || !ALLOWED_PAGE_SIZES.has(num)) return undefined
  return num
}

function parseOptionalScheduleStatus(
  raw: unknown,
): JobScheduleStatusValue[] | undefined {
  let candidates: string[] = []
  if (Array.isArray(raw)) {
    candidates = raw.filter((item): item is string => typeof item === 'string')
  } else if (typeof raw === 'string') {
    candidates = raw.split(',').map((item) => item.trim())
  }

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

function parseNumericEpochMs(value: number): number | undefined {
  return Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

function parseOptionalEpochMs(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    return parseNumericEpochMs(raw)
  }
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) {
    return parseNumericEpochMs(Number(trimmed))
  }
  const parsedMs = Date.parse(trimmed)
  return Number.isFinite(parsedMs)
    ? parseNumericEpochMs(Math.trunc(parsedMs))
    : undefined
}

function parseOptionalSort(raw: unknown): JobsSearchParams['sort'] | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.toLowerCase() === NONE_JOBS_SORT) return NONE_JOBS_SORT
  const parsed = parseSortParamValue(trimmed, JOB_SORTABLE_FIELDS)
  if (!parsed) return undefined
  return formatSortParamValue(parsed) as JobsSearchParams['sort']
}

export const jobDetailSearchSchema = z
  .object({
    page: z.unknown().transform(parseOptionalPositiveInt).catch(undefined),
    pageSize: z.unknown().transform(parseOptionalPageSize).catch(undefined),
    q: z.unknown().transform(normalizeOptionalTrimmedString).catch(undefined),
    ownerNameContains: z
      .unknown()
      .transform(normalizeOptionalTrimmedString)
      .catch(undefined),
    scheduleStatus: z
      .unknown()
      .transform(parseOptionalScheduleStatus)
      .catch(undefined),
    nextRunAtStart: z
      .unknown()
      .transform(parseOptionalEpochMs)
      .catch(undefined),
    nextRunAtEnd: z.unknown().transform(parseOptionalEpochMs).catch(undefined),
    sort: z.unknown().transform(parseOptionalSort).catch(undefined),
  })
  .transform((data) => {
    const clean: JobDetailSearchParams = {}
    if (data.page !== undefined) clean.page = data.page
    if (data.pageSize !== undefined) clean.pageSize = data.pageSize
    if (data.q !== undefined) clean.q = data.q
    if (data.ownerNameContains !== undefined) {
      clean.ownerNameContains = data.ownerNameContains
    }
    if (data.scheduleStatus !== undefined) {
      clean.scheduleStatus = data.scheduleStatus
    }
    if (
      data.nextRunAtStart !== undefined &&
      data.nextRunAtEnd !== undefined &&
      data.nextRunAtStart > data.nextRunAtEnd
    ) {
      // Drop inverted bounds while keeping other valid origin list context.
    } else {
      if (data.nextRunAtStart !== undefined) {
        clean.nextRunAtStart = data.nextRunAtStart
      }
      if (data.nextRunAtEnd !== undefined) {
        clean.nextRunAtEnd = data.nextRunAtEnd
      }
    }
    if (data.sort !== undefined) clean.sort = data.sort
    return clean
  })

export interface JobDetailSearchParams {
  page?: number
  pageSize?: number
  q?: string
  ownerNameContains?: string
  scheduleStatus?: JobScheduleStatusValue[]
  nextRunAtStart?: number
  nextRunAtEnd?: number
  sort?: JobsSearchParams['sort']
}

export function jobDetailRouteValidateSearch(
  search: Record<string, unknown>,
): JobDetailSearchParams {
  return jobDetailSearchSchema.parse(search)
}

export function toJobsReturnSearchParams(
  detailSearch?: JobDetailSearchParams,
): Partial<JobsSearchParams> | undefined {
  if (!detailSearch) return undefined
  const hasOriginContext = Object.values(detailSearch).some(
    (value) => value !== undefined,
  )
  return hasOriginContext ? { ...detailSearch } : undefined
}

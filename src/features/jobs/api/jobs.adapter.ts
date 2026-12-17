import {
  DEFAULT_JOBS_PAGE_SIZE,
  JOB_SCHEDULE_STATUS_VALUES,
  JOB_SORTABLE_FIELDS,
  type JobsSearchParams,
} from '../lib/jobs-search.schema'
import type {
  JobsListQueryParamsDTO,
  JobsListResponseDTO,
  ApiPageMetaDTO,
  ObservabilityJobDTO,
} from '../types/api.type'
import type {
  JobRunStatus,
  JobScheduleStatus,
  JobsFilterFormValues,
  JobsListQueryParams,
  JobsListResult,
  JobsPageMeta,
  JobSortableField,
  JobSortDirection,
  ObservabilityJob,
} from '../types/domain.type'

const ALLOWED_RUN_STATUSES = new Set<string>([
  'queued',
  'running',
  'failed',
  'success',
])
const ALLOWED_SCHEDULE_STATUSES = new Set<string>(JOB_SCHEDULE_STATUS_VALUES)

function normalizeNullableText(value?: string | null): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeScheduleStatus(value?: string | null): JobScheduleStatus {
  const normalized = normalizeNullableText(value)?.toLowerCase()
  if (normalized && ALLOWED_SCHEDULE_STATUSES.has(normalized)) {
    return normalized as JobScheduleStatus
  }
  return 'stopped'
}

function normalizeRunStatus(value?: string | null): JobRunStatus | null {
  const normalized = normalizeNullableText(value)?.toLowerCase()
  if (normalized && ALLOWED_RUN_STATUSES.has(normalized)) {
    return normalized as JobRunStatus
  }
  return null
}

function normalizeTags(tags?: readonly (string | null)[] | null): string[] {
  if (!Array.isArray(tags)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const tag of tags) {
    const normalized = normalizeNullableText(tag)
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }
  return result
}

function resolveSafeTotalPages(
  rawTotalPages: unknown,
  safeTotalElements: number,
  safeSize: number,
): number {
  if (
    typeof rawTotalPages === 'number' &&
    Number.isFinite(rawTotalPages) &&
    rawTotalPages >= 0
  ) {
    return Math.trunc(rawTotalPages)
  }
  if (safeTotalElements === 0) {
    return 0
  }
  return Math.ceil(safeTotalElements / safeSize)
}

export function toJobsPageMetaModel(
  meta: ApiPageMetaDTO | null | undefined,
  fallbackPage: number,
  fallbackSize: number,
  itemCount: number,
): JobsPageMeta {
  const safeSize =
    typeof meta?.size === 'number' &&
    Number.isFinite(meta.size) &&
    meta.size > 0
      ? Math.trunc(meta.size)
      : Math.max(1, fallbackSize || DEFAULT_JOBS_PAGE_SIZE)

  const safePage =
    typeof meta?.page === 'number' &&
    Number.isFinite(meta.page) &&
    meta.page >= 0
      ? Math.trunc(meta.page) + 1
      : Math.max(1, fallbackPage)

  const safeTotalElements =
    typeof meta?.totalElements === 'number' &&
    Number.isFinite(meta.totalElements) &&
    meta.totalElements >= 0
      ? Math.trunc(meta.totalElements)
      : itemCount

  const safeTotalPages = resolveSafeTotalPages(
    meta?.totalPages,
    safeTotalElements,
    safeSize,
  )

  return {
    page: safePage,
    pageSize: safeSize,
    totalElements: safeTotalElements,
    totalPages: safeTotalPages,
  }
}

export function toObservabilityJobModel(
  dto: ObservabilityJobDTO,
): ObservabilityJob {
  const scheduleStatus = normalizeScheduleStatus(dto.scheduleStatus)
  const lastRunStatus = normalizeRunStatus(dto.lastRunStatus)

  const lastRunStartedAt =
    lastRunStatus === 'queued'
      ? null
      : normalizeNullableText(dto.lastRunStartedAt)

  const nextRunAt =
    scheduleStatus === 'paused' || scheduleStatus === 'stopped'
      ? null
      : normalizeNullableText(dto.nextRunAt)

  return {
    jobId: dto.jobId,
    jobName: dto.jobName.trim(),
    ownerName: normalizeNullableText(dto.ownerName),
    scheduleStatus,
    scheduleType: normalizeNullableText(dto.scheduleType),
    lastModifiedBy: normalizeNullableText(dto.lastModifiedBy),
    lastRunStatus,
    lastRunStartedAt,
    nextRunAt,
    tags: normalizeTags(dto.tags),
  }
}

export function toJobsListModel(
  dto: JobsListResponseDTO,
  fallbackPage = 1,
  fallbackSize = DEFAULT_JOBS_PAGE_SIZE,
): JobsListResult {
  const rawContent = Array.isArray(dto?.data?.content) ? dto.data.content : []
  const items = rawContent.map(toObservabilityJobModel)
  const pageMeta = toJobsPageMetaModel(
    dto?.data?.pageMeta,
    fallbackPage,
    fallbackSize,
    items.length,
  )

  return { items, pageMeta }
}

export function parseJobsSort(sortParam?: string): {
  sortField?: JobSortableField
  sortDir?: JobSortDirection
} {
  if (!sortParam) return {}
  const idx = sortParam.lastIndexOf(':')
  if (idx > 0) {
    const field = sortParam.slice(0, idx)
    const dir = sortParam.slice(idx + 1)
    if (
      (JOB_SORTABLE_FIELDS as readonly string[]).includes(field) &&
      (dir === 'asc' || dir === 'desc')
    ) {
      return {
        sortField: field as JobSortableField,
        sortDir: dir,
      }
    }
  }
  return {}
}

export function normalizeSelectedScheduleStatuses(
  statuses?: readonly string[],
): JobScheduleStatus[] | undefined {
  if (!Array.isArray(statuses) || statuses.length === 0) return undefined
  const valid = Array.from(
    new Set(
      statuses
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is JobScheduleStatus =>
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

export function toJobsQueryParams(
  search: JobsSearchParams,
): JobsListQueryParams {
  const { sortField, sortDir } = parseJobsSort(search.sort)
  const normalizedStatuses = normalizeSelectedScheduleStatuses(
    search.scheduleStatus,
  )

  return {
    page: Math.max(1, search.page),
    pageSize: search.pageSize || DEFAULT_JOBS_PAGE_SIZE,
    q: normalizeNullableText(search.q) ?? undefined,
    ownerNameContains:
      normalizeNullableText(search.ownerNameContains) ?? undefined,
    scheduleStatus: normalizedStatuses,
    nextRunAtStart: search.nextRunAtStart,
    nextRunAtEnd: search.nextRunAtEnd,
    sortField,
    sortDir,
  }
}

export function toJobsApiQueryParams(
  params: JobsListQueryParams,
): JobsListQueryParamsDTO {
  const dto: JobsListQueryParamsDTO = {
    page: Math.max(0, Math.trunc(params.page) - 1),
    size: Math.max(1, Math.trunc(params.pageSize)),
  }

  if (params.sortField) {
    dto.sortBy = params.sortField
    dto.sortDir = params.sortDir ?? 'asc'
  }

  const trimmedSearch = normalizeNullableText(params.q)
  if (trimmedSearch) {
    dto.search = trimmedSearch
  }

  const trimmedOwner = normalizeNullableText(params.ownerNameContains)
  if (trimmedOwner) {
    dto.ownerNameContains = trimmedOwner
  }

  const normalizedStatuses = normalizeSelectedScheduleStatuses(
    params.scheduleStatus,
  )
  if (normalizedStatuses) {
    dto.scheduleStatus = normalizedStatuses
  }

  if (
    typeof params.nextRunAtStart === 'number' &&
    Number.isFinite(params.nextRunAtStart)
  ) {
    dto.nextRunAtStart = Math.trunc(params.nextRunAtStart)
  }

  if (
    typeof params.nextRunAtEnd === 'number' &&
    Number.isFinite(params.nextRunAtEnd)
  ) {
    dto.nextRunAtEnd = Math.trunc(params.nextRunAtEnd)
  }

  return dto
}

export function serializeNextRunRangeValue(
  startMs?: number,
  endMs?: number,
): string | undefined {
  if (startMs === undefined && endMs === undefined) return undefined
  return `${startMs ?? ''}|${endMs ?? ''}`
}

export function parseNextRunRangeValue(value?: string): {
  nextRunAtStart?: number
  nextRunAtEnd?: number
} {
  if (!value?.includes('|')) return {}
  const [rawStart, rawEnd] = value.split('|')
  const start =
    rawStart && /^\d+$/.test(rawStart) ? Number(rawStart) : undefined
  const end = rawEnd && /^\d+$/.test(rawEnd) ? Number(rawEnd) : undefined
  return {
    nextRunAtStart:
      start !== undefined && Number.isSafeInteger(start) ? start : undefined,
    nextRunAtEnd:
      end !== undefined && Number.isSafeInteger(end) ? end : undefined,
  }
}

export function toJobsFilterFormValues(
  search: Pick<
    JobsSearchParams,
    'ownerNameContains' | 'scheduleStatus' | 'nextRunAtStart' | 'nextRunAtEnd'
  >,
): JobsFilterFormValues {
  const normalizedStatuses = normalizeSelectedScheduleStatuses(
    search.scheduleStatus,
  )
  return {
    ownerNameContains:
      normalizeNullableText(search.ownerNameContains) ?? undefined,
    scheduleStatus: normalizedStatuses ?? [...JOB_SCHEDULE_STATUS_VALUES],
    nextRunRange: serializeNextRunRangeValue(
      search.nextRunAtStart,
      search.nextRunAtEnd,
    ),
  }
}

export function countActiveJobFilters(
  search: Pick<
    JobsSearchParams,
    'ownerNameContains' | 'scheduleStatus' | 'nextRunAtStart' | 'nextRunAtEnd'
  >,
): number {
  let count = 0
  if (normalizeNullableText(search.ownerNameContains)) {
    count += 1
  }
  if (normalizeSelectedScheduleStatuses(search.scheduleStatus)) {
    count += 1
  }
  if (
    search.nextRunAtStart !== undefined ||
    search.nextRunAtEnd !== undefined
  ) {
    count += 1
  }
  return count
}

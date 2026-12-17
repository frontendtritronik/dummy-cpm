import {
  type DateTimeRangeBounds,
  parseDateTimeRangeString,
  parseSortParamValue,
  serializeDateTimeRangeString,
} from '@/components/list-page'
import { trimToUndefined } from '@/lib/utils'

import {
  INSTANCE_SORTABLE_FIELDS,
  JOB_RUN_STATUS_VALUES,
  type InstancesSearchParams,
} from '../lib/instances-search.schema'
import type {
  InstancesListQueryParamsDTO,
  InstancesListResponseDTO,
  ObservabilityInstanceDTO,
} from '../types/api.type'
import type {
  InstanceSortableField,
  InstanceSortDirection,
  InstancesFilterFormValues,
  InstancesListQueryParams,
  InstancesListResult,
  JobDetailInstanceSort,
  JobInstanceTriggerType,
  JobRunStatus,
  ObservabilityInstance,
} from '../types/domain.type'

const ALLOWED_STATUS_SET = new Set<string>(JOB_RUN_STATUS_VALUES)

export function buildJobInstanceRowId(
  jobId: string,
  airflowRunId: string,
): string {
  return `${jobId}::${airflowRunId}`
}

export function formatDurationSeconds(
  durationSeconds: number | null | undefined,
): string {
  if (
    typeof durationSeconds !== 'number' ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    return '—'
  }

  const whole = Math.trunc(durationSeconds)
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const seconds = whole % 60

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatRunningType(
  triggerType: JobInstanceTriggerType,
): 'Scheduled' | 'Manual' {
  return triggerType === 'scheduled' ? 'Scheduled' : 'Manual'
}

export function formatTriggeringUser(
  triggerType: JobInstanceTriggerType,
  triggeringUserName: string | null | undefined,
): string {
  if (triggerType === 'scheduled') {
    return '-'
  }
  const trimmed = triggeringUserName?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : '—'
}

export function formatJobVersion(
  jobVersion: number | null | undefined,
): string {
  if (typeof jobVersion !== 'number' || !Number.isFinite(jobVersion)) {
    return '—'
  }
  return String(Math.trunc(jobVersion))
}

function normalizeRunStatus(value: string): JobRunStatus {
  if (
    value === 'queued' ||
    value === 'running' ||
    value === 'failed' ||
    value === 'success'
  ) {
    return value
  }
  return 'queued'
}

function normalizeTriggerType(value: string): JobInstanceTriggerType {
  return value === 'manual' ? 'manual' : 'scheduled'
}

export function toObservabilityInstanceItem(
  dto: ObservabilityInstanceDTO,
): ObservabilityInstance {
  const triggerType = normalizeTriggerType(dto.triggerType)
  const runStatus = normalizeRunStatus(dto.runStatus)
  const isQueued = runStatus === 'queued'
  const durationSeconds = isQueued ? null : dto.durationSeconds

  return {
    id: buildJobInstanceRowId(dto.jobId, dto.airflowRunId),
    jobId: dto.jobId,
    jobName: dto.jobName,
    jobVersion:
      typeof dto.jobVersion === 'number' && Number.isFinite(dto.jobVersion)
        ? Math.trunc(dto.jobVersion)
        : null,
    jobVersionDisplay: formatJobVersion(dto.jobVersion),
    airflowRunId: dto.airflowRunId,
    runStatus,
    startedAt: isQueued ? null : dto.startedAt,
    durationSeconds,
    durationDisplay: isQueued ? '—' : formatDurationSeconds(durationSeconds),
    triggerType,
    runningTypeDisplay: formatRunningType(triggerType),
    triggeringUserName: dto.triggeringUserName ?? null,
    triggeringUserDisplay: formatTriggeringUser(
      triggerType,
      dto.triggeringUserName,
    ),
  }
}

export function toInstancesListModel(
  dto: InstancesListResponseDTO,
): InstancesListResult {
  const rawContent = Array.isArray(dto?.data?.content) ? dto.data.content : []
  const rawMeta = dto?.data?.pageMeta ?? {
    page: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
  }

  const size =
    typeof rawMeta.size === 'number' && rawMeta.size > 0
      ? Math.trunc(rawMeta.size)
      : 10
  const pageZeroBased =
    typeof rawMeta.page === 'number' && rawMeta.page >= 0
      ? Math.trunc(rawMeta.page)
      : 0
  const totalElements =
    typeof rawMeta.totalElements === 'number' && rawMeta.totalElements >= 0
      ? Math.trunc(rawMeta.totalElements)
      : 0
  const totalPages =
    typeof rawMeta.totalPages === 'number' && rawMeta.totalPages >= 0
      ? Math.trunc(rawMeta.totalPages)
      : 0

  return {
    items: rawContent.map(toObservabilityInstanceItem),
    pageMeta: {
      page: pageZeroBased + 1,
      pageSize: size,
      totalElements,
      totalPages,
    },
  }
}

export function parseInstancesSort(sortParam?: string):
  | {
      sortField: InstanceSortableField
      sortDir: InstanceSortDirection
    }
  | undefined {
  if (!sortParam) {
    return undefined
  }
  const parsed = parseSortParamValue(sortParam, INSTANCE_SORTABLE_FIELDS)
  if (!parsed) {
    return undefined
  }
  return {
    sortField: parsed.field as InstanceSortableField,
    sortDir: parsed.direction,
  }
}

export function normalizeSelectedRunStatuses(
  rawValues?: readonly string[],
): JobRunStatus[] | undefined {
  if (!Array.isArray(rawValues) || rawValues.length === 0) {
    return undefined
  }
  const unique = Array.from(
    new Set(
      rawValues
        .map((v) => v.trim().toLowerCase())
        .filter((v): v is JobRunStatus => ALLOWED_STATUS_SET.has(v)),
    ),
  )
  if (unique.length === 0 || unique.length === JOB_RUN_STATUS_VALUES.length) {
    return undefined
  }
  return unique
}

export function parseStartTimeRangeValue(value?: string): DateTimeRangeBounds {
  return parseDateTimeRangeString(value)
}

export function toInstancesQueryParams(
  search: InstancesSearchParams,
): InstancesListQueryParams {
  const parsedSort = parseInstancesSort(search.sort)
  return {
    page: search.page,
    pageSize: search.pageSize,
    q: trimToUndefined(search.q),
    jobNameContains: trimToUndefined(search.jobNameContains),
    runStatus: normalizeSelectedRunStatuses(search.runStatus),
    triggeringUserNameContains: trimToUndefined(
      search.triggeringUserNameContains,
    ),
    startedAtStart: search.startedAtStart,
    startedAtEnd: search.startedAtEnd,
    sortField: parsedSort?.sortField,
    sortDir: parsedSort?.sortDir,
  }
}

export function toInstancesApiQueryParams(
  params: InstancesListQueryParams,
): InstancesListQueryParamsDTO {
  const dto: InstancesListQueryParamsDTO = {
    page: Math.max(0, Math.trunc(params.page) - 1),
    size: Math.max(1, Math.trunc(params.pageSize)),
  }

  const trimmedJobId = params.jobId?.trim()
  if (trimmedJobId) {
    dto.jobId = trimmedJobId
  }

  if (params.sortField) {
    dto.sortBy = params.sortField
    dto.sortDir = params.sortDir ?? 'asc'
  }

  const trimmedSearch = params.q?.trim()
  if (trimmedSearch) {
    dto.search = trimmedSearch
  }

  const trimmedJobName = params.jobNameContains?.trim()
  if (trimmedJobName) {
    dto.jobNameContains = trimmedJobName
  }

  const normalizedStatuses = normalizeSelectedRunStatuses(params.runStatus)
  if (normalizedStatuses) {
    dto.runStatus = normalizedStatuses
  }

  const trimmedTriggeringUser = params.triggeringUserNameContains?.trim()
  if (trimmedTriggeringUser) {
    dto.triggeringUserNameContains = trimmedTriggeringUser
  }

  if (
    typeof params.startedAtStart === 'number' &&
    Number.isFinite(params.startedAtStart)
  ) {
    dto.startedAtStart = Math.trunc(params.startedAtStart)
  }

  if (
    typeof params.startedAtEnd === 'number' &&
    Number.isFinite(params.startedAtEnd)
  ) {
    dto.startedAtEnd = Math.trunc(params.startedAtEnd)
  }

  return dto
}

export function toInstancesFilterFormValues(
  search: InstancesSearchParams,
): InstancesFilterFormValues {
  return {
    jobNameContains: search.jobNameContains,
    runStatus:
      search.runStatus && search.runStatus.length > 0
        ? [...search.runStatus]
        : [...JOB_RUN_STATUS_VALUES],
    triggeringUserNameContains: search.triggeringUserNameContains,
    startTimeRange: serializeDateTimeRangeString(
      search.startedAtStart,
      search.startedAtEnd,
    ),
  }
}

export function countActiveInstanceFilters(
  search: Pick<
    InstancesSearchParams,
    | 'jobNameContains'
    | 'runStatus'
    | 'triggeringUserNameContains'
    | 'startedAtStart'
    | 'startedAtEnd'
  >,
): number {
  let count = 0
  if (search.jobNameContains?.trim()) count += 1
  if (normalizeSelectedRunStatuses(search.runStatus)) count += 1
  if (search.triggeringUserNameContains?.trim()) count += 1
  if (
    search.startedAtStart !== undefined ||
    search.startedAtEnd !== undefined
  ) {
    count += 1
  }
  return count
}

const JOB_DETAIL_STATUS_SORT_ORDER: Record<JobRunStatus, number> = {
  failed: 0,
  queued: 1,
  running: 2,
  success: 3,
}

function compareNullableNumericAscDesc(
  left: number | null,
  right: number | null,
  direction: InstanceSortDirection,
): number {
  const leftValid = typeof left === 'number' && Number.isFinite(left)
  const rightValid = typeof right === 'number' && Number.isFinite(right)
  if (!leftValid && !rightValid) return 0
  if (!leftValid) return 1
  if (!rightValid) return -1
  return direction === 'desc' ? right - left : left - right
}

function compareNullableIsoTimestampAscDesc(
  leftIso: string | null,
  rightIso: string | null,
  direction: InstanceSortDirection,
): number {
  const leftMs = leftIso ? Date.parse(leftIso) : Number.NaN
  const rightMs = rightIso ? Date.parse(rightIso) : Number.NaN
  return compareNullableNumericAscDesc(
    Number.isFinite(leftMs) ? leftMs : null,
    Number.isFinite(rightMs) ? rightMs : null,
    direction,
  )
}

function compareLexicographical(
  left: string,
  right: string,
  direction: InstanceSortDirection,
): number {
  if (left === right) return 0
  const cmp = left < right ? -1 : 1
  return direction === 'desc' ? -cmp : cmp
}

/**
 * Sorts loaded `Last 10 Instances` rows locally without issuing a network request.
 * Status ASC order: Failed -> Queued -> Running -> Success.
 * Null values always sort last, and ties break by `airflowRunId` ascending.
 */
export function sortJobDetailInstances(
  items: readonly ObservabilityInstance[],
  sort: JobDetailInstanceSort | null,
): ObservabilityInstance[] {
  if (!sort) {
    return [...items]
  }
  return [...items].sort((left, right) => {
    let cmp = 0
    switch (sort.field) {
      case 'airflowRunId': {
        cmp = compareLexicographical(
          left.airflowRunId,
          right.airflowRunId,
          sort.direction,
        )
        break
      }
      case 'runStatus': {
        const leftOrder = JOB_DETAIL_STATUS_SORT_ORDER[left.runStatus]
        const rightOrder = JOB_DETAIL_STATUS_SORT_ORDER[right.runStatus]
        cmp =
          sort.direction === 'desc'
            ? rightOrder - leftOrder
            : leftOrder - rightOrder
        break
      }
      case 'startedAt': {
        cmp = compareNullableIsoTimestampAscDesc(
          left.startedAt,
          right.startedAt,
          sort.direction,
        )
        break
      }
      case 'durationSeconds': {
        cmp = compareNullableNumericAscDesc(
          left.durationSeconds,
          right.durationSeconds,
          sort.direction,
        )
        break
      }
    }

    if (cmp !== 0) return cmp
    if (left.airflowRunId === right.airflowRunId) return 0
    return left.airflowRunId < right.airflowRunId ? -1 : 1
  })
}

export type { InstanceQuerySortField } from '../types/domain.type'

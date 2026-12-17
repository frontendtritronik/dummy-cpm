import { HttpResponse, http } from 'msw/http'
import type {
  ObservabilityFieldErrorDTO,
  ObservabilityInstanceDTO,
  ObservabilityInstanceSortByDTO,
  ObservabilityInstanceSortDirDTO,
  ObservabilityJobRunStatusDTO,
} from '../types/api.type'
import {
  monitoringInstancesBadRequestSizeFixture,
  monitoringInstancesSeedFixtures,
  monitoringMetaFixture,
} from './instances.fixtures'

export const UUID_PARAM_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let mockInstancesStore: ObservabilityInstanceDTO[] = [
  ...monitoringInstancesSeedFixtures,
]

export function setMockMonitoringInstances(
  items: ObservabilityInstanceDTO[],
): void {
  mockInstancesStore = [...items]
}

export function resetMockMonitoringInstancesStore(): void {
  mockInstancesStore = [...monitoringInstancesSeedFixtures]
}

function validateInstanceListParams(params: URLSearchParams) {
  const errors: ObservabilityFieldErrorDTO[] = []

  const jobIdValues = params.getAll('jobId')
  let jobId = ''
  if (jobIdValues.length > 1) {
    errors.push({
      field: 'jobId',
      code: 'INVALID_VALUE',
      message: 'jobId must not be repeated',
    })
  } else if (jobIdValues.length === 1) {
    const candidate = jobIdValues[0]?.trim() ?? ''
    if (!candidate || !UUID_PARAM_REGEX.test(candidate)) {
      errors.push({
        field: 'jobId',
        code: 'INVALID_UUID',
        message: 'jobId must be a valid UUID',
      })
    } else {
      jobId = candidate.toLowerCase()
    }
  }

  const rawPage = params.get('page')
  const rawSize = params.get('size')
  const page = rawPage === null ? 0 : parseOptionalIntParam(rawPage)
  const size = rawSize === null ? 10 : parseOptionalIntParam(rawSize)

  if (page === null || Number.isNaN(page) || page < 0) {
    errors.push({
      field: 'page',
      code: 'OUT_OF_RANGE',
      message: 'page must be >= 0',
    })
  }

  if (size === null || Number.isNaN(size) || size < 1 || size > 100) {
    errors.push({
      field: 'size',
      code: 'OUT_OF_RANGE',
      message: 'size must be between 1 and 100',
    })
  }

  const runStatuses = params.getAll('runStatus')
  for (const status of runStatuses) {
    if (
      !status ||
      !VALID_INSTANCE_RUN_STATUSES.has(status as ObservabilityJobRunStatusDTO)
    ) {
      errors.push({
        field: 'runStatus',
        code: 'INVALID_ENUM',
        message: 'runStatus must be queued, running, failed, or success',
      })
    }
  }

  const startedAtStart = parseOptionalIntParam(params.get('startedAtStart'))
  const startedAtEnd = parseOptionalIntParam(params.get('startedAtEnd'))
  const hasInvalidStartTimeRange =
    Number.isNaN(startedAtStart) ||
    Number.isNaN(startedAtEnd) ||
    (startedAtStart !== null &&
      startedAtEnd !== null &&
      startedAtStart > startedAtEnd)

  if (hasInvalidStartTimeRange) {
    errors.push({
      field: 'startedAtStart',
      code: 'INVALID_RANGE',
      message: 'startedAtStart must be <= startedAtEnd',
    })
  }

  return {
    errors,
    jobId,
    page: page ?? 0,
    size: size ?? 10,
    runStatuses,
    startedAtStart,
    startedAtEnd,
  }
}

function resolveInstanceSortParams(params: URLSearchParams): {
  sortBy: ObservabilityInstanceSortByDTO
  sortDir: ObservabilityInstanceSortDirDTO
} {
  const rawSortBy = params.get('sortBy')
  const rawSortDir = params.get('sortDir')

  const sortBy: ObservabilityInstanceSortByDTO =
    rawSortBy &&
    VALID_INSTANCE_SORT_BY.has(rawSortBy as ObservabilityInstanceSortByDTO)
      ? (rawSortBy as ObservabilityInstanceSortByDTO)
      : 'startedAt'

  if (!rawSortBy) {
    return { sortBy, sortDir: 'desc' }
  }

  const sortDir: ObservabilityInstanceSortDirDTO =
    rawSortDir === 'desc' ? 'desc' : 'asc'
  return { sortBy, sortDir }
}

function matchesInstanceStartTimeRange(
  startedAt: string | null,
  startedAtStart: number | null,
  startedAtEnd: number | null,
): boolean {
  if (startedAtStart === null && startedAtEnd === null) {
    return true
  }
  if (!startedAt) {
    return false
  }
  const startedMs = Date.parse(startedAt)
  if (!Number.isFinite(startedMs)) {
    return false
  }
  if (startedAtStart !== null && startedMs < startedAtStart) {
    return false
  }
  if (startedAtEnd !== null && startedMs > startedAtEnd) {
    return false
  }
  return true
}

function matchesInstanceFilters(
  item: ObservabilityInstanceDTO,
  filters: {
    jobId: string
    search: string
    jobNameContains: string
    triggeringUserNameContains: string
    runStatuses: string[]
    startedAtStart: number | null
    startedAtEnd: number | null
  },
): boolean {
  if (filters.jobId && item.jobId.toLowerCase() !== filters.jobId) {
    return false
  }
  if (
    filters.search &&
    !item.airflowRunId.toLowerCase().includes(filters.search)
  ) {
    return false
  }
  if (
    filters.jobNameContains &&
    !item.jobName.toLowerCase().includes(filters.jobNameContains)
  ) {
    return false
  }
  if (
    filters.triggeringUserNameContains &&
    !(item.triggeringUserName ?? '')
      .toLowerCase()
      .includes(filters.triggeringUserNameContains)
  ) {
    return false
  }
  if (
    filters.runStatuses.length > 0 &&
    !filters.runStatuses.includes(item.runStatus)
  ) {
    return false
  }
  return matchesInstanceStartTimeRange(
    item.startedAt,
    filters.startedAtStart,
    filters.startedAtEnd,
  )
}

const VALID_INSTANCE_RUN_STATUSES = new Set<ObservabilityJobRunStatusDTO>([
  'queued',
  'running',
  'failed',
  'success',
])

const VALID_INSTANCE_SORT_BY = new Set<ObservabilityInstanceSortByDTO>([
  'airflowRunId',
  'runStatus',
  'jobName',
  'runCreatedAt',
  'startedAt',
  'durationSeconds',
])

function compareNullableNumbers(
  left: number | null,
  right: number | null,
  dir: ObservabilityInstanceSortDirDTO,
): number {
  if (left === null && right === null) return 0
  if (left === null) return 1
  if (right === null) return -1
  return dir === 'desc' ? right - left : left - right
}

function compareLex(
  left: string,
  right: string,
  dir: ObservabilityInstanceSortDirDTO,
): number {
  if (left === right) return 0
  const cmp = left < right ? -1 : 1
  return dir === 'desc' ? -cmp : cmp
}

function sortInstances(
  items: readonly ObservabilityInstanceDTO[],
  sortBy: ObservabilityInstanceSortByDTO,
  sortDir: ObservabilityInstanceSortDirDTO,
): ObservabilityInstanceDTO[] {
  return [...items].sort((a, b) => {
    let cmp = 0
    if (sortBy === 'airflowRunId') {
      cmp = compareLex(a.airflowRunId, b.airflowRunId, sortDir)
    } else if (sortBy === 'runStatus') {
      cmp = compareLex(a.runStatus, b.runStatus, sortDir)
    } else if (sortBy === 'jobName') {
      cmp = compareLex(a.jobName, b.jobName, sortDir)
    } else if (sortBy === 'runCreatedAt') {
      cmp = compareNullableTimestamp(
        a.runCreatedAt ?? a.startedAt,
        b.runCreatedAt ?? b.startedAt,
        sortDir,
      )
    } else if (sortBy === 'startedAt') {
      cmp = compareNullableTimestamp(a.startedAt, b.startedAt, sortDir)
    } else if (sortBy === 'durationSeconds') {
      cmp = compareNullableNumbers(
        a.durationSeconds,
        b.durationSeconds,
        sortDir,
      )
    }

    if (cmp !== 0) return cmp
    const jobCmp = a.jobId.localeCompare(b.jobId)
    if (jobCmp !== 0) return jobCmp
    return compareLex(a.airflowRunId, b.airflowRunId, 'asc')
  })
}

export function parseOptionalIntParam(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) && Number.isInteger(parsed)
    ? parsed
    : Number.NaN
}

export function compareNullableTimestamp(
  left: string | null,
  right: string | null,
  dir: ObservabilityInstanceSortDirDTO,
): number {
  if (!left && !right) return 0
  if (!left) return 1
  if (!right) return -1
  const diff = Date.parse(left) - Date.parse(right)
  return dir === 'desc' ? -diff : diff
}

export const monitoringInstancesHandlers = [
  http.get('*/api/v1/observability/job-instances', ({ request }) => {
    const url = new URL(request.url)
    const params = url.searchParams
    const {
      errors,
      jobId,
      page,
      size,
      runStatuses,
      startedAtStart,
      startedAtEnd,
    } = validateInstanceListParams(params)

    if (errors.length > 0) {
      return HttpResponse.json(
        {
          ...monitoringInstancesBadRequestSizeFixture,
          instance: '/api/v1/observability/job-instances',
          errors,
        },
        { status: 400 },
      )
    }

    const { sortBy, sortDir } = resolveInstanceSortParams(params)
    const filters = {
      jobId,
      search: params.get('search')?.trim().toLowerCase() ?? '',
      jobNameContains:
        params.get('jobNameContains')?.trim().toLowerCase() ?? '',
      triggeringUserNameContains:
        params.get('triggeringUserNameContains')?.trim().toLowerCase() ?? '',
      runStatuses,
      startedAtStart,
      startedAtEnd,
    }

    const filtered = mockInstancesStore.filter((item) =>
      matchesInstanceFilters(item, filters),
    )

    const sorted = sortInstances(filtered, sortBy, sortDir)
    const totalElements = sorted.length
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size)
    const startIndex = page * size
    const content = sorted.slice(startIndex, startIndex + size)

    return HttpResponse.json({
      code: 'SUCCESS',
      message: 'Records retrieved successfully',
      data: {
        content,
        pageMeta: {
          page,
          size,
          totalElements,
          totalPages,
        },
      },
      meta: monitoringMetaFixture,
    })
  }),
]

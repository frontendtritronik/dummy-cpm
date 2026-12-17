import { HttpResponse, http } from 'msw/http'
import {
  UUID_PARAM_REGEX,
  parseOptionalIntParam,
  compareNullableTimestamp,
} from '@/features/instances/mocks/instances.handlers'
import type {
  ObservabilityFieldErrorDTO,
  ObservabilityJobDTO,
  ObservabilityJobDetailDTO,
  ObservabilityJobScheduleStatusDTO,
  ObservabilityJobSortByDTO,
  ObservabilityJobSortDirDTO,
  UpdateJobMetadataRequestDTO,
} from '../types/api.type'
import {
  monitoringFixtures,
  monitoringJobDetailsSeedFixtures,
  monitoringMetaFixture,
} from './jobs.fixtures'

let mockJobsStore: ObservabilityJobDetailDTO[] =
  monitoringJobDetailsSeedFixtures.map((job) => ({
    ...job,
    tags: [...job.tags],
  }))

export function setMockMonitoringJobDetails(
  items: ObservabilityJobDetailDTO[],
): void {
  mockJobsStore = items.map((job) => ({
    ...job,
    tags: [...job.tags],
  }))
}

export function resetMockMonitoringJobsStore(): void {
  mockJobsStore = monitoringJobDetailsSeedFixtures.map((job) => ({
    ...job,
    tags: [...job.tags],
  }))
}

function toObservabilityJobListItemDTO(
  job: ObservabilityJobDetailDTO,
): ObservabilityJobDTO {
  return {
    jobId: job.jobId,
    jobName: job.jobName,
    ownerName: job.ownerName,
    scheduleStatus: job.scheduleStatus,
    scheduleType: job.scheduleType,
    lastModifiedBy: job.lastModifiedBy,
    lastRunStatus: job.lastRunStatus,
    lastRunStartedAt: job.lastRunStartedAt,
    nextRunAt: job.nextRunAt,
    tags: [...job.tags],
  }
}

function incrementMetadataRevision(currentRevision: string): string {
  let digitStart = currentRevision.length
  while (digitStart > 0) {
    const code = currentRevision.codePointAt(digitStart - 1)
    if (code === undefined || code < 48 || code > 57) break
    digitStart -= 1
  }
  if (digitStart === currentRevision.length) {
    return `${currentRevision}-2`
  }
  const prefix = currentRevision.slice(0, digitStart)
  const nextNumber = Number.parseInt(currentRevision.slice(digitStart), 10) + 1
  return `${prefix}${String(nextNumber)}`
}

function buildPatchErrorResponse(
  status: 400 | 422,
  title: string,
  detail: string,
  instancePath: string,
  code: string,
  errors: ObservabilityFieldErrorDTO[],
) {
  return HttpResponse.json(
    {
      type: '/validation-error',
      title,
      status,
      detail,
      instance: instancePath,
      code,
      meta: monitoringMetaFixture,
      errors,
    },
    { status },
  )
}

function resolvePatchJobName(
  rawJobName: unknown,
  currentJobName: string,
  badRequestErrors: ObservabilityFieldErrorDTO[],
  validationErrors: ObservabilityFieldErrorDTO[],
): string {
  if (rawJobName === undefined) return currentJobName
  if (typeof rawJobName !== 'string') {
    badRequestErrors.push({
      field: 'jobName',
      code: 'INVALID_TYPE',
      message: 'jobName must be a string',
    })
    return currentJobName
  }
  const trimmed = rawJobName.trim()
  if (!trimmed) {
    validationErrors.push({
      field: 'jobName',
      code: 'REQUIRED',
      message: 'jobName is required',
    })
    return currentJobName
  }
  if (trimmed.length > 128) {
    validationErrors.push({
      field: 'jobName',
      code: 'TOO_LONG',
      message: 'jobName must be at most 128 characters',
    })
    return currentJobName
  }
  return trimmed
}

function resolvePatchDescription(
  rawDescription: unknown,
  currentDescription: string | null,
  badRequestErrors: ObservabilityFieldErrorDTO[],
  validationErrors: ObservabilityFieldErrorDTO[],
): string | null {
  if (rawDescription === undefined) return currentDescription
  if (rawDescription === null) return null
  if (typeof rawDescription !== 'string') {
    badRequestErrors.push({
      field: 'description',
      code: 'INVALID_TYPE',
      message: 'description must be a string or null',
    })
    return currentDescription
  }
  if (rawDescription.length > 1000) {
    validationErrors.push({
      field: 'description',
      code: 'TOO_LONG',
      message: 'description must be at most 1000 characters',
    })
    return currentDescription
  }
  return rawDescription.trim() === '' ? null : rawDescription
}

function resolvePatchTags(
  rawTags: unknown,
  currentTags: readonly string[],
  badRequestErrors: ObservabilityFieldErrorDTO[],
  validationErrors: ObservabilityFieldErrorDTO[],
): string[] {
  if (rawTags === undefined) return [...currentTags]
  if (!Array.isArray(rawTags)) {
    badRequestErrors.push({
      field: 'tags',
      code: 'INVALID_TYPE',
      message: 'tags must be an array of strings',
    })
    return [...currentTags]
  }
  if (rawTags.length > 20) {
    validationErrors.push({
      field: 'tags',
      code: 'TOO_MANY_ITEMS',
      message: 'tags must contain at most 20 items',
    })
  }

  const seen = new Set<string>()
  const normalizedTags: string[] = []
  rawTags.forEach((rawTag, index) => {
    if (typeof rawTag !== 'string') {
      badRequestErrors.push({
        field: `tags[${index}]`,
        code: 'INVALID_TYPE',
        message: 'tag must be a string',
      })
      return
    }
    const trimmed = rawTag.trim()
    if (!trimmed) {
      validationErrors.push({
        field: `tags[${index}]`,
        code: 'REQUIRED',
        message: 'tag must not be empty',
      })
      return
    }
    if (trimmed.length > 64) {
      validationErrors.push({
        field: `tags[${index}]`,
        code: 'TOO_LONG',
        message: 'tag must be at most 64 characters',
      })
      return
    }
    if (seen.has(trimmed)) {
      validationErrors.push({
        field: `tags[${index}]`,
        code: 'DUPLICATE',
        message: 'tag must not be duplicated',
      })
      return
    }
    seen.add(trimmed)
    normalizedTags.push(trimmed)
  })
  return normalizedTags
}

const VALID_SCHEDULE_STATUSES = new Set<ObservabilityJobScheduleStatusDTO>([
  'active',
  'paused',
  'stopped',
])

const VALID_SORT_BY = new Set<ObservabilityJobSortByDTO>([
  'jobName',
  'lastRunStartedAt',
  'nextRunAt',
])

function compareJobStrings(left: string, right: string): number {
  return left.localeCompare(right, 'en', { sensitivity: 'base' })
}

function sortJobs(
  items: readonly ObservabilityJobDTO[],
  sortBy: ObservabilityJobSortByDTO,
  sortDir: ObservabilityJobSortDirDTO,
): ObservabilityJobDTO[] {
  return [...items].sort((a, b) => {
    let cmp = 0
    if (sortBy === 'jobName') {
      cmp = compareJobStrings(a.jobName, b.jobName)
      if (sortDir === 'desc') cmp = -cmp
    } else if (sortBy === 'lastRunStartedAt') {
      cmp = compareNullableTimestamp(
        a.lastRunStartedAt,
        b.lastRunStartedAt,
        sortDir,
      )
    } else if (sortBy === 'nextRunAt') {
      cmp = compareNullableTimestamp(a.nextRunAt, b.nextRunAt, sortDir)
    }

    if (cmp !== 0) return cmp
    return compareJobStrings(a.jobId, b.jobId)
  })
}

export const monitoringJobsHandlers = [
  http.get('*/api/v1/observability/jobs', ({ request }) => {
    const url = new URL(request.url)
    const params = url.searchParams

    const rawPage = params.get('page')
    const rawSize = params.get('size')
    const page = rawPage === null ? 0 : parseOptionalIntParam(rawPage)
    const size = rawSize === null ? 10 : parseOptionalIntParam(rawSize)

    if (page === null || Number.isNaN(page) || page < 0) {
      return HttpResponse.json(
        {
          ...monitoringFixtures.badRequestSize,
          errors: [
            {
              field: 'page',
              code: 'OUT_OF_RANGE',
              message: 'page must be >= 0',
            },
          ],
        },
        { status: 400 },
      )
    }

    if (size === null || Number.isNaN(size) || size < 1 || size > 100) {
      return HttpResponse.json(monitoringFixtures.badRequestSize, {
        status: 400,
      })
    }

    const scheduleStatuses = params.getAll('scheduleStatus')
    for (const status of scheduleStatuses) {
      if (
        !status ||
        !VALID_SCHEDULE_STATUSES.has(
          status as ObservabilityJobScheduleStatusDTO,
        )
      ) {
        return HttpResponse.json(
          {
            ...monitoringFixtures.badRequestSize,
            errors: [
              {
                field: 'scheduleStatus',
                code: 'INVALID_ENUM',
                message: 'scheduleStatus must be active, paused, or stopped',
              },
            ],
          },
          { status: 400 },
        )
      }
    }

    const nextRunAtStart = parseOptionalIntParam(params.get('nextRunAtStart'))
    const nextRunAtEnd = parseOptionalIntParam(params.get('nextRunAtEnd'))
    if (
      Number.isNaN(nextRunAtStart) ||
      Number.isNaN(nextRunAtEnd) ||
      (nextRunAtStart !== null &&
        nextRunAtEnd !== null &&
        nextRunAtStart > nextRunAtEnd)
    ) {
      return HttpResponse.json(
        {
          ...monitoringFixtures.badRequestSize,
          errors: [
            {
              field: 'nextRunAtStart',
              code: 'INVALID_RANGE',
              message: 'nextRunAtStart must be <= nextRunAtEnd',
            },
          ],
        },
        { status: 400 },
      )
    }

    const rawSortBy = params.get('sortBy') ?? 'jobName'
    const rawSortDir = params.get('sortDir') ?? 'asc'
    const sortBy: ObservabilityJobSortByDTO = VALID_SORT_BY.has(
      rawSortBy as ObservabilityJobSortByDTO,
    )
      ? (rawSortBy as ObservabilityJobSortByDTO)
      : 'jobName'
    const sortDir: ObservabilityJobSortDirDTO =
      rawSortDir === 'desc' ? 'desc' : 'asc'

    const search = params.get('search')?.trim().toLowerCase() ?? ''
    const ownerContains =
      params.get('ownerNameContains')?.trim().toLowerCase() ?? ''

    const filtered = mockJobsStore
      .map(toObservabilityJobListItemDTO)
      .filter((job) => {
        if (search && !job.jobName.toLowerCase().includes(search)) {
          return false
        }
        if (
          ownerContains &&
          !(job.ownerName ?? '').toLowerCase().includes(ownerContains)
        ) {
          return false
        }
        if (
          scheduleStatuses.length > 0 &&
          !scheduleStatuses.includes(job.scheduleStatus)
        ) {
          return false
        }
        if (nextRunAtStart !== null || nextRunAtEnd !== null) {
          if (!job.nextRunAt) return false
          const nextMs = Date.parse(job.nextRunAt)
          if (nextRunAtStart !== null && nextMs < nextRunAtStart) return false
          if (nextRunAtEnd !== null && nextMs > nextRunAtEnd) return false
        }
        return true
      })

    const sorted = sortJobs(filtered, sortBy, sortDir)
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
  http.get('*/api/v1/observability/jobs/:jobId', ({ params }) => {
    const rawJobId = String(params.jobId ?? '')
    if (!UUID_PARAM_REGEX.test(rawJobId)) {
      return HttpResponse.json(
        {
          ...monitoringFixtures.badRequestSize,
          instance: `/api/v1/observability/jobs/${rawJobId}`,
          errors: [
            {
              field: 'jobId',
              code: 'INVALID_UUID',
              message: 'jobId must be a valid UUID',
            },
          ],
        },
        { status: 400 },
      )
    }

    const normalizedId = rawJobId.toLowerCase()
    const found = mockJobsStore.find(
      (job) => job.jobId.toLowerCase() === normalizedId,
    )
    if (!found) {
      return HttpResponse.json(
        {
          type: '/not-found',
          title: 'Not Found',
          status: 404,
          detail: 'Scheduled job was not found.',
          instance: `/api/v1/observability/jobs/${rawJobId}`,
          code: 'NOT_FOUND',
          meta: monitoringMetaFixture,
        },
        { status: 404 },
      )
    }

    return HttpResponse.json({
      code: 'SUCCESS',
      message: 'Record retrieved successfully',
      data: {
        ...found,
        tags: [...found.tags],
      },
      meta: monitoringMetaFixture,
    })
  }),
  http.patch(
    '*/api/v1/observability/jobs/:jobId',
    async ({ params, request }) => {
      const rawJobId = String(params.jobId ?? '')
      const instancePath = `/api/v1/observability/jobs/${rawJobId}`
      if (!UUID_PARAM_REGEX.test(rawJobId)) {
        return HttpResponse.json(
          {
            ...monitoringFixtures.badRequestSize,
            instance: instancePath,
            errors: [
              {
                field: 'jobId',
                code: 'INVALID_UUID',
                message: 'jobId must be a valid UUID',
              },
            ],
          },
          { status: 400 },
        )
      }

      let rawBody: unknown
      try {
        rawBody = await request.json()
      } catch {
        return HttpResponse.json(
          {
            ...monitoringFixtures.badRequestSize,
            instance: instancePath,
            detail: 'Request body must be valid JSON.',
            errors: [],
          },
          { status: 400 },
        )
      }

      if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return HttpResponse.json(
          {
            ...monitoringFixtures.badRequestSize,
            instance: instancePath,
            detail: 'Request body must be a JSON object.',
            errors: [],
          },
          { status: 400 },
        )
      }

      const body = rawBody as Partial<UpdateJobMetadataRequestDTO>
      const normalizedId = rawJobId.toLowerCase()
      const currentIndex = mockJobsStore.findIndex(
        (job) => job.jobId.toLowerCase() === normalizedId,
      )
      if (currentIndex === -1) {
        return HttpResponse.json(
          {
            type: '/not-found',
            title: 'Not Found',
            status: 404,
            detail: 'Scheduled job was not found.',
            instance: instancePath,
            code: 'NOT_FOUND',
            meta: monitoringMetaFixture,
          },
          { status: 404 },
        )
      }

      const currentJob = mockJobsStore[currentIndex]
      if (
        typeof body.expectedMetadataRevision !== 'string' ||
        !body.expectedMetadataRevision.trim()
      ) {
        return HttpResponse.json(
          {
            type: '/validation-error',
            title: 'Bad Request',
            status: 400,
            detail: 'expectedMetadataRevision is required.',
            instance: instancePath,
            code: 'BAD_REQUEST',
            meta: monitoringMetaFixture,
            errors: [
              {
                field: 'expectedMetadataRevision',
                code: 'REQUIRED',
                message: 'expectedMetadataRevision is required',
              },
            ],
          },
          { status: 400 },
        )
      }

      if (body.expectedMetadataRevision !== currentJob.metadataRevision) {
        return HttpResponse.json(
          {
            type: '/conflict',
            title: 'Conflict',
            status: 409,
            detail: 'Job metadata revision does not match the latest revision.',
            instance: instancePath,
            code: 'CONFLICT',
            meta: monitoringMetaFixture,
          },
          { status: 409 },
        )
      }

      const badRequestErrors: ObservabilityFieldErrorDTO[] = []
      const validationErrors: ObservabilityFieldErrorDTO[] = []

      const nextJobName = resolvePatchJobName(
        body.jobName,
        currentJob.jobName,
        badRequestErrors,
        validationErrors,
      )
      const nextDescription = resolvePatchDescription(
        body.description,
        currentJob.description,
        badRequestErrors,
        validationErrors,
      )
      const nextTags = resolvePatchTags(
        body.tags,
        currentJob.tags,
        badRequestErrors,
        validationErrors,
      )

      if (badRequestErrors.length > 0) {
        return buildPatchErrorResponse(
          400,
          'Bad Request',
          'Validation failed for request payload.',
          instancePath,
          'BAD_REQUEST',
          badRequestErrors,
        )
      }

      if (validationErrors.length > 0) {
        return buildPatchErrorResponse(
          422,
          'Unprocessable Entity',
          'Validation failed for job metadata.',
          instancePath,
          'VALIDATION_ERROR',
          validationErrors,
        )
      }

      const updatedJob: ObservabilityJobDetailDTO = {
        ...currentJob,
        jobName: nextJobName,
        description: nextDescription,
        tags: nextTags,
        lastModifiedBy: 'Demo Operator',
        metadataRevision: incrementMetadataRevision(
          currentJob.metadataRevision,
        ),
      }

      mockJobsStore[currentIndex] = updatedJob

      return HttpResponse.json({
        code: 'SUCCESS',
        message: 'Job configuration updated successfully',
        data: {
          ...updatedJob,
          tags: [...updatedJob.tags],
        },
        meta: monitoringMetaFixture,
      })
    },
  ),
]

import { apiClient } from '@/lib/axios'
import type {
  JobsListQueryParamsDTO,
  JobsListResponseDTO,
} from '../types/api.type'
import type { JobsListQueryParams } from '../types/domain.type'
import { toJobsApiQueryParams } from './jobs.adapter'

export function serializeJobsQueryParams(dto: JobsListQueryParamsDTO): string {
  const searchParams = new URLSearchParams()

  if (dto.page !== undefined) {
    searchParams.set('page', String(dto.page))
  }
  if (dto.size !== undefined) {
    searchParams.set('size', String(dto.size))
  }
  if (dto.search) {
    searchParams.set('search', dto.search)
  }
  if (dto.ownerNameContains) {
    searchParams.set('ownerNameContains', dto.ownerNameContains)
  }
  if (Array.isArray(dto.scheduleStatus)) {
    for (const status of dto.scheduleStatus) {
      searchParams.append('scheduleStatus', status)
    }
  }
  if (dto.nextRunAtStart !== undefined) {
    searchParams.set('nextRunAtStart', String(dto.nextRunAtStart))
  }
  if (dto.nextRunAtEnd !== undefined) {
    searchParams.set('nextRunAtEnd', String(dto.nextRunAtEnd))
  }
  if (dto.sortBy) {
    searchParams.set('sortBy', dto.sortBy)
  }
  if (dto.sortDir) {
    searchParams.set('sortDir', dto.sortDir)
  }

  return searchParams.toString()
}

export function fetchMonitoringJobs(
  params: JobsListQueryParams,
  signal?: AbortSignal,
): Promise<JobsListResponseDTO> {
  const dto = toJobsApiQueryParams(params)

  return apiClient.get<never, JobsListResponseDTO>('/v1/observability/jobs', {
    params: dto,
    paramsSerializer: {
      serialize: (rawParams) =>
        serializeJobsQueryParams(rawParams as JobsListQueryParamsDTO),
    },
    signal,
  })
}

import { apiClient } from '@/lib/axios'

import type {
  InstancesListQueryParamsDTO,
  InstancesListResponseDTO,
} from '../types/api.type'
import type { InstancesListQueryParams } from '../types/domain.type'
import { toInstancesApiQueryParams } from './instances.adapter'

export function serializeInstancesQueryParams(
  dto: InstancesListQueryParamsDTO,
): string {
  const parts: string[] = []
  const push = (key: string, value: string) => {
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
  }

  if (dto.jobId) {
    push('jobId', dto.jobId)
  }
  if (dto.page !== undefined) {
    push('page', String(dto.page))
  }
  if (dto.size !== undefined) {
    push('size', String(dto.size))
  }
  if (dto.sortBy) {
    push('sortBy', dto.sortBy)
  }
  if (dto.sortDir) {
    push('sortDir', dto.sortDir)
  }
  if (dto.search) {
    push('search', dto.search)
  }
  if (dto.jobNameContains) {
    push('jobNameContains', dto.jobNameContains)
  }
  if (Array.isArray(dto.runStatus)) {
    for (const status of dto.runStatus) {
      push('runStatus', status)
    }
  }
  if (dto.triggeringUserNameContains) {
    push('triggeringUserNameContains', dto.triggeringUserNameContains)
  }
  if (dto.startedAtStart !== undefined) {
    push('startedAtStart', String(dto.startedAtStart))
  }
  if (dto.startedAtEnd !== undefined) {
    push('startedAtEnd', String(dto.startedAtEnd))
  }

  return parts.join('&')
}

export function fetchMonitoringInstances(
  params: InstancesListQueryParams,
  signal?: AbortSignal,
): Promise<InstancesListResponseDTO> {
  const dto = toInstancesApiQueryParams(params)

  return apiClient.get<never, InstancesListResponseDTO>(
    '/v1/observability/job-instances',
    {
      params: dto,
      paramsSerializer: {
        serialize: (rawParams) =>
          serializeInstancesQueryParams(
            rawParams as InstancesListQueryParamsDTO,
          ),
      },
      signal,
    },
  )
}

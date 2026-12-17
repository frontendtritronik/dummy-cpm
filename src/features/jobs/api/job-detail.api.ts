import { apiClient } from '@/lib/axios'
import type {
  ObservabilityJobDetailSuccessDTO,
  UpdateJobMetadataRequestDTO,
} from '../types/api.type'

export function fetchMonitoringJobDetail(
  jobId: string,
  signal?: AbortSignal,
): Promise<ObservabilityJobDetailSuccessDTO> {
  return apiClient.get<never, ObservabilityJobDetailSuccessDTO>(
    `/v1/observability/jobs/${encodeURIComponent(jobId)}`,
    { signal },
  )
}

export function patchMonitoringJobDetail(
  jobId: string,
  payload: UpdateJobMetadataRequestDTO,
  signal?: AbortSignal,
): Promise<ObservabilityJobDetailSuccessDTO> {
  return apiClient.patch<
    UpdateJobMetadataRequestDTO,
    ObservabilityJobDetailSuccessDTO
  >(`/v1/observability/jobs/${encodeURIComponent(jobId)}`, payload, {
    signal,
  })
}

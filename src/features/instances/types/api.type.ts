import type { ObservabilityMetaDTO } from '@/lib/observability-problem'

export type {
  ObservabilityFieldErrorDTO,
  ObservabilityProblemDTO,
  ObservabilityMetaDTO,
} from '@/lib/observability-problem'

export type ObservabilityJobRunStatusDTO =
  'queued' | 'running' | 'failed' | 'success'

export type ObservabilityInstanceTriggerTypeDTO = 'scheduled' | 'manual'

export type ObservabilityInstanceSortByDTO =
  | 'airflowRunId'
  | 'runStatus'
  | 'jobName'
  | 'startedAt'
  | 'durationSeconds'
  | 'runCreatedAt'

export type ObservabilityInstanceSortDirDTO = 'asc' | 'desc'

export interface ApiPageMetaDTO {
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface ObservabilityInstanceDTO {
  jobId: string
  jobName: string
  jobVersion: number | null
  airflowRunId: string
  runStatus: ObservabilityJobRunStatusDTO
  runCreatedAt?: string | null
  startedAt: string | null
  durationSeconds: number | null
  triggerType: ObservabilityInstanceTriggerTypeDTO
  triggeringUserName: string | null
}

export interface InstancesListResponseDTO {
  code: string
  message: string
  data: {
    content: ObservabilityInstanceDTO[]
    pageMeta: ApiPageMetaDTO
  }
  meta: ObservabilityMetaDTO
}

export interface InstancesListQueryParamsDTO {
  jobId?: string
  page?: number
  size?: number
  search?: string
  jobNameContains?: string
  runStatus?: ObservabilityJobRunStatusDTO[]
  triggeringUserNameContains?: string
  startedAtStart?: number
  startedAtEnd?: number
  sortBy?: ObservabilityInstanceSortByDTO
  sortDir?: ObservabilityInstanceSortDirDTO
}

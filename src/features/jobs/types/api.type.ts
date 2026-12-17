import type { ObservabilityMetaDTO } from '@/lib/observability-problem'

export type {
  ObservabilityFieldErrorDTO,
  ObservabilityProblemDTO,
  ObservabilityMetaDTO,
} from '@/lib/observability-problem'

export type ObservabilityJobScheduleStatusDTO = 'active' | 'paused' | 'stopped'

export type ObservabilityJobRunStatusDTO =
  'queued' | 'running' | 'failed' | 'success'

export type ObservabilityJobSortByDTO =
  'jobName' | 'lastRunStartedAt' | 'nextRunAt'

export type ObservabilityJobSortDirDTO = 'asc' | 'desc'

export interface ObservabilityJobDTO {
  jobId: string
  jobName: string
  ownerName: string | null
  scheduleStatus: ObservabilityJobScheduleStatusDTO
  scheduleType: string | null
  lastModifiedBy: string | null
  lastRunStatus: ObservabilityJobRunStatusDTO | null
  lastRunStartedAt: string | null
  nextRunAt: string | null
  tags: string[]
}

export interface ApiPageMetaDTO {
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface JobsListResponseDTO {
  code: string
  message: string
  data: {
    content: ObservabilityJobDTO[]
    pageMeta: ApiPageMetaDTO
  }
  meta: ObservabilityMetaDTO
}

export interface JobsListQueryParamsDTO {
  page?: number
  size?: number
  search?: string
  ownerNameContains?: string
  scheduleStatus?: ObservabilityJobScheduleStatusDTO[]
  nextRunAtStart?: number
  nextRunAtEnd?: number
  sortBy?: ObservabilityJobSortByDTO
  sortDir?: ObservabilityJobSortDirDTO
}

export interface ObservabilityJobDetailDTO {
  jobId: string
  jobName: string
  description: string | null
  ownerName: string | null
  scheduleType: string | null
  scheduleStatus: ObservabilityJobScheduleStatusDTO
  nextRunAt: string | null
  lastRunStatus: ObservabilityJobRunStatusDTO | null
  lastRunStartedAt: string | null
  jobVersion: number | null
  tags: string[]
  lastModifiedBy: string | null
  metadataRevision: string
}

export interface ObservabilityJobDetailSuccessDTO {
  code: string
  message: string
  data: ObservabilityJobDetailDTO
  meta: ObservabilityMetaDTO
}

export interface UpdateJobMetadataRequestDTO {
  expectedMetadataRevision: string
  jobName?: string
  description?: string | null
  tags?: string[]
}

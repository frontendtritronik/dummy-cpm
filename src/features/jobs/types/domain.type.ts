import type { JobRunStatus } from '@/features/instances'

export type { JobRunStatus }

export type JobScheduleStatus = 'active' | 'paused' | 'stopped'

export type JobSortableField = 'jobName' | 'lastRunStartedAt' | 'nextRunAt'

export type JobSortDirection = 'asc' | 'desc'

export interface ObservabilityJob {
  jobId: string
  jobName: string
  ownerName: string | null
  scheduleStatus: JobScheduleStatus
  scheduleType: string | null
  lastModifiedBy: string | null
  lastRunStatus: JobRunStatus | null
  lastRunStartedAt: string | null
  nextRunAt: string | null
  tags: readonly string[]
}

export interface JobsPageMeta {
  /** 1-based page number used by UI components. */
  page: number
  pageSize: number
  totalElements: number
  totalPages: number
}

export interface JobsListResult {
  items: ObservabilityJob[]
  pageMeta: JobsPageMeta
}

export interface JobsListQueryParams {
  /** 1-based page number. */
  page: number
  pageSize: number
  q?: string
  ownerNameContains?: string
  scheduleStatus?: readonly JobScheduleStatus[]
  nextRunAtStart?: number
  nextRunAtEnd?: number
  sortField?: JobSortableField
  sortDir?: JobSortDirection
}

export interface JobsFilterFormValues {
  ownerNameContains?: string
  scheduleStatus?: string[]
  nextRunRange?: string
  [key: string]: string | string[] | boolean | undefined
}

export interface ObservabilityJobDetail {
  jobId: string
  jobName: string
  description: string | null
  ownerName: string | null
  scheduleType: string | null
  scheduleStatus: JobScheduleStatus
  nextRunAt: string | null
  lastRunStatus: JobRunStatus | null
  lastRunStartedAt: string | null
  jobVersion: number | null
  tags: readonly string[]
  lastModifiedBy: string | null
  metadataRevision: string
}

export interface JobConfigurationFormValues {
  jobName: string
  description: string
  tags: string[]
}

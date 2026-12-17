export type JobRunStatus = 'queued' | 'running' | 'failed' | 'success'

export type JobInstanceTriggerType = 'scheduled' | 'manual'

export type InstanceSortableField =
  'airflowRunId' | 'runStatus' | 'jobName' | 'startedAt' | 'durationSeconds'

export type InstanceQuerySortField = InstanceSortableField | 'runCreatedAt'

export type InstanceSortDirection = 'asc' | 'desc'

export type JobDetailInstanceSortableField =
  'airflowRunId' | 'runStatus' | 'startedAt' | 'durationSeconds'

export interface JobDetailInstanceSort {
  field: JobDetailInstanceSortableField
  direction: InstanceSortDirection
}

export interface ObservabilityInstance {
  id: string
  jobId: string
  jobName: string
  jobVersion: number | null
  jobVersionDisplay: string
  airflowRunId: string
  runStatus: JobRunStatus
  startedAt: string | null
  durationSeconds: number | null
  durationDisplay: string
  triggerType: JobInstanceTriggerType
  runningTypeDisplay: 'Scheduled' | 'Manual'
  triggeringUserName: string | null
  triggeringUserDisplay: string
}

export interface InstancesPageMeta {
  /** 1-based page number used by UI components. */
  page: number
  pageSize: number
  totalElements: number
  totalPages: number
}

export interface InstancesListResult {
  items: ObservabilityInstance[]
  pageMeta: InstancesPageMeta
}

export interface InstancesListQueryParams {
  jobId?: string
  /** 1-based page number. */
  page: number
  pageSize: number
  q?: string
  jobNameContains?: string
  runStatus?: readonly JobRunStatus[]
  triggeringUserNameContains?: string
  startedAtStart?: number
  startedAtEnd?: number
  sortField?: InstanceQuerySortField
  sortDir?: InstanceSortDirection
}

export interface InstancesFilterFormValues {
  jobNameContains?: string
  runStatus?: string[]
  triggeringUserNameContains?: string
  startTimeRange?: string
  [key: string]: string | string[] | boolean | undefined
}

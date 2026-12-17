import type {
  ObservabilityJobDetailDTO,
  ObservabilityJobDetailSuccessDTO,
} from '../types/api.type'
import type {
  JobConfigurationFormValues,
  JobRunStatus,
  JobScheduleStatus,
  ObservabilityJobDetail,
} from '../types/domain.type'

const ALLOWED_SCHEDULE_STATUSES = new Set<JobScheduleStatus>([
  'active',
  'paused',
  'stopped',
])

const ALLOWED_RUN_STATUSES = new Set<JobRunStatus>([
  'queued',
  'running',
  'failed',
  'success',
])

function normalizeNullableTrimmed(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeNullablePreserved(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null
  return value.trim().length > 0 ? value : null
}

function normalizeScheduleStatus(
  value: string | null | undefined,
): JobScheduleStatus {
  const normalized = normalizeNullableTrimmed(value)?.toLowerCase()
  if (
    normalized &&
    ALLOWED_SCHEDULE_STATUSES.has(normalized as JobScheduleStatus)
  ) {
    return normalized as JobScheduleStatus
  }
  return 'stopped'
}

function normalizeRunStatus(
  value: string | null | undefined,
): JobRunStatus | null {
  const normalized = normalizeNullableTrimmed(value)?.toLowerCase()
  if (normalized && ALLOWED_RUN_STATUSES.has(normalized as JobRunStatus)) {
    return normalized as JobRunStatus
  }
  return null
}

function normalizeJobVersion(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const truncated = Math.trunc(value)
  return truncated >= 1 ? truncated : null
}

function normalizeOrderedTags(
  tags: readonly string[] | null | undefined,
): string[] {
  if (!Array.isArray(tags)) return []
  return tags.filter((tag): tag is string => typeof tag === 'string')
}

export function toObservabilityJobDetailModel(
  dto: ObservabilityJobDetailDTO,
): ObservabilityJobDetail {
  const scheduleStatus = normalizeScheduleStatus(dto.scheduleStatus)
  const lastRunStatus = normalizeRunStatus(dto.lastRunStatus)
  const nextRunAt =
    scheduleStatus === 'paused' || scheduleStatus === 'stopped'
      ? null
      : (dto.nextRunAt ?? null)
  const lastRunStartedAt =
    lastRunStatus === null || lastRunStatus === 'queued'
      ? null
      : (dto.lastRunStartedAt ?? null)

  return {
    jobId: dto.jobId,
    jobName: dto.jobName,
    description: normalizeNullablePreserved(dto.description),
    ownerName: normalizeNullableTrimmed(dto.ownerName),
    scheduleType: normalizeNullableTrimmed(dto.scheduleType),
    scheduleStatus,
    nextRunAt,
    lastRunStatus,
    lastRunStartedAt,
    jobVersion: normalizeJobVersion(dto.jobVersion),
    tags: normalizeOrderedTags(dto.tags),
    lastModifiedBy: normalizeNullableTrimmed(dto.lastModifiedBy),
    metadataRevision: dto.metadataRevision,
  }
}

export function toObservabilityJobDetailFromResponse(
  response: ObservabilityJobDetailSuccessDTO,
): ObservabilityJobDetail {
  return toObservabilityJobDetailModel(response.data)
}

export function getOwnerInitials(ownerName: string | null | undefined): string {
  const trimmed = ownerName?.trim()
  if (!trimmed) return ''
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  const first = parts[0]?.[0] ?? ''
  const last = parts.at(-1)?.[0] ?? ''
  return `${first}${last}`.toUpperCase()
}

export function formatJobHeaderSchedule(
  scheduleType: string | null | undefined,
  translatePeriodically: (schedule: string) => string,
  fallback: string,
): string {
  const trimmed = scheduleType?.trim()
  if (!trimmed) return fallback
  return translatePeriodically(trimmed.toLowerCase())
}

export function toJobConfigurationBaseline(
  detail: Pick<ObservabilityJobDetail, 'jobName' | 'description' | 'tags'>,
): JobConfigurationFormValues {
  return {
    jobName: detail.jobName,
    description: detail.description ?? '',
    tags: [...detail.tags],
  }
}

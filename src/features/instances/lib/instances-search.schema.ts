import { z } from 'zod'

import {
  formatSortParamValue,
  parseSortParamValue,
} from '@/components/list-page'
import { DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tanstack-table'

import type { JobRunStatus } from '../types/domain.type'

export const INSTANCE_SORTABLE_FIELDS = [
  'airflowRunId',
  'runStatus',
  'jobName',
  'startedAt',
  'durationSeconds',
] as const

export type InstanceSortableFieldValue =
  (typeof INSTANCE_SORTABLE_FIELDS)[number]

export const JOB_RUN_STATUS_VALUES: readonly JobRunStatus[] = [
  'queued',
  'running',
  'failed',
  'success',
] as const

export const DEFAULT_INSTANCES_PAGE_SIZE = 10

const ALLOWED_PAGE_SIZES = new Set<number>(DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS)
const ALLOWED_RUN_STATUSES = new Set<string>(JOB_RUN_STATUS_VALUES)

function normalizeOptionalTrimmedString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function extractStatusCandidates(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string')
  }
  if (typeof raw === 'string') {
    return raw.split(',').map((item) => item.trim())
  }
  return []
}

function parseRunStatusSearchParam(raw: unknown): JobRunStatus[] | undefined {
  const candidates = extractStatusCandidates(raw)
  const valid = Array.from(
    new Set(
      candidates
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is JobRunStatus => ALLOWED_RUN_STATUSES.has(item)),
    ),
  )

  if (valid.length === 0 || valid.length === JOB_RUN_STATUS_VALUES.length) {
    return undefined
  }

  return valid
}

function parseEpochMsFromString(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isSafeInteger(numeric) && numeric >= 0 ? numeric : undefined
  }
  const parsedMs = Date.parse(trimmed)
  if (!Number.isFinite(parsedMs) || parsedMs < 0) return undefined
  return Math.trunc(parsedMs)
}

function parseEpochMsSearchParam(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    const isValidNumber =
      Number.isFinite(raw) && Number.isSafeInteger(raw) && raw >= 0
    return isValidNumber ? raw : undefined
  }
  if (typeof raw === 'string') {
    return parseEpochMsFromString(raw)
  }
  return undefined
}

export const instancesSearchSchema = z
  .object({
    page: z
      .unknown()
      .optional()
      .transform((raw) => {
        const parsed = z.coerce.number().int().min(1).safeParse(raw)
        return parsed.success ? parsed.data : 1
      }),
    pageSize: z
      .unknown()
      .optional()
      .transform((raw) => {
        const parsed = z.coerce.number().int().safeParse(raw)
        if (!parsed.success) return DEFAULT_INSTANCES_PAGE_SIZE
        return ALLOWED_PAGE_SIZES.has(parsed.data)
          ? parsed.data
          : DEFAULT_INSTANCES_PAGE_SIZE
      }),
    q: z.unknown().optional().transform(normalizeOptionalTrimmedString),
    jobNameContains: z
      .unknown()
      .optional()
      .transform(normalizeOptionalTrimmedString),
    runStatus: z.unknown().optional().transform(parseRunStatusSearchParam),
    triggeringUserNameContains: z
      .unknown()
      .optional()
      .transform(normalizeOptionalTrimmedString),
    startedAtStart: z.unknown().optional().transform(parseEpochMsSearchParam),
    startedAtEnd: z.unknown().optional().transform(parseEpochMsSearchParam),
    sort: z
      .unknown()
      .optional()
      .transform((raw) => {
        if (typeof raw !== 'string') return undefined
        const parsed = parseSortParamValue(raw, INSTANCE_SORTABLE_FIELDS)
        return parsed ? formatSortParamValue(parsed) : undefined
      }),
  })
  .transform((parsed) => {
    const hasReversedRange =
      parsed.startedAtStart !== undefined &&
      parsed.startedAtEnd !== undefined &&
      parsed.startedAtStart > parsed.startedAtEnd

    return {
      page: parsed.page,
      pageSize: parsed.pageSize,
      q: parsed.q,
      jobNameContains: parsed.jobNameContains,
      runStatus: parsed.runStatus,
      triggeringUserNameContains: parsed.triggeringUserNameContains,
      startedAtStart: hasReversedRange ? undefined : parsed.startedAtStart,
      startedAtEnd: hasReversedRange ? undefined : parsed.startedAtEnd,
      sort: parsed.sort,
    }
  })

export type InstancesSearchParams = z.output<typeof instancesSearchSchema>

export function instancesRouteValidateSearch(
  rawSearch: Record<string, unknown>,
): InstancesSearchParams {
  return instancesSearchSchema.parse(rawSearch)
}

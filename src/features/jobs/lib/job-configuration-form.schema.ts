import type { UpdateJobMetadataRequestDTO } from '../types/api.type'
import type {
  JobConfigurationFormValues,
  ObservabilityJobDetail,
} from '../types/domain.type'
import { toJobConfigurationBaseline } from '../api/job-detail.adapter'

export const JOB_NAME_MAX_LENGTH = 128
export const JOB_DESCRIPTION_MAX_LENGTH = 1000
export const JOB_TAG_MAX_LENGTH = 64
export const JOB_TAGS_MAX_COUNT = 20

export type TagAddOutcome =
  | { status: 'empty' }
  | { status: 'duplicate' }
  | { status: 'too_long' }
  | { status: 'too_many' }
  | { status: 'added'; nextTags: string[] }

export type JobConfigurationValidationErrorCode = {
  jobName?: 'jobNameRequired' | 'jobNameTooLong'
  description?: 'descriptionTooLong'
  tags?: 'tagTooLong' | 'tagsTooMany' | 'draftTagPending'
}

export function areTagArraysEqual(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false
  }
  return true
}

export function tryAddJobTag(
  currentTags: readonly string[],
  rawInput: string,
): TagAddOutcome {
  const trimmed = rawInput.trim()
  if (trimmed.length === 0) {
    return { status: 'empty' }
  }
  if (trimmed.length > JOB_TAG_MAX_LENGTH) {
    return { status: 'too_long' }
  }
  if (currentTags.includes(trimmed)) {
    return { status: 'duplicate' }
  }
  if (currentTags.length >= JOB_TAGS_MAX_COUNT) {
    return { status: 'too_many' }
  }
  return {
    status: 'added',
    nextTags: [...currentTags, trimmed],
  }
}

export function isJobConfigurationDirty(
  draft: JobConfigurationFormValues,
  draftTagInput: string,
  baseline: JobConfigurationFormValues,
): boolean {
  if (draft.jobName !== baseline.jobName) return true
  if (draft.description !== baseline.description) return true
  if (!areTagArraysEqual(draft.tags, baseline.tags)) return true
  return draftTagInput.trim().length > 0
}

export function validateJobConfigurationForSave(
  draft: JobConfigurationFormValues,
  draftTagInput: string,
): JobConfigurationValidationErrorCode {
  const errors: JobConfigurationValidationErrorCode = {}

  const trimmedJobName = draft.jobName.trim()
  if (trimmedJobName.length === 0) {
    errors.jobName = 'jobNameRequired'
  } else if (trimmedJobName.length > JOB_NAME_MAX_LENGTH) {
    errors.jobName = 'jobNameTooLong'
  }

  if (draft.description.length > JOB_DESCRIPTION_MAX_LENGTH) {
    errors.description = 'descriptionTooLong'
  }

  if (draftTagInput.trim().length > 0) {
    errors.tags = 'draftTagPending'
  } else if (draft.tags.length > JOB_TAGS_MAX_COUNT) {
    errors.tags = 'tagsTooMany'
  } else if (draft.tags.some((tag) => tag.trim().length > JOB_TAG_MAX_LENGTH)) {
    errors.tags = 'tagTooLong'
  }

  return errors
}

export function normalizeDraftDescription(description: string): string {
  return description.trim().length === 0 ? '' : description
}

export function buildPatchJobMetadataPayload(
  draft: JobConfigurationFormValues,
  baseline: JobConfigurationFormValues,
  expectedMetadataRevision: string,
): UpdateJobMetadataRequestDTO {
  const payload: UpdateJobMetadataRequestDTO = {
    expectedMetadataRevision,
  }

  if (draft.jobName !== baseline.jobName) {
    payload.jobName = draft.jobName.trim()
  }

  if (draft.description !== baseline.description) {
    const normalizedDescription = normalizeDraftDescription(draft.description)
    payload.description =
      normalizedDescription.length === 0 ? null : normalizedDescription
  }

  if (!areTagArraysEqual(draft.tags, baseline.tags)) {
    payload.tags = [...draft.tags]
  }

  return payload
}

export function reconcileConflictConfiguration(
  draft: JobConfigurationFormValues,
  previousBaseline: JobConfigurationFormValues,
  serverDetail: ObservabilityJobDetail,
): {
  nextDraft: JobConfigurationFormValues
  nextBaseline: JobConfigurationFormValues
  nextRevision: string
} {
  const serverBaseline = toJobConfigurationBaseline(serverDetail)
  const jobNameEdited = draft.jobName !== previousBaseline.jobName
  const descriptionEdited = draft.description !== previousBaseline.description
  const tagsEdited = !areTagArraysEqual(draft.tags, previousBaseline.tags)

  return {
    nextDraft: {
      jobName: jobNameEdited ? draft.jobName : serverBaseline.jobName,
      description: descriptionEdited
        ? draft.description
        : serverBaseline.description,
      tags: tagsEdited ? [...draft.tags] : [...serverBaseline.tags],
    },
    nextBaseline: serverBaseline,
    nextRevision: serverDetail.metadataRevision,
  }
}

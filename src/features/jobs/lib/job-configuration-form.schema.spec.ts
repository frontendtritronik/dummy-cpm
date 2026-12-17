import { describe, expect, it } from 'vitest'
import {
  buildPatchJobMetadataPayload,
  isJobConfigurationDirty,
  normalizeDraftDescription,
  reconcileConflictConfiguration,
  tryAddJobTag,
  validateJobConfigurationForSave,
} from './job-configuration-form.schema'

describe('job-configuration-form.schema', () => {
  const baseline = {
    jobName: 'Daily Usage Summary',
    description: 'Aggregates daily usage records.',
    tags: ['usage'],
  }

  it('handles adding trimmed tags, ignoring empty/case-sensitive duplicates, and enforcing bounds', () => {
    expect(tryAddJobTag(['usage'], '   ')).toEqual({ status: 'empty' })
    expect(tryAddJobTag(['usage'], 'usage')).toEqual({ status: 'duplicate' })
    expect(tryAddJobTag(['usage'], 'Usage')).toEqual({
      status: 'added',
      nextTags: ['usage', 'Usage'],
    })
    expect(tryAddJobTag(['usage'], '  daily  ')).toEqual({
      status: 'added',
      nextTags: ['usage', 'daily'],
    })
    expect(tryAddJobTag(['usage'], 'a'.repeat(65))).toEqual({
      status: 'too_long',
    })

    const maxTags = Array.from({ length: 20 }, (_, idx) => `tag-${idx}`)
    expect(tryAddJobTag(maxTags, 'tag-20')).toEqual({ status: 'too_many' })
  })

  it('tracks dirty state including chip order and draft tag input', () => {
    expect(isJobConfigurationDirty(baseline, '', baseline)).toBe(false)
    expect(isJobConfigurationDirty(baseline, '  ', baseline)).toBe(false)
    expect(isJobConfigurationDirty(baseline, 'pending', baseline)).toBe(true)

    const reorderedBaseline = {
      ...baseline,
      tags: ['a', 'b'],
    }
    expect(
      isJobConfigurationDirty(
        { ...reorderedBaseline, tags: ['b', 'a'] },
        '',
        reorderedBaseline,
      ),
    ).toBe(true)
    expect(
      isJobConfigurationDirty(
        { ...reorderedBaseline, tags: ['a', 'b'] },
        '',
        reorderedBaseline,
      ),
    ).toBe(false)
  })

  it('validates Save rules for blank name, length limits, and pending draft tag', () => {
    expect(
      validateJobConfigurationForSave(
        { jobName: '   ', description: '', tags: [] },
        'draft',
      ),
    ).toEqual({
      jobName: 'jobNameRequired',
      tags: 'draftTagPending',
    })

    expect(
      validateJobConfigurationForSave(
        {
          jobName: 'x'.repeat(129),
          description: 'y'.repeat(1001),
          tags: [],
        },
        '',
      ),
    ).toEqual({
      jobName: 'jobNameTooLong',
      description: 'descriptionTooLong',
    })
  })

  it('builds minimal PATCH payload with only changed fields and null when description cleared', () => {
    expect(
      buildPatchJobMetadataPayload(
        {
          jobName: 'Daily Usage Summary',
          description: '',
          tags: ['usage', 'daily'],
        },
        baseline,
        'rev-7',
      ),
    ).toEqual({
      expectedMetadataRevision: 'rev-7',
      description: null,
      tags: ['usage', 'daily'],
    })

    expect(
      buildPatchJobMetadataPayload(
        {
          jobName: 'Daily Usage Summary',
          description: '   ',
          tags: ['usage'],
        },
        baseline,
        'rev-7',
      ),
    ).toEqual({
      expectedMetadataRevision: 'rev-7',
      description: null,
    })

    expect(
      buildPatchJobMetadataPayload(
        {
          jobName: 'Daily Usage Summary',
          description: '  Preserved Text  ',
          tags: ['usage'],
        },
        baseline,
        'rev-7',
      ),
    ).toEqual({
      expectedMetadataRevision: 'rev-7',
      description: '  Preserved Text  ',
    })

    expect(normalizeDraftDescription('   \n\t  ')).toBe('')
    expect(normalizeDraftDescription('  keep spaces  ')).toBe('  keep spaces  ')
  })

  it('reconciles 409 conflict by updating only unedited fields from server and advancing revision', () => {
    const result = reconcileConflictConfiguration(
      {
        jobName: 'My Edited Name',
        description: baseline.description,
        tags: [...baseline.tags],
      },
      baseline,
      {
        jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
        jobName: 'Server Updated Name',
        description: 'Server Updated Description',
        ownerName: 'Demo Owner',
        scheduleType: 'Every 30 Minutes',
        scheduleStatus: 'active',
        nextRunAt: null,
        lastRunStatus: null,
        lastRunStartedAt: null,
        jobVersion: 2,
        tags: ['server-tag'],
        lastModifiedBy: 'Other Operator',
        metadataRevision: 'rev-9',
      },
    )

    expect(result).toEqual({
      nextDraft: {
        jobName: 'My Edited Name',
        description: 'Server Updated Description',
        tags: ['server-tag'],
      },
      nextBaseline: {
        jobName: 'Server Updated Name',
        description: 'Server Updated Description',
        tags: ['server-tag'],
      },
      nextRevision: 'rev-9',
    })
  })
})

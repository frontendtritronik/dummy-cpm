import { describe, expect, it } from 'vitest'
import {
  formatJobHeaderSchedule,
  getOwnerInitials,
  toJobConfigurationBaseline,
  toObservabilityJobDetailFromResponse,
  toObservabilityJobDetailModel,
} from './job-detail.adapter'

describe('job-detail.adapter', () => {
  it('maps full detail DTO and enforces paused/queued/null invariants', () => {
    const model = toObservabilityJobDetailModel({
      jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
      jobName: 'Daily Usage Summary',
      description: 'Aggregates daily usage records.',
      ownerName: 'Florian Wirtz',
      scheduleType: 'Every 30 Minutes',
      scheduleStatus: 'paused',
      nextRunAt: '2026-12-02T03:30:00Z',
      lastRunStatus: 'queued',
      lastRunStartedAt: '2026-12-02T03:00:00Z',
      jobVersion: 2,
      tags: ['usage', 'daily'],
      lastModifiedBy: 'Demo Operator',
      metadataRevision: 'rev-7',
    })

    expect(model).toEqual({
      jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
      jobName: 'Daily Usage Summary',
      description: 'Aggregates daily usage records.',
      ownerName: 'Florian Wirtz',
      scheduleType: 'Every 30 Minutes',
      scheduleStatus: 'paused',
      nextRunAt: null,
      lastRunStatus: 'queued',
      lastRunStartedAt: null,
      jobVersion: 2,
      tags: ['usage', 'daily'],
      lastModifiedBy: 'Demo Operator',
      metadataRevision: 'rev-7',
    })
  })

  it('normalizes nullable fields, version <= 0, and unwraps response envelope', () => {
    const model = toObservabilityJobDetailFromResponse({
      code: 'SUCCESS',
      message: 'Job retrieved successfully.',
      data: {
        jobId: '69f0b789-470a-417a-beef-27bf2e93df01',
        jobName: 'Daily Usage Summary',
        description: '   ',
        ownerName: ' ',
        scheduleType: null,
        scheduleStatus: 'active',
        nextRunAt: '2026-12-02T03:30:00Z',
        lastRunStatus: null,
        lastRunStartedAt: null,
        jobVersion: 0,
        tags: [],
        lastModifiedBy: null,
        metadataRevision: 'rev-1',
      },
      meta: {
        timestamp: '2026-12-02T03:02:00Z',
        requestId: '61ab5990-245b-4ec9-be32-990c38bb86cf',
      },
    })

    expect(model.description).toBeNull()
    expect(model.ownerName).toBeNull()
    expect(model.scheduleType).toBeNull()
    expect(model.jobVersion).toBeNull()
    expect(model.lastRunStatus).toBeNull()
    expect(toJobConfigurationBaseline(model)).toEqual({
      jobName: 'Daily Usage Summary',
      description: '',
      tags: [],
    })
  })

  it('derives owner initials and formats header schedule string', () => {
    expect(getOwnerInitials('Florian Wirtz')).toBe('FW')
    expect(getOwnerInitials('Mediation Platform Ops')).toBe('MO')
    expect(getOwnerInitials('Ops')).toBe('OP')
    expect(getOwnerInitials(null)).toBe('')

    expect(
      formatJobHeaderSchedule(
        'Every 30 Minutes',
        (schedule) => `Run periodically ${schedule}`,
        '—',
      ),
    ).toBe('Run periodically every 30 minutes')
    expect(
      formatJobHeaderSchedule(null, (s) => `Run periodically ${s}`, '—'),
    ).toBe('—')
  })
})

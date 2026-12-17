import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from './use-configured-filters'

interface DemoFilters {
  roles?: string[]
  activeOnly?: boolean
}

const FIELDS: readonly ListFilterFieldConfig<keyof DemoFilters>[] = [
  {
    key: 'roles',
    label: 'Role',
    type: 'multi-select',
    options: [
      { label: 'Administrator', value: 'Administrator' },
      { label: 'Analyst', value: 'Analyst' },
    ],
    schema: z
      .array(
        z.enum(['Administrator', 'Analyst'], {
          message: 'Choose valid roles',
        }),
      )
      .optional(),
  },
  {
    key: 'activeOnly',
    label: 'Status',
    type: 'switch',
    switchLabel: 'Active users only',
  },
]

describe('useConfiguredFilters', () => {
  it('keeps multi-value and toggle edits in draft until Apply is valid and discards on cancel/dismiss', () => {
    const onApply = vi.fn()
    const { result } = renderHook(() =>
      useConfiguredFilters<DemoFilters>({
        fields: FIELDS,
        appliedValues: { roles: ['Analyst'] },
        onApply,
      }),
    )

    expect(result.current.activeCount).toBe(1)
    expect(result.current.isDirty).toBe(false)

    act(() => {
      result.current.openDialog()
      result.current.setDraftValue('roles', ['Administrator', 'Analyst'])
      result.current.setDraftValue('activeOnly', true)
    })

    expect(onApply).not.toHaveBeenCalled()
    expect(result.current.isDirty).toBe(true)
    expect(result.current.draftValues).toEqual({
      roles: ['Administrator', 'Analyst'],
      activeOnly: true,
    })

    act(() => {
      result.current.cancel()
    })

    expect(result.current.open).toBe(false)
    expect(result.current.draftValues).toEqual({ roles: ['Analyst'] })
    expect(onApply).not.toHaveBeenCalled()
  })

  it('blocks Apply on validation error and updates draft on Reset without auto-applying', () => {
    const onApply = vi.fn()
    const { result } = renderHook(() =>
      useConfiguredFilters<DemoFilters>({
        fields: FIELDS,
        appliedValues: { roles: ['Analyst'], activeOnly: true },
        onApply,
      }),
    )

    expect(result.current.activeCount).toBe(2)

    act(() => {
      result.current.openDialog()
      result.current.setDraftValue('roles', ['ForbiddenRole'])
    })

    let applied = true
    act(() => {
      applied = result.current.apply()
    })

    expect(applied).toBe(false)
    expect(result.current.open).toBe(true)
    expect(result.current.errors.roles).toBeTruthy()
    expect(onApply).not.toHaveBeenCalled()

    act(() => {
      result.current.resetDraft()
    })

    expect(result.current.draftValues).toEqual({
      roles: undefined,
      activeOnly: undefined,
    })
    expect(result.current.errors.roles).toBeUndefined()
    expect(onApply).not.toHaveBeenCalled()

    act(() => {
      applied = result.current.apply()
    })

    expect(applied).toBe(true)
    expect(result.current.open).toBe(false)
    expect(onApply).toHaveBeenCalledWith({
      roles: undefined,
      activeOnly: undefined,
    })
  })

  it('blocks inverted date-time-range, supports async onApply rejection, and compares multi-select sets order-independently', async () => {
    interface RangeFilters {
      statuses?: string[]
      nextRun?: string
      [key: string]: string | string[] | boolean | undefined
    }

    const fields: readonly ListFilterFieldConfig<
      Extract<keyof RangeFilters, string>
    >[] = [
      {
        key: 'statuses',
        label: 'Status',
        type: 'multi-select',
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Paused', value: 'paused' },
        ],
      },
      {
        key: 'nextRun',
        label: 'Next Run',
        type: 'date-time-range',
        invalidRangeMessage: 'Invalid GMT+7 range',
      },
    ]

    const { result } = renderHook(() =>
      useConfiguredFilters<RangeFilters>({
        fields,
        appliedValues: { statuses: ['active', 'paused'] },
        defaultValues: { statuses: ['active', 'paused'] },
        onApply: async () => {
          throw new Error('Server 500')
        },
        onApplyError: () => ({
          banner: 'Unable to apply filters. Please try again.',
          fieldErrors: { nextRun: 'Range rejected' },
        }),
      }),
    )

    expect(result.current.activeCount).toBe(0)

    act(() => {
      result.current.openDialog()
      result.current.setDraftValue('statuses', ['paused', 'active'])
    })
    expect(result.current.isDirty).toBe(false)

    act(() => {
      result.current.setDraftValue('nextRun', '2000|1000')
    })
    expect(result.current.hasValidationErrors).toBe(true)

    let ok = true
    await act(async () => {
      ok = await result.current.applyAsync()
    })
    expect(ok).toBe(false)
    expect(result.current.errors.nextRun).toBe('Invalid GMT+7 range')

    act(() => {
      result.current.setDraftValue('nextRun', '1000|2000')
    })
    expect(result.current.hasValidationErrors).toBe(false)

    await act(async () => {
      ok = await result.current.applyAsync()
    })
    expect(ok).toBe(false)
    expect(result.current.open).toBe(true)
    expect(result.current.applyError).toBe(
      'Unable to apply filters. Please try again.',
    )
    expect(result.current.errors.nextRun).toBe('Range rejected')
  })
})

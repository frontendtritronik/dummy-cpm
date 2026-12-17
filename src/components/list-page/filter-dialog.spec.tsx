import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'

import { FilterDialog } from './filter-dialog'

interface MultiTypeFilterValues {
  roles?: string[]
  methods?: string[]
  activeOnly?: boolean
  category?: string
}

const FIELDS: readonly ListFilterFieldConfig<keyof MultiTypeFilterValues>[] = [
  {
    key: 'roles',
    label: 'Role',
    type: 'multi-select',
    placeholder: 'Choose or search ...',
    options: [
      { label: 'Administrator', value: 'Administrator' },
      { label: 'Analyst', value: 'Analyst' },
      { label: 'Viewer', value: 'Viewer' },
    ],
  },
  {
    key: 'methods',
    label: 'Login Method',
    type: 'checkbox-group',
    options: [
      { label: 'LDAP', value: 'LDAP' },
      { label: 'LOCAL', value: 'LOCAL' },
    ],
  },
  {
    key: 'activeOnly',
    label: 'Status',
    type: 'switch',
    switchLabel: 'Active users only',
  },
  {
    key: 'category',
    label: 'Category',
    type: 'select',
    placeholder: 'Choose or search ...',
    options: [
      { label: 'Internal', value: 'Internal' },
      { label: 'External', value: 'External' },
    ],
  },
]

function FilterDialogHarness({
  appliedValues,
  onApply,
  validate,
}: {
  appliedValues: MultiTypeFilterValues
  onApply: (next: MultiTypeFilterValues) => void
  validate?: (
    draft: MultiTypeFilterValues,
  ) => Partial<Record<keyof MultiTypeFilterValues, string>> | null
}) {
  const controller = useConfiguredFilters<MultiTypeFilterValues>({
    fields: FIELDS,
    appliedValues,
    validate,
    onApply,
  })

  return (
    <div>
      <button type="button" onClick={controller.openDialog}>
        Open Filter
      </button>
      <FilterDialog fields={FIELDS} controller={controller} />
    </div>
  )
}

describe('FilterDialog', () => {
  it('supports searchable checkbox multi-select, removable chips, toggle, checkbox group, and dismiss discard', async () => {
    const user = userEvent.setup({ delay: null })
    const onApply = vi.fn()

    render(<FilterDialogHarness appliedValues={{}} onApply={onApply} />)

    await user.click(screen.getByRole('button', { name: 'Open Filter' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.getByText('Apply filters to adjust the data view'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cancel' }),
    ).not.toBeInTheDocument()

    // Searchable multi-select dropdown: type "An" and pick "Analyst", then pick "Viewer"
    const roleCombobox = screen.getByRole('combobox', { name: 'Role' })
    await user.click(roleCombobox)
    await user.type(roleCombobox, 'An')
    expect(
      await screen.findByRole('option', { name: 'Analyst' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('option', { name: 'Viewer' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: 'Analyst' }))

    // Clear search to pick a second role
    await user.clear(roleCombobox)
    await user.click(await screen.findByRole('option', { name: 'Viewer' }))

    // Chips appear below input and can remove an individual item in draft
    expect(
      screen.getByRole('button', { name: 'Remove Analyst' }),
    ).toBeInTheDocument()
    const removeViewerButton = screen.getByRole('button', {
      name: 'Remove Viewer',
    })
    expect(removeViewerButton).toBeInTheDocument()
    expect(removeViewerButton.className).toContain(
      'hover:text-secondary-foreground',
    )
    await user.click(removeViewerButton)
    expect(
      screen.queryByRole('button', { name: 'Remove Viewer' }),
    ).not.toBeInTheDocument()

    // Close dialog via X button discards uncommitted draft
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(onApply).not.toHaveBeenCalled()

    // Reopen and verify draft was discarded, then fill multi-select, checkbox-group, switch, and single select
    await user.click(screen.getByRole('button', { name: 'Open Filter' }))
    expect(
      screen.queryByRole('button', { name: 'Remove Analyst' }),
    ).not.toBeInTheDocument()

    const reopenedRoleCombobox = screen.getByRole('combobox', { name: 'Role' })
    await user.click(reopenedRoleCombobox)
    await user.click(
      await screen.findByRole('option', { name: 'Administrator' }),
    )
    await user.click(await screen.findByRole('option', { name: 'Analyst' }))
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('checkbox', { name: 'LDAP' }))
    await user.click(screen.getByRole('switch', { name: 'Active users only' }))

    const categoryCombobox = screen.getByRole('combobox', {
      name: 'Category',
    })
    await user.click(categoryCombobox)
    await user.click(await screen.findByRole('option', { name: 'Internal' }))

    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply).toHaveBeenCalledWith({
      roles: ['Administrator', 'Analyst'],
      methods: ['LDAP'],
      activeOnly: true,
      category: 'Internal',
    })
  })

  it('keeps dialog open on validation error and updates draft on Reset without auto-applying', async () => {
    const user = userEvent.setup({ delay: null })
    const onApply = vi.fn()

    render(
      <FilterDialogHarness
        appliedValues={{ roles: ['Viewer'], activeOnly: true }}
        onApply={onApply}
        validate={(draft) =>
          draft.roles?.includes('Viewer')
            ? { roles: 'Viewer role is blocked' }
            : null
        }
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Open Filter' }))
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Viewer role is blocked')).toBeInTheDocument()
    expect(onApply).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(
      screen.queryByRole('button', { name: 'Remove Viewer' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('switch', { name: 'Active users only' }),
    ).not.toBeChecked()
    expect(onApply).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onApply).toHaveBeenCalledWith({
      roles: undefined,
      methods: undefined,
      activeOnly: undefined,
      category: undefined,
    })
  })

  it('supports text/date-time-range fields, async Apply errors, and Discard unsaved changes confirmation', async () => {
    const user = userEvent.setup({ delay: null })
    interface AsyncFilters {
      owner?: string
      nextRun?: string
      [key: string]: string | string[] | boolean | undefined
    }

    const asyncFields: readonly ListFilterFieldConfig<
      Extract<keyof AsyncFilters, string>
    >[] = [
      {
        key: 'owner',
        label: 'Owner',
        type: 'text',
        placeholder: 'Enter owner name',
      },
      {
        key: 'nextRun',
        label: 'Next Run',
        type: 'date-time-range',
        placeholder: 'Select date & time range',
      },
    ]

    let shouldFail = true
    function AsyncHarness() {
      const controller = useConfiguredFilters<AsyncFilters>({
        fields: asyncFields,
        appliedValues: {},
        onApply: async () => {
          if (shouldFail) {
            throw new Error('Failed')
          }
        },
        onApplyError: () => ({
          banner: 'Unable to apply filters. Please try again.',
          fieldErrors: { owner: 'Invalid owner' },
        }),
      })

      return (
        <div>
          <button type="button" onClick={controller.openDialog}>
            Open Async Filter
          </button>
          <FilterDialog
            fields={asyncFields}
            controller={controller}
            disableApplyWhenClean
            disableApplyWhenInvalid
            confirmOnDirtyDismiss
          />
        </div>
      )
    }

    render(<AsyncHarness />)
    await user.click(screen.getByRole('button', { name: 'Open Async Filter' }))

    const applyButton = screen.getByRole('button', { name: 'Apply' })
    expect(applyButton).toBeDisabled()

    const ownerInput = screen.getByRole('textbox', { name: 'Owner' })
    await user.type(ownerInput, 'ops')
    expect(applyButton).toBeEnabled()

    // Dismiss while dirty triggers Discard confirmation; Keep editing preserves draft
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(
      await screen.findByText('Discard unsaved changes?'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(ownerInput).toHaveValue('ops')

    // Async apply failure keeps modal + draft open and renders inline banner + field error
    await user.click(applyButton)
    expect(
      await screen.findByText('Unable to apply filters. Please try again.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Invalid owner')).toBeInTheDocument()
    expect(ownerInput).toHaveValue('ops')

    // Successful async apply closes dialog
    shouldFail = false
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('blocks Scheduling Status input, options, and chip removal while Apply is pending and restores them on failure', async () => {
    const user = userEvent.setup({ delay: null })

    interface MonitoringLikeFilters {
      scheduleStatus?: string[]
      [key: string]: string | string[] | boolean | undefined
    }

    const schedulingFields: readonly ListFilterFieldConfig<
      Extract<keyof MonitoringLikeFilters, string>
    >[] = [
      {
        key: 'scheduleStatus',
        label: 'Scheduling Status',
        type: 'multi-select',
        placeholder: 'Choose or search ...',
        options: [
          { label: 'Active', value: 'active' },
          { label: 'Paused', value: 'paused' },
          { label: 'Stopped', value: 'stopped' },
        ],
      },
    ]

    let rejectApply: ((reason?: unknown) => void) | undefined
    const onApply = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectApply = reject
        }),
    )

    function PendingSchedulingHarness() {
      const controller = useConfiguredFilters<MonitoringLikeFilters>({
        fields: schedulingFields,
        appliedValues: { scheduleStatus: ['active'] },
        onApply,
        onApplyError: () => ({
          banner: 'Unable to apply filters. Please try again.',
        }),
      })

      return (
        <div>
          <button type="button" onClick={controller.openDialog}>
            Open Scheduling Filter
          </button>
          <FilterDialog
            fields={schedulingFields}
            controller={controller}
            applyPendingText="Applying..."
            disableApplyWhenClean
          />
        </div>
      )
    }

    render(<PendingSchedulingHarness />)

    await user.click(
      screen.getByRole('button', { name: 'Open Scheduling Filter' }),
    )
    const statusCombobox = screen.getByRole('combobox', {
      name: 'Scheduling Status',
    })

    // Add "Paused" before submit so both "Active" and "Paused" chips are active
    await user.click(statusCombobox)
    await user.click(await screen.findByRole('option', { name: 'Paused' }))
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })

    expect(
      screen.getByRole('button', { name: 'Remove Active' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove Paused' }),
    ).toBeInTheDocument()

    // Submit Apply and hold the request pending
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply).toHaveBeenLastCalledWith({
      scheduleStatus: ['active', 'paused'],
    })

    // Input, options, and chip remove buttons must all be disabled and block pointer & keyboard edits
    expect(statusCombobox).toBeDisabled()
    const removeActiveButton = screen.getByRole('button', {
      name: 'Remove Active',
    })
    const removePausedButton = screen.getByRole('button', {
      name: 'Remove Paused',
    })
    expect(removeActiveButton).toBeDisabled()
    expect(removePausedButton).toBeDisabled()

    await user.click(statusCombobox)
    await user.type(statusCombobox, 'Stopped')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(statusCombobox).toHaveValue('')

    await user.click(removeActiveButton)
    removePausedButton.focus()
    await user.keyboard('{Enter}{Space}')
    expect(
      screen.getByRole('button', { name: 'Remove Active' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove Paused' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Remove Stopped' }),
    ).not.toBeInTheDocument()

    // Fail the request -> interaction is restored and submitted selections remain intact
    rejectApply?.(new Error('Request failed'))
    expect(
      await screen.findByText('Unable to apply filters. Please try again.'),
    ).toBeInTheDocument()

    expect(statusCombobox).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Remove Active' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Remove Paused' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Remove Paused' }))
    expect(
      screen.queryByRole('button', { name: 'Remove Paused' }),
    ).not.toBeInTheDocument()

    await user.click(statusCombobox)
    await user.click(await screen.findByRole('option', { name: 'Stopped' }))
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole('button', { name: 'Remove Stopped' }),
    ).toBeInTheDocument()
  })
})

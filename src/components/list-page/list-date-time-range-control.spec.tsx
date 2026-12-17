import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'

import { FilterDialog } from './filter-dialog'
import {
  ListDateTimeRangeControl,
  parseDateTimeRangeString,
  serializeDateTimeRangeString,
} from './list-date-time-range-control'

describe('ListDateTimeRangeControl', () => {
  it('renders placeholder, opens calendar + GMT+7 time selectors without presets, and emits GMT+7 epoch ms range', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()

    render(
      <ListDateTimeRangeControl
        label="Next Run"
        placeholder="Select date & time range"
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Next Run' })
    expect(trigger).toHaveTextContent('Select date & time range')

    await user.click(trigger)
    expect(await screen.findByText('Time (GMT+7)')).toBeInTheDocument()
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    // Select day 15 in current calendar grid
    const dayButtons = screen
      .getAllByRole('button')
      .filter((btn) => btn.textContent?.trim() === '15')
    expect(dayButtons.length).toBeGreaterThan(0)
    await user.click(dayButtons[0]!)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })
    const emitted = onChange.mock.calls.at(-1)?.[0] as string
    const parsed = parseDateTimeRangeString(emitted)
    expect(parsed.startMs).toBeTypeOf('number')
  })

  it('displays GMT+7 formatted range and supports clearing', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()
    const startMs = Date.parse('2026-11-26T17:00:00Z') // Nov 27, 2026 00:00:00 GMT+7
    const endMs = Date.parse('2026-11-27T16:59:59Z') // Nov 27, 2026 23:59:59 GMT+7

    render(
      <ListDateTimeRangeControl
        label="Next Run"
        value={serializeDateTimeRangeString(startMs, endMs)}
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Next Run' })
    expect(trigger).toHaveTextContent(
      'Nov 27, 2026 00:00:00 ~ Nov 27, 2026 23:59:59 GMT+7',
    )

    await user.click(
      screen.getByRole('button', { name: 'Clear selected date' }),
    )
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('preserves GMT+7 end date and time when adding a valid start bound from an endMs-only value, and keeps Clear & inverted range validation', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()
    // Nov 27, 2026 14:35:20 GMT+7 -> 2026-11-27T07:35:20Z
    const endMs = Date.parse('2026-11-27T07:35:20Z')
    // Nov 20, 2026 00:00:00 GMT+7 -> 2026-11-19T17:00:00Z
    const expectedStartMs = Date.parse('2026-11-19T17:00:00Z')

    render(
      <ListDateTimeRangeControl
        label="Next Run"
        value={serializeDateTimeRangeString(undefined, endMs)}
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Next Run' })
    expect(trigger).toHaveTextContent('Until Nov 27, 2026 14:35:20 GMT+7')

    await user.click(trigger)
    expect(await screen.findByText('Time (GMT+7)')).toBeInTheDocument()

    const day20Buttons = screen
      .getAllByRole('button')
      .filter((btn) => btn.textContent?.trim() === '20')
    expect(day20Buttons.length).toBeGreaterThan(0)
    await user.click(day20Buttons[0]!)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })
    const emitted = onChange.mock.calls.at(-1)?.[0] as string
    const parsed = parseDateTimeRangeString(emitted)
    expect(parsed.startMs).toBe(expectedStartMs)
    expect(parsed.endMs).toBe(endMs)

    // Clear inside popover still clears to undefined
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onChange).toHaveBeenLastCalledWith(undefined)

    // Picking a start bound after endMs inside FilterDialog triggers inverted range validation
    interface NextRunFilterValues {
      nextRun?: string
      [key: string]: string | string[] | boolean | undefined
    }
    const fields: readonly ListFilterFieldConfig<'nextRun'>[] = [
      {
        key: 'nextRun',
        label: 'Next Run',
        type: 'date-time-range',
        invalidRangeMessage:
          'Start date & time must be on or before end date & time.',
      },
    ]
    const handleApply = vi.fn()

    function InvertedRangeHarness() {
      const [applied] = useState<NextRunFilterValues>({
        nextRun: serializeDateTimeRangeString(undefined, endMs),
      })
      const controller = useConfiguredFilters<NextRunFilterValues>({
        fields,
        appliedValues: applied,
        onApply: handleApply,
      })

      return (
        <div>
          <button type="button" onClick={controller.openDialog}>
            Open Next Run Filter
          </button>
          <FilterDialog
            fields={fields}
            controller={controller}
            disableApplyWhenInvalid
          />
        </div>
      )
    }

    render(<InvertedRangeHarness />)
    await user.click(
      screen.getByRole('button', { name: 'Open Next Run Filter' }),
    )
    const dialogTrigger = screen.getByRole('button', { name: 'Next Run' })
    await user.click(dialogTrigger)
    const day29Buttons = screen
      .getAllByRole('button')
      .filter((btn) => btn.textContent?.trim() === '29')
    await user.click(day29Buttons[0]!)

    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    expect(handleApply).not.toHaveBeenCalled()
  })

  it('preserves GMT+7 start date and time when adding an end bound from a startMs-only value', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()
    // Nov 10, 2026 08:30:00 GMT+7 -> 2026-11-10T01:30:00Z
    const startMs = Date.parse('2026-11-10T01:30:00Z')
    // Nov 15, 2026 23:59:59 GMT+7 -> 2026-11-15T16:59:59Z
    const expectedEndMs = Date.parse('2026-11-15T16:59:59Z')

    render(
      <ListDateTimeRangeControl
        label="Start Time"
        value={serializeDateTimeRangeString(startMs, undefined)}
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Start Time' })
    expect(trigger).toHaveTextContent('From Nov 10, 2026 08:30:00 GMT+7')

    await user.click(trigger)
    expect(await screen.findByText('Time (GMT+7)')).toBeInTheDocument()

    const day15Buttons = screen
      .getAllByTestId('calendar-day-button')
      .filter(
        (btn) =>
          btn.textContent?.trim() === '15' && !btn.hasAttribute('data-outside'),
      )
    expect(day15Buttons.length).toBeGreaterThan(0)
    await user.click(day15Buttons[0]!)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalled()
    })
    const emitted = onChange.mock.calls.at(-1)?.[0] as string
    const parsed = parseDateTimeRangeString(emitted)
    expect(parsed.startMs).toBe(startMs)
    expect(parsed.endMs).toBe(expectedEndMs)
  })

  it('triggers inverted range validation in FilterDialog when picking an end date earlier than a startMs-only value', async () => {
    const user = userEvent.setup({ delay: null })
    // Nov 10, 2026 08:30:00 GMT+7 -> 2026-11-10T01:30:00Z
    const startMs = Date.parse('2026-11-10T01:30:00Z')

    interface StartTimeFilterValues {
      startTimeRange?: string
      [key: string]: string | string[] | boolean | undefined
    }
    const fields: readonly ListFilterFieldConfig<'startTimeRange'>[] = [
      {
        key: 'startTimeRange',
        label: 'Start Time',
        type: 'date-time-range',
        invalidRangeMessage:
          'Start date & time must be on or before end date & time.',
      },
    ]
    const handleApply = vi.fn()

    function StartOnlyInvertedRangeHarness() {
      const [applied] = useState<StartTimeFilterValues>({
        startTimeRange: serializeDateTimeRangeString(startMs, undefined),
      })
      const controller = useConfiguredFilters<StartTimeFilterValues>({
        fields,
        appliedValues: applied,
        onApply: handleApply,
      })

      return (
        <div>
          <button type="button" onClick={controller.openDialog}>
            Open Start Time Filter
          </button>
          <FilterDialog
            fields={fields}
            controller={controller}
            disableApplyWhenInvalid
          />
        </div>
      )
    }

    render(<StartOnlyInvertedRangeHarness />)
    await user.click(
      screen.getByRole('button', { name: 'Open Start Time Filter' }),
    )
    const dialogTrigger = screen.getByRole('button', { name: 'Start Time' })
    await user.click(dialogTrigger)
    expect(await screen.findByText('Time (GMT+7)')).toBeInTheDocument()

    const day05Buttons = screen
      .getAllByTestId('calendar-day-button')
      .filter(
        (btn) =>
          btn.textContent?.trim() === '5' && !btn.hasAttribute('data-outside'),
      )
    expect(day05Buttons.length).toBeGreaterThan(0)
    await user.click(day05Buttons[0]!)

    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
    expect(handleApply).not.toHaveBeenCalled()
  })

  it('keeps the Time (GMT+7) footer header height reserved before and after selecting the start date', async () => {
    const user = userEvent.setup({ delay: null })

    function StatefulRangeHarness() {
      const [rangeValue, setRangeValue] = useState<string | undefined>()
      return (
        <ListDateTimeRangeControl
          label="Next Run"
          value={rangeValue}
          onChange={setRangeValue}
        />
      )
    }

    render(<StatefulRangeHarness />)
    await user.click(screen.getByRole('button', { name: 'Next Run' }))

    const timeHeading = await screen.findByText('Time (GMT+7)')
    const headerRow = timeHeading.parentElement
    expect(headerRow).toHaveClass('min-h-6')
    expect(
      screen.queryByRole('button', { name: 'Clear' }),
    ).not.toBeInTheDocument()

    const day15Buttons = screen
      .getAllByRole('button')
      .filter((btn) => btn.textContent?.trim() === '15')
    expect(day15Buttons.length).toBeGreaterThan(0)
    await user.click(day15Buttons[0]!)

    expect(
      await screen.findByRole('button', { name: 'Clear' }),
    ).toBeInTheDocument()
    expect(headerRow).toHaveClass('min-h-6')
  })

  it('selects both from and to on first click, updates to on second click, and restarts from+to on third click', async () => {
    const user = userEvent.setup({ delay: null })
    const latestValues: Array<string | undefined> = []

    function ClickCycleHarness() {
      const [rangeValue, setRangeValue] = useState<string | undefined>()
      return (
        <ListDateTimeRangeControl
          label="Next Run"
          value={rangeValue}
          onChange={(next) => {
            latestValues.push(next)
            setRangeValue(next)
          }}
        />
      )
    }

    const findCurrentMonthDay = (dayNumber: string) => {
      const buttons = screen
        .getAllByTestId('calendar-day-button')
        .filter(
          (btn) =>
            btn.textContent?.trim() === dayNumber &&
            !btn.hasAttribute('data-outside'),
        )
      expect(buttons.length).toBeGreaterThan(0)
      return buttons[0]!
    }

    render(<ClickCycleHarness />)
    await user.click(screen.getByRole('button', { name: 'Next Run' }))
    expect(await screen.findByText('Time (GMT+7)')).toBeInTheDocument()

    // Click 1 (day 10): sets from = day 10 (00:00:00) AND to = day 10 (23:59:59)
    await user.click(findCurrentMonthDay('10'))
    const first = parseDateTimeRangeString(latestValues.at(-1))
    expect(first.startMs).toBeTypeOf('number')
    expect(first.endMs).toBeTypeOf('number')
    expect(first.endMs! - first.startMs!).toBe(86399 * 1000)

    // Click 2 (day 15): keeps from = day 10 and updates to = day 15 (23:59:59)
    await user.click(findCurrentMonthDay('15'))
    const second = parseDateTimeRangeString(latestValues.at(-1))
    expect(second.startMs).toBe(first.startMs)
    expect(second.endMs).toBe(first.endMs! + 5 * 86400 * 1000)

    // Click 3 (day 20): restarts cycle -> sets from = day 20 AND to = day 20
    await user.click(findCurrentMonthDay('20'))
    const third = parseDateTimeRangeString(latestValues.at(-1))
    expect(third.startMs).toBe(first.startMs! + 10 * 86400 * 1000)
    expect(third.endMs).toBe(third.startMs! + 86399 * 1000)

    // Click 4 (day 18, earlier than day 20): auto-swaps to from = day 18, to = day 20
    await user.click(findCurrentMonthDay('18'))
    const fourth = parseDateTimeRangeString(latestValues.at(-1))
    expect(fourth.startMs).toBe(first.startMs! + 8 * 86400 * 1000)
    expect(fourth.endMs).toBe(third.endMs)
  })
})

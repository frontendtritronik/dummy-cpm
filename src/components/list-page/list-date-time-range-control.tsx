import { useMemo, useRef, useState } from 'react'
import type { DateRange } from 'react-day-picker'

import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/datepicker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

const GMT7_OFFSET_MS = 7 * 60 * 60 * 1000
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES_OR_SECONDS = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, '0'),
)

interface Gmt7WallClock {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
  seconds: number
}

export interface DateTimeRangeBounds {
  startMs?: number
  endMs?: number
}

export interface ListDateTimeRangeControlProps {
  id?: string
  label?: string
  placeholder?: string
  value?: string
  invalid?: boolean
  disabled?: boolean
  onChange: (nextValue: string | undefined) => void
  className?: string
}

export function parseDateTimeRangeString(value?: string): DateTimeRangeBounds {
  if (!value?.includes('|')) return {}
  const [rawStart, rawEnd] = value.split('|')
  const startMs =
    rawStart && /^\d+$/.test(rawStart) ? Number(rawStart) : undefined
  const endMs = rawEnd && /^\d+$/.test(rawEnd) ? Number(rawEnd) : undefined

  return {
    startMs:
      startMs !== undefined && Number.isSafeInteger(startMs)
        ? startMs
        : undefined,
    endMs:
      endMs !== undefined && Number.isSafeInteger(endMs) ? endMs : undefined,
  }
}

export function serializeDateTimeRangeString(
  startMs?: number,
  endMs?: number,
): string | undefined {
  if (startMs === undefined && endMs === undefined) return undefined
  return `${startMs ?? ''}|${endMs ?? ''}`
}

function epochMsToGmt7WallClock(epochMs: number): Gmt7WallClock {
  const shifted = new Date(epochMs + GMT7_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  }
}

function gmt7WallClockToEpochMs(parts: Gmt7WallClock): number {
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hours,
      parts.minutes,
      parts.seconds,
      0,
    ) - GMT7_OFFSET_MS
  )
}

function formatWallClockSummary(parts: Gmt7WallClock): string {
  const month = MONTHS_SHORT[parts.month - 1] ?? 'Jan'
  const hh = String(parts.hours).padStart(2, '0')
  const mm = String(parts.minutes).padStart(2, '0')
  const ss = String(parts.seconds).padStart(2, '0')
  return `${month} ${parts.day}, ${parts.year} ${hh}:${mm}:${ss}`
}

function formatTimeTriplet(parts: {
  hours: number
  minutes: number
  seconds: number
}) {
  return {
    hh: String(parts.hours).padStart(2, '0'),
    mm: String(parts.minutes).padStart(2, '0'),
    ss: String(parts.seconds).padStart(2, '0'),
  }
}

interface TimeSelectorRowProps {
  title: string
  prefix: 'Start' | 'End'
  hours: number
  minutes: number
  seconds: number
  disabled?: boolean
  onChange: (next: { hours: number; minutes: number; seconds: number }) => void
}

function TimeSelectorRow({
  title,
  prefix,
  hours,
  minutes,
  seconds,
  disabled,
  onChange,
}: Readonly<TimeSelectorRowProps>) {
  const formatted = formatTimeTriplet({ hours, minutes, seconds })

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs font-medium">{title}</span>
      <div className="flex items-center gap-1">
        <Select
          value={formatted.hh}
          disabled={disabled}
          onValueChange={(nextVal) => {
            if (nextVal == null) return
            onChange({ hours: Number(nextVal), minutes, seconds })
          }}
        >
          <SelectTrigger
            size="small"
            aria-label={`${prefix} hour (GMT+7)`}
            className="w-16"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HOURS.map((h) => (
              <SelectItem key={h} value={h}>
                {h}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground text-xs">:</span>
        <Select
          value={formatted.mm}
          disabled={disabled}
          onValueChange={(nextVal) => {
            if (nextVal == null) return
            onChange({ hours, minutes: Number(nextVal), seconds })
          }}
        >
          <SelectTrigger
            size="small"
            aria-label={`${prefix} minute (GMT+7)`}
            className="w-16"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MINUTES_OR_SECONDS.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground text-xs">:</span>
        <Select
          value={formatted.ss}
          disabled={disabled}
          onValueChange={(nextVal) => {
            if (nextVal == null) return
            onChange({ hours, minutes, seconds: Number(nextVal) })
          }}
        >
          <SelectTrigger
            size="small"
            aria-label={`${prefix} second (GMT+7)`}
            className="w-16"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MINUTES_OR_SECONDS.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

/**
 * Reusable GMT+7 date & time range control backed by `@tritronik-ui/datepicker` + `Select`
 * time pickers (no presets, no duration cap, no free-text input).
 */
export function ListDateTimeRangeControl({
  id,
  label = 'Date & time range',
  placeholder = 'Select date & time range',
  value,
  invalid = false,
  disabled = false,
  onChange,
  className,
}: Readonly<ListDateTimeRangeControlProps>) {
  const [pendingStartTime, setPendingStartTime] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
  })
  const [pendingEndTime, setPendingEndTime] = useState({
    hours: 23,
    minutes: 59,
    seconds: 59,
  })

  const { startMs, endMs } = useMemo(
    () => parseDateTimeRangeString(value),
    [value],
  )

  const startClock = useMemo(
    () => (startMs !== undefined ? epochMsToGmt7WallClock(startMs) : undefined),
    [startMs],
  )
  const endClock = useMemo(
    () => (endMs !== undefined ? epochMsToGmt7WallClock(endMs) : undefined),
    [endMs],
  )

  const effectiveStartTime = startClock
    ? {
        hours: startClock.hours,
        minutes: startClock.minutes,
        seconds: startClock.seconds,
      }
    : pendingStartTime

  const effectiveEndTime = endClock
    ? {
        hours: endClock.hours,
        minutes: endClock.minutes,
        seconds: endClock.seconds,
      }
    : pendingEndTime

  const selectedDateRange = useMemo<DateRange | undefined>(() => {
    if (!startClock && !endClock) return undefined
    return {
      from: startClock
        ? new Date(startClock.year, startClock.month - 1, startClock.day)
        : undefined,
      to: endClock
        ? new Date(endClock.year, endClock.month - 1, endClock.day)
        : undefined,
    }
  }, [startClock, endClock])

  const displayText = useMemo(() => {
    if (startClock && endClock) {
      return `${formatWallClockSummary(startClock)} ~ ${formatWallClockSummary(endClock)} GMT+7`
    }
    if (startClock) {
      return `From ${formatWallClockSummary(startClock)} GMT+7`
    }
    if (endClock) {
      return `Until ${formatWallClockSummary(endClock)} GMT+7`
    }
    return placeholder
  }, [startClock, endClock, placeholder])

  const hasValue = startMs !== undefined || endMs !== undefined
  const selectionPhaseRef = useRef<'start' | 'end'>('start')

  const toGmt7EpochMsFromDate = (
    date: Date,
    time: { hours: number; minutes: number; seconds: number },
  ) =>
    gmt7WallClockToEpochMs({
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      ...time,
    })

  const handleClearSelection = () => {
    selectionPhaseRef.current = 'start'
    onChange(undefined)
  }

  const handleCalendarSelect = (
    range: DateRange | undefined,
    selectedDay?: Date,
  ) => {
    if (!startClock && endClock && endMs !== undefined && selectedDay) {
      const nextStartMs = toGmt7EpochMsFromDate(selectedDay, effectiveStartTime)
      selectionPhaseRef.current = 'start'
      onChange(serializeDateTimeRangeString(nextStartMs, endMs))
      return
    }

    if (startClock && !endClock && startMs !== undefined && selectedDay) {
      const nextEndMs = toGmt7EpochMsFromDate(selectedDay, effectiveEndTime)
      selectionPhaseRef.current = 'start'
      onChange(serializeDateTimeRangeString(startMs, nextEndMs))
      return
    }

    if (selectedDay) {
      const effectivePhase =
        !startClock && !endClock ? 'start' : selectionPhaseRef.current

      if (effectivePhase === 'start' || !startClock) {
        const nextStartMs = toGmt7EpochMsFromDate(
          selectedDay,
          effectiveStartTime,
        )
        const nextEndMs = toGmt7EpochMsFromDate(selectedDay, effectiveEndTime)
        selectionPhaseRef.current = 'end'
        onChange(serializeDateTimeRangeString(nextStartMs, nextEndMs))
        return
      }

      const startDayKey = Date.UTC(
        startClock.year,
        startClock.month - 1,
        startClock.day,
      )
      const clickedDayKey = Date.UTC(
        selectedDay.getFullYear(),
        selectedDay.getMonth(),
        selectedDay.getDate(),
      )

      if (clickedDayKey < startDayKey) {
        const startDate = new Date(
          startClock.year,
          startClock.month - 1,
          startClock.day,
        )
        const nextStartMs = toGmt7EpochMsFromDate(
          selectedDay,
          effectiveStartTime,
        )
        const nextEndMs = toGmt7EpochMsFromDate(startDate, effectiveEndTime)
        selectionPhaseRef.current = 'start'
        onChange(serializeDateTimeRangeString(nextStartMs, nextEndMs))
        return
      }

      const nextEndMs = toGmt7EpochMsFromDate(selectedDay, effectiveEndTime)
      selectionPhaseRef.current = 'start'
      onChange(serializeDateTimeRangeString(startMs, nextEndMs))
      return
    }

    const nextStartMs = range?.from
      ? toGmt7EpochMsFromDate(range.from, effectiveStartTime)
      : undefined
    const nextEndMs = range?.to
      ? toGmt7EpochMsFromDate(range.to, effectiveEndTime)
      : undefined
    selectionPhaseRef.current = 'start'
    onChange(serializeDateTimeRangeString(nextStartMs, nextEndMs))
  }

  const handleStartTimeChange = (next: {
    hours: number
    minutes: number
    seconds: number
  }) => {
    setPendingStartTime(next)
    if (!startClock) return
    const nextStartMs = gmt7WallClockToEpochMs({
      year: startClock.year,
      month: startClock.month,
      day: startClock.day,
      ...next,
    })
    onChange(serializeDateTimeRangeString(nextStartMs, endMs))
  }

  const handleEndTimeChange = (next: {
    hours: number
    minutes: number
    seconds: number
  }) => {
    setPendingEndTime(next)
    if (!endClock) return
    const nextEndMs = gmt7WallClockToEpochMs({
      year: endClock.year,
      month: endClock.month,
      day: endClock.day,
      ...next,
    })
    onChange(serializeDateTimeRangeString(startMs, nextEndMs))
  }

  return (
    <DatePicker
      mode="range"
      id={id}
      size="default"
      fullWidth
      clearable
      showPresets={false}
      showActions={false}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={selectedDateRange}
      onClear={handleClearSelection}
      onCalendarSelect={(nextValue, selectedDay) => {
        handleCalendarSelect(nextValue as DateRange | undefined, selectedDay)
      }}
      formatDisplayText={() => displayText}
      className={cn('justify-start font-sans', className)}
      slotProps={{
        popover: {
          onOpenChange: (open) => {
            if (!open) selectionPhaseRef.current = 'start'
          },
        },
        popoverContent: {
          className: 'w-auto',
        },
      }}
      renderPopoverFooter={() => (
        <div className="border-border space-y-2 border-t px-4 pt-3 pb-4">
          <div className="flex min-h-6 items-center justify-between">
            <span className="text-foreground text-xs font-semibold">
              Time (GMT+7)
            </span>
            {hasValue && (
              <Button
                type="button"
                variant="tertiary"
                size="mini"
                onClick={handleClearSelection}
              >
                Clear
              </Button>
            )}
          </div>
          <TimeSelectorRow
            title="Start"
            prefix="Start"
            hours={effectiveStartTime.hours}
            minutes={effectiveStartTime.minutes}
            seconds={effectiveStartTime.seconds}
            disabled={disabled}
            onChange={handleStartTimeChange}
          />
          <TimeSelectorRow
            title="End"
            prefix="End"
            hours={effectiveEndTime.hours}
            minutes={effectiveEndTime.minutes}
            seconds={effectiveEndTime.seconds}
            disabled={disabled}
            onChange={handleEndTimeChange}
          />
        </div>
      )}
    />
  )
}

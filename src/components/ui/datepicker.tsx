'use client'

import { cva, type VariantProps } from 'class-variance-authority'
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format as formatDate,
  type Locale,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from 'date-fns'
import { CalendarIcon, XIcon } from 'lucide-react'
import type {
  AriaAttributes,
  ComponentProps,
  MouseEvent,
  ReactNode,
  Ref,
} from 'react'
import { useId, useMemo, useState } from 'react'
import type { DateRange, Matcher } from 'react-day-picker'

import { Button } from '@/components/ui/button'
import { Calendar, type CalendarProps } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

type DatePickerMode = 'single' | 'range' | 'multiple'
type DatePickerValue = Date | DateRange | Date[]

interface DatePickerPreset {
  label: string
  getValue: () => DatePickerValue
}

interface DatePickerSlotProps {
  popover?: ComponentProps<typeof Popover>
  popoverContent?: ComponentProps<typeof PopoverContent>
  button?: ComponentProps<typeof Button>
  calendar?: Omit<
    ComponentProps<typeof Calendar>,
    'mode' | 'selected' | 'onSelect'
  >
}

const datepickerTypographyMap = {
  mini: 'text-xs leading-4 tracking-[0.0042em]',
  small: 'text-sm leading-5 tracking-[0.0018em]',
  default: 'text-base leading-6',
  large: 'text-lg leading-7',
} as const

const datepickerVariantsConfig = {
  size: {
    mini: 'h-6 gap-1 rounded-sm px-2 py-1 text-xs leading-4 tracking-[0.0042em]',
    small: 'h-8 gap-1.5 px-3 py-2 text-sm leading-5 tracking-[0.0018em]',
    default: 'h-10 gap-2 px-4 py-3 text-base leading-6',
    large: 'h-12 gap-3 px-5 py-4 text-lg leading-7',
  },
  fullWidth: {
    true: 'w-full',
    false: 'inline-flex',
  },
}

const datepickerClearRightMap = {
  mini: 'right-2',
  small: 'right-3',
  default: 'right-4',
  large: 'right-5',
} as const

const datepickerClearPaddingMap = {
  mini: 'pr-6',
  small: 'pr-8',
  default: 'pr-10',
  large: 'pr-12',
} as const

const datepickerVariants = cva(
  [
    // Layout & geometry
    'relative flex items-center justify-between rounded-lg border shadow-xs outline-none transition-colors select-none',
    // Typography
    'font-normal',
    // Color tokens (idle & hover)
    'border-border bg-input text-foreground hover:bg-input data-hover:bg-input',
    // Focus ring & accessibility (dual-binding)
    'focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-ring-primary',
    'data-focus:border-ring data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid data-focus:outline-ring-primary',
    'data-[focus=true]:border-ring data-[focus=true]:outline-2 data-[focus=true]:outline-offset-1 data-[focus=true]:outline-solid data-[focus=true]:outline-ring-primary',
    'data-popup-open:border-ring data-popup-open:outline-2 data-popup-open:outline-offset-1 data-popup-open:outline-solid data-popup-open:outline-ring-primary',
    'aria-expanded:border-ring aria-expanded:outline-2 aria-expanded:outline-offset-1 aria-expanded:outline-solid aria-expanded:outline-ring-primary',
    // Invalid / Error states (aria-invalid & Field group invalid)
    'aria-invalid:border-destructive-border aria-invalid:shadow-none',
    'aria-invalid:focus-visible:border-destructive-border aria-invalid:focus-visible:outline-2 aria-invalid:focus-visible:outline-offset-1 aria-invalid:focus-visible:outline-solid aria-invalid:focus-visible:outline-ring-error',
    'aria-invalid:data-focus:border-destructive-border aria-invalid:data-focus:outline-2 aria-invalid:data-focus:outline-offset-1 aria-invalid:data-focus:outline-solid aria-invalid:data-focus:outline-ring-error',
    'aria-invalid:data-[focus=true]:border-destructive-border aria-invalid:data-[focus=true]:outline-2 aria-invalid:data-[focus=true]:outline-offset-1 aria-invalid:data-[focus=true]:outline-solid aria-invalid:data-[focus=true]:outline-ring-error',
    'aria-invalid:data-popup-open:border-destructive-border aria-invalid:data-popup-open:outline-2 aria-invalid:data-popup-open:outline-offset-1 aria-invalid:data-popup-open:outline-solid aria-invalid:data-popup-open:outline-ring-error',
    'aria-invalid:aria-expanded:border-destructive-border aria-invalid:aria-expanded:outline-2 aria-invalid:aria-expanded:outline-offset-1 aria-invalid:aria-expanded:outline-solid aria-invalid:aria-expanded:outline-ring-error',
    'group-data-[invalid=true]/field:border-destructive-border group-data-[invalid=true]/field:shadow-none',
    'group-data-[invalid=true]/field:focus-visible:border-destructive-border group-data-[invalid=true]/field:focus-visible:outline-2 group-data-[invalid=true]/field:focus-visible:outline-offset-1 group-data-[invalid=true]/field:focus-visible:outline-solid group-data-[invalid=true]/field:focus-visible:outline-ring-error',
    'group-data-[invalid=true]/field:data-focus:border-destructive-border group-data-[invalid=true]/field:data-focus:outline-2 group-data-[invalid=true]/field:data-focus:outline-offset-1 group-data-[invalid=true]/field:data-focus:outline-solid group-data-[invalid=true]/field:data-focus:outline-ring-error',
    'group-data-[invalid=true]/field:data-[focus=true]:border-destructive-border group-data-[invalid=true]/field:data-[focus=true]:outline-2 group-data-[invalid=true]/field:data-[focus=true]:outline-offset-1 group-data-[invalid=true]/field:data-[focus=true]:outline-solid group-data-[invalid=true]/field:data-[focus=true]:outline-ring-error',
    'group-data-[invalid=true]/field:data-popup-open:border-destructive-border group-data-[invalid=true]/field:data-popup-open:outline-2 group-data-[invalid=true]/field:data-popup-open:outline-offset-1 group-data-[invalid=true]/field:data-popup-open:outline-solid group-data-[invalid=true]/field:data-popup-open:outline-ring-error',
    'group-data-[invalid=true]/field:aria-expanded:border-destructive-border group-data-[invalid=true]/field:aria-expanded:outline-2 group-data-[invalid=true]/field:aria-expanded:outline-offset-1 group-data-[invalid=true]/field:aria-expanded:outline-solid group-data-[invalid=true]/field:aria-expanded:outline-ring-error',
    // Disabled state
    'disabled:border-border disabled:bg-mute-input disabled:text-foreground disabled:pointer-events-none disabled:cursor-not-allowed data-disabled:border-border data-disabled:bg-mute-input data-disabled:text-foreground data-disabled:pointer-events-none data-disabled:cursor-not-allowed',
    // Child constraints
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
  ],
  {
    variants: datepickerVariantsConfig,
    defaultVariants: {
      size: 'default',
      fullWidth: true,
    },
  },
)

function getDefaultPresets(mode: DatePickerMode): DatePickerPreset[] {
  const now = new Date()
  if (mode === 'single') {
    return [
      { label: 'Today', getValue: () => now },
      { label: 'Yesterday', getValue: () => subDays(now, 1) },
      { label: 'This Week', getValue: () => startOfWeek(now) },
      { label: 'This Month', getValue: () => startOfMonth(now) },
      { label: 'This Year', getValue: () => startOfYear(now) },
    ]
  }

  if (mode === 'multiple') {
    return [
      {
        label: 'Today',
        getValue: () => [now],
      },
      {
        label: 'Yesterday',
        getValue: () => [subDays(now, 1)],
      },
      {
        label: 'This Week',
        getValue: () =>
          eachDayOfInterval({
            start: startOfWeek(now),
            end: endOfWeek(now),
          }),
      },
      {
        label: 'Last Week',
        getValue: () =>
          eachDayOfInterval({
            start: startOfWeek(subWeeks(now, 1)),
            end: endOfWeek(subWeeks(now, 1)),
          }),
      },
      {
        label: 'This Month',
        getValue: () =>
          eachDayOfInterval({
            start: startOfMonth(now),
            end: endOfMonth(now),
          }),
      },
      {
        label: 'Last Month',
        getValue: () =>
          eachDayOfInterval({
            start: startOfMonth(subMonths(now, 1)),
            end: endOfMonth(subMonths(now, 1)),
          }),
      },
    ]
  }

  return [
    {
      label: 'Today',
      getValue: () => ({
        from: now,
        to: now,
      }),
    },
    {
      label: 'This Week',
      getValue: () => ({
        from: startOfWeek(now),
        to: endOfWeek(now),
      }),
    },
    {
      label: 'Last Week',
      getValue: () => ({
        from: startOfWeek(subWeeks(now, 1)),
        to: endOfWeek(subWeeks(now, 1)),
      }),
    },
    {
      label: 'This Month',
      getValue: () => ({
        from: startOfMonth(now),
        to: endOfMonth(now),
      }),
    },
    {
      label: 'Last Month',
      getValue: () => ({
        from: startOfMonth(subMonths(now, 1)),
        to: endOfMonth(subMonths(now, 1)),
      }),
    },
    {
      label: 'This Year',
      getValue: () => ({
        from: startOfYear(now),
        to: endOfYear(now),
      }),
    },
    {
      label: 'Last Year',
      getValue: () => ({
        from: startOfYear(subYears(now, 1)),
        to: endOfYear(subYears(now, 1)),
      }),
    },
  ]
}

function isSameDay(a?: Date, b?: Date): boolean {
  if (!a || !b) return false
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function isPresetActive(
  presetVal: DatePickerValue,
  currentVal: DatePickerValue | undefined,
  mode: DatePickerMode,
): boolean {
  if (!currentVal) return false
  if (mode === 'single') return isSameDay(presetVal as Date, currentVal as Date)
  if (mode === 'multiple') {
    const pDates = Array.isArray(presetVal) ? presetVal : []
    const cDates = currentVal as Date[]
    if (
      pDates.length === 0 ||
      cDates.length === 0 ||
      pDates.length !== cDates.length
    ) {
      return false
    }
    return pDates.every((pd) => cDates.some((cd) => isSameDay(pd, cd)))
  }
  const pRange = presetVal as DateRange
  const cRange = currentVal as DateRange
  return (
    isSameDay(pRange?.from, cRange?.from) && isSameDay(pRange?.to, cRange?.to)
  )
}

function getReferenceDate(
  val: DatePickerValue | undefined,
  mode: DatePickerMode,
): Date | undefined {
  if (!val) return undefined
  if (mode === 'single') return val as Date
  if (mode === 'multiple') return (val as Date[])[0]
  return (val as DateRange).from ?? (val as DateRange).to
}

function hasDatePickerValue(
  val: DatePickerValue | undefined,
  mode: DatePickerMode,
): boolean {
  if (!val) return false
  if (mode === 'single') return true
  if (mode === 'multiple') return (val as Date[]).length > 0
  return Boolean((val as DateRange).from || (val as DateRange).to)
}

function resolveIsInvalid(
  ariaInvalid?: AriaAttributes['aria-invalid'],
  slotProps?: DatePickerSlotProps,
): boolean {
  if (ariaInvalid === true || ariaInvalid === 'true') return true
  const buttonInvalid = slotProps?.button?.['aria-invalid']
  return buttonInvalid === true || buttonInvalid === 'true'
}

function computeEffectiveDisabled(
  minDate?: Date,
  maxDate?: Date,
  disabledDates?: Matcher | Matcher[],
  calendarSlotDisabled?: Matcher | Matcher[],
): Matcher | Matcher[] | undefined {
  const matchers: Matcher[] = []
  if (minDate) matchers.push({ before: minDate })
  if (maxDate) matchers.push({ after: maxDate })
  if (disabledDates) {
    if (Array.isArray(disabledDates)) {
      matchers.push(...disabledDates)
    } else {
      matchers.push(disabledDates)
    }
  }
  if (calendarSlotDisabled) {
    if (Array.isArray(calendarSlotDisabled)) {
      matchers.push(...calendarSlotDisabled)
    } else {
      matchers.push(calendarSlotDisabled)
    }
  }
  if (matchers.length === 0) return undefined
  return matchers.length === 1 ? matchers[0] : matchers
}

function serializeDatePickerValue(value: DatePickerValue | undefined): string {
  if (!value) return ''
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) {
    return JSON.stringify(
      value.map((d) => (d instanceof Date ? d.toISOString() : d)),
    )
  }
  const range = value
  return JSON.stringify({
    from: range.from ? range.from.toISOString() : null,
    to: range.to ? range.to.toISOString() : null,
  })
}

function formatDatePickerDisplayText(
  mode: DatePickerMode,
  value: DatePickerValue | undefined,
  format: string,
  placeholder: string,
  locale?: Locale,
): string {
  const formatOpts = locale ? { locale } : undefined
  if (mode === 'single') {
    const date = value as Date | undefined
    return date ? formatDate(date, format, formatOpts) : placeholder
  }

  if (mode === 'multiple') {
    const dates = value as Date[] | undefined
    if (!dates || dates.length === 0) return placeholder
    if (dates.length === 1) return formatDate(dates[0], format, formatOpts)
    return `${dates.length} dates selected`
  }

  const range = value as DateRange | undefined
  if (!range?.from) return placeholder
  if (!range.to) return formatDate(range.from, format, formatOpts)
  return `${formatDate(range.from, format, formatOpts)} ~ ${formatDate(range.to, format, formatOpts)}`
}

function syncDatePickerOpenAndValue({
  isOpen,
  prevOpen,
  value,
  prevValue,
  mode,
  setPrevOpen,
  setPrevValue,
  setDraftValue,
  setCalendarMonth,
}: {
  isOpen: boolean
  prevOpen: boolean
  value: DatePickerValue | undefined
  prevValue: DatePickerValue | undefined
  mode: DatePickerMode
  setPrevOpen: (open: boolean) => void
  setPrevValue: (val: DatePickerValue | undefined) => void
  setDraftValue: (val: DatePickerValue | undefined) => void
  setCalendarMonth: (month: Date) => void
}) {
  if (isOpen === prevOpen && value === prevValue) return
  if (isOpen !== prevOpen) setPrevOpen(isOpen)
  if (value !== prevValue) setPrevValue(value)

  if (isOpen && !prevOpen) {
    setDraftValue(value)
    const targetMonth = getReferenceDate(value, mode)
    if (targetMonth) setCalendarMonth(targetMonth)
    return
  }

  if (!isOpen) setDraftValue(value)
}

function renderDatePickerPresetItem({
  preset,
  presetVariant,
  activeValue,
  mode,
  onPresetClick,
}: {
  preset: DatePickerPreset
  presetVariant: 'list' | 'outline'
  activeValue: DatePickerValue | undefined
  mode: DatePickerMode
  onPresetClick: (presetVal: DatePickerValue) => void
}) {
  const presetVal = preset.getValue()
  const isActive = isPresetActive(presetVal, activeValue, mode)

  if (presetVariant === 'list') {
    return (
      <button
        key={preset.label}
        type="button"
        data-slot="datepicker-preset"
        data-testid="datepicker-preset"
        data-preset-label={preset.label}
        className={cn(
          'flex h-8 w-full items-center justify-start rounded-md px-3 text-xs font-medium transition-colors select-none',
          isActive
            ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )}
        onClick={() => onPresetClick(presetVal)}
      >
        {preset.label}
      </button>
    )
  }

  return (
    <Button
      key={preset.label}
      data-slot="datepicker-preset"
      data-testid="datepicker-preset"
      data-preset-label={preset.label}
      variant={isActive ? 'primary' : 'outline'}
      size="small"
      className={cn(
        'w-full text-xs font-normal transition-colors',
        isActive
          ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
          : 'hover:bg-muted',
      )}
      onClick={() => onPresetClick(presetVal)}
    >
      {preset.label}
    </Button>
  )
}

function renderDatePickerPresets({
  presetList,
  presetVariant,
  activeValue,
  mode,
  onPresetClick,
}: {
  presetList: DatePickerPreset[]
  presetVariant: 'list' | 'outline'
  activeValue: DatePickerValue | undefined
  mode: DatePickerMode
  onPresetClick: (presetVal: DatePickerValue) => void
}) {
  const isListVariant = presetVariant === 'list'

  return (
    <>
      <div
        className={cn(
          'flex shrink-0 flex-col',
          isListVariant
            ? 'border-border w-36 gap-1 border-r pr-3'
            : 'w-32 gap-2 pr-3',
        )}
      >
        {presetList.map((preset) =>
          renderDatePickerPresetItem({
            preset,
            presetVariant,
            activeValue,
            mode,
            onPresetClick,
          }),
        )}
      </div>
      {!isListVariant && <Separator orientation="vertical" />}
    </>
  )
}

function renderDatePickerClearButton({
  resolvedSize,
  onClear,
}: {
  resolvedSize: keyof typeof datepickerClearRightMap
  onClear: (e: MouseEvent) => void
}) {
  return (
    <button
      type="button"
      aria-label="Clear selected date"
      data-slot="datepicker-clear"
      data-testid="datepicker-clear"
      onClick={onClear}
      className={cn(
        'bg-muted text-muted-foreground hover:bg-destructive-subtle hover:text-destructive-text focus-visible:outline-ring-primary absolute top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-sm transition-colors outline-none group-focus-within/picker:inline-flex group-hover/picker:inline-flex focus-visible:inline-flex focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid active:scale-95',
        datepickerClearRightMap[resolvedSize],
        resolvedSize === 'mini' ? 'size-3.5' : 'size-4',
      )}
      title="Clear Value"
    >
      <XIcon
        className={cn(
          'pointer-events-none shrink-0',
          resolvedSize === 'mini' ? 'size-2.5' : 'size-3',
        )}
      />
    </button>
  )
}

function getDatePickerOpenClassName(
  isOpen: boolean,
  isInvalid: boolean,
): string {
  if (!isOpen) return ''
  if (isInvalid) {
    return 'border-destructive-border bg-input aria-expanded:bg-input outline-2 outline-offset-1 outline-solid outline-ring-error'
  }
  return 'border-ring bg-input aria-expanded:bg-input group-data-[invalid=true]/field:border-destructive-border outline-2 outline-offset-1 outline-solid outline-ring-primary group-data-[invalid=true]/field:outline-ring-error'
}

interface DatePickerBaseProps
  extends
    Omit<ComponentProps<'button'>, 'onChange' | 'value' | 'defaultValue'>,
    VariantProps<typeof datepickerVariants> {
  ref?: Ref<HTMLButtonElement>
  format?: string
  locale?: Locale
  minDate?: Date
  maxDate?: Date
  disabledDates?: Matcher | Matcher[]
  clearable?: boolean
  placeholder?: string
  showPresets?: boolean
  presetVariant?: 'list' | 'outline'
  presets?: DatePickerPreset[]
  showActions?: boolean
  cancelText?: string
  applyText?: string
  onApply?: (value: DatePickerValue | undefined) => void
  onCancel?: () => void
  onClear?: () => void
  formatDisplayText?: (value: DatePickerValue | undefined) => string
  renderPopoverFooter?: (context: {
    value: DatePickerValue | undefined
    close: () => void
  }) => ReactNode
  onCalendarSelect?: (
    nextValue: DatePickerValue | undefined,
    selectedDay: Date | undefined,
  ) => void
  startIcon?: ReactNode
  endIcon?: ReactNode
  navIconVariant?: 'chevron' | 'arrow'
  slotProps?: DatePickerSlotProps
}

interface DatePickerSingleProps extends DatePickerBaseProps {
  mode: 'single'
  value?: Date
  defaultValue?: Date
  onChange?: (date: Date | undefined) => void
}

interface DatePickerRangeProps extends DatePickerBaseProps {
  mode: 'range'
  value?: DateRange
  defaultValue?: DateRange
  onChange?: (range: DateRange | undefined) => void
}

interface DatePickerMultipleProps extends DatePickerBaseProps {
  mode: 'multiple'
  value?: Date[]
  defaultValue?: Date[]
  onChange?: (dates: Date[] | undefined) => void
}

type DatePickerProps =
  DatePickerSingleProps | DatePickerRangeProps | DatePickerMultipleProps

function DatePicker(props: Readonly<DatePickerProps>) {
  const {
    mode,
    name,
    id: idProp,
    ref,
    size = 'default',
    format = 'MMM d, y',
    locale,
    minDate,
    maxDate,
    disabledDates,
    fullWidth = true,
    clearable = true,
    placeholder = `Select ${mode === 'single' ? 'a date' : 'dates'}`,
    disabled = false,
    'aria-invalid': ariaInvalid,
    showPresets = false,
    presetVariant = 'list',
    presets,
    showActions = false,
    cancelText = 'Cancel',
    applyText = 'Apply',
    onApply,
    onCancel,
    onClear,
    formatDisplayText,
    renderPopoverFooter,
    onCalendarSelect,
    startIcon,
    endIcon,
    navIconVariant,
    value: controlledValue,
    defaultValue,
    slotProps,
    onChange,
    className,
    ...restProps
  } = props
  const generatedId = useId()
  const id = idProp ?? generatedId

  const isInvalid = resolveIsInvalid(ariaInvalid, slotProps)

  const isControlled = controlledValue !== undefined
  const [internalValue, setInternalValue] = useState<
    DatePickerValue | undefined
  >(defaultValue)
  const value = isControlled ? controlledValue : internalValue

  const setValue = (newVal: DatePickerValue | undefined) => {
    if (!isControlled) setInternalValue(newVal)
    onChange?.(newVal as never)
  }

  const [internalOpen, setInternalOpen] = useState(false)
  const [draftValue, setDraftValue] = useState<DatePickerValue | undefined>(
    value,
  )

  const isOpen = slotProps?.popover?.open ?? internalOpen
  const activeValue = showActions ? draftValue : value

  const presetList = presets ?? getDefaultPresets(mode)
  const textSizeClass = datepickerTypographyMap[size ?? 'default']

  const effectiveDisabled = useMemo(
    () =>
      computeEffectiveDisabled(
        minDate,
        maxDate,
        disabledDates,
        slotProps?.calendar?.disabled,
      ),
    [minDate, maxDate, disabledDates, slotProps?.calendar?.disabled],
  )

  const serializedValue = useMemo(
    () => serializeDatePickerValue(value),
    [value],
  )

  const initialMonth = useMemo(
    () => getReferenceDate(activeValue, mode) ?? new Date(),
    [mode, activeValue],
  )

  const [calendarMonth, setCalendarMonth] = useState<Date>(initialMonth)

  const handleOpenChange = (open: boolean) => {
    setInternalOpen(open)
    if (!open) return
    setDraftValue(value)
    const targetMonth = getReferenceDate(value, mode)
    if (targetMonth) setCalendarMonth(targetMonth)
  }

  const displayText = useMemo(
    () =>
      formatDisplayText
        ? formatDisplayText(value)
        : formatDatePickerDisplayText(mode, value, format, placeholder, locale),
    [formatDisplayText, mode, value, format, locale, placeholder],
  )

  const hasValue = hasDatePickerValue(value, mode)
  const resolvedEndIcon = slotProps?.button?.endIcon ?? endIcon

  const closePopover = () => {
    setInternalOpen(false)
  }

  const commitDateSelection = (
    nextVal: DatePickerValue | undefined,
    shouldCloseOnSingle: boolean,
  ) => {
    if (showActions) {
      setDraftValue(nextVal)
      return
    }
    setValue(nextVal)
    if (shouldCloseOnSingle) setInternalOpen(false)
  }

  const handleClear = (e: MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    commitDateSelection(undefined, false)
    onClear?.()
  }

  const handleSelectDate = (
    val: DatePickerValue | undefined,
    selectedDay?: Date,
  ) => {
    if (onCalendarSelect) {
      onCalendarSelect(val, selectedDay)
      return
    }
    commitDateSelection(val, mode === 'single' && Boolean(val))
  }

  const handlePresetClick = (presetVal: DatePickerValue) => {
    const targetDate = getReferenceDate(presetVal, mode)
    if (targetDate) setCalendarMonth(targetDate)
    commitDateSelection(presetVal, mode === 'single')
  }

  const handleApply = () => {
    setValue(draftValue)
    onApply?.(draftValue)
    setInternalOpen(false)
  }

  const handleCancel = () => {
    setDraftValue(value)
    onCancel?.()
    setInternalOpen(false)
  }

  const [prevOpen, setPrevOpen] = useState(isOpen)
  const [prevValue, setPrevValue] = useState(value)

  syncDatePickerOpenAndValue({
    isOpen,
    prevOpen,
    value,
    prevValue,
    mode,
    setPrevOpen,
    setPrevValue,
    setDraftValue,
    setCalendarMonth,
  })

  const resolvedSize = size ?? 'default'
  const showClearButton = hasValue && clearable && !disabled

  return (
    <div
      className={cn(
        'group/picker relative',
        fullWidth ? 'w-full' : 'inline-flex w-fit',
      )}
    >
      {name && (
        <input
          type="hidden"
          name={name}
          value={serializedValue}
          disabled={disabled}
          aria-invalid={isInvalid ? true : undefined}
          data-slot="datepicker-input"
          data-testid="datepicker-input"
        />
      )}
      <Popover
        {...slotProps?.popover}
        open={isOpen}
        onOpenChange={(open, eventDetails) => {
          slotProps?.popover?.onOpenChange?.(open, eventDetails)
          handleOpenChange(open)
        }}
      >
        <PopoverTrigger
          disabled={disabled}
          aria-invalid={isInvalid ? true : undefined}
          render={
            <Button
              ref={ref}
              id={id}
              variant="outline"
              data-slot="datepicker-trigger"
              data-testid="datepicker"
              disabled={disabled}
              aria-invalid={isInvalid ? true : undefined}
              startIcon={
                startIcon ?? (
                  <CalendarIcon className="text-muted-foreground size-4 shrink-0" />
                )
              }
              {...restProps}
              {...slotProps?.button}
              className={cn(
                datepickerVariants({ size, fullWidth }),
                getDatePickerOpenClassName(isOpen, isInvalid),
                !hasValue && 'text-muted-foreground',
                showClearButton &&
                  !resolvedEndIcon &&
                  datepickerClearPaddingMap[resolvedSize],
                className,
                slotProps?.button?.className,
              )}
            >
              <div className="flex min-w-0 flex-1 items-center">
                <span
                  className={cn('truncate', textSizeClass)}
                  title={displayText}
                >
                  {displayText}
                </span>
              </div>
              {resolvedEndIcon && (
                <span
                  data-slot="datepicker-end-icon"
                  data-testid="datepicker-end-icon"
                  className={cn(
                    'flex shrink-0 items-center justify-center',
                    showClearButton &&
                      'group-focus-within/picker:opacity-0 group-hover/picker:opacity-0',
                  )}
                >
                  {resolvedEndIcon}
                </span>
              )}
            </Button>
          }
        />
        <PopoverContent
          data-slot="datepicker-content"
          data-testid="datepicker-content"
          align="start"
          {...slotProps?.popoverContent}
          className={cn('bg-card p-0', slotProps?.popoverContent?.className)}
        >
          <div className="flex flex-col">
            <div className="flex items-stretch p-4">
              {showPresets &&
                renderDatePickerPresets({
                  presetList,
                  presetVariant,
                  activeValue,
                  mode,
                  onPresetClick: handlePresetClick,
                })}
              <div className={cn(showPresets && 'pl-3')}>
                <Calendar
                  {...({
                    mode,
                    selected: activeValue,
                    onSelect: handleSelectDate,
                    month: calendarMonth,
                    onMonthChange: setCalendarMonth,
                    navIconVariant,
                    locale,
                    ...(mode === 'range' ? { resetOnSelect: true } : {}),
                    ...slotProps?.calendar,
                    disabled: effectiveDisabled,
                  } as CalendarProps)}
                />
              </div>
            </div>

            {renderPopoverFooter?.({
              value: activeValue,
              close: closePopover,
            })}

            {showActions && (
              <>
                <Separator />
                <div
                  data-slot="datepicker-actions"
                  data-testid="datepicker-actions"
                  className="flex items-center justify-end gap-3 p-4"
                >
                  <Button variant="outline" size="small" onClick={handleCancel}>
                    {cancelText}
                  </Button>
                  <Button variant="primary" size="small" onClick={handleApply}>
                    {applyText}
                  </Button>
                </div>
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {showClearButton &&
        renderDatePickerClearButton({
          resolvedSize,
          onClear: handleClear,
        })}
    </div>
  )
}

// --- Components ---
export { DatePicker }

// --- Variants ---
export { datepickerVariants, datepickerVariantsConfig }

// --- Types ---
export type {
  DatePickerBaseProps,
  DatePickerMode,
  DatePickerMultipleProps,
  DatePickerPreset,
  DatePickerProps,
  DatePickerRangeProps,
  DatePickerSingleProps,
  DatePickerSlotProps,
  DatePickerValue,
}

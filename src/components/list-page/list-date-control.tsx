import type { DateRange } from 'react-day-picker'

import { DatePicker, type DatePickerProps } from '@/components/ui/datepicker'
import { cn } from '@/lib/utils'

interface ListDateControlBaseProps {
  placeholder?: string
  ariaLabel?: string
  minDate?: Date
  maxDate?: Date
  disabled?: boolean
  clearable?: boolean
  showActions?: boolean
  applyText?: string
  cancelText?: string
  size?: DatePickerProps['size']
  format?: string
  className?: string
}

export interface ListSingleDateControlProps extends ListDateControlBaseProps {
  mode: 'single'
  value?: Date
  onChange?: (date: Date | undefined) => void
  onApply?: (date: Date | undefined) => void
  onCancel?: () => void
}

export interface ListRangeDateControlProps extends ListDateControlBaseProps {
  mode: 'range'
  value?: DateRange
  onChange?: (range: DateRange | undefined) => void
  onApply?: (range: DateRange | undefined) => void
  onCancel?: () => void
}

export type ListDateControlProps =
  ListSingleDateControlProps | ListRangeDateControlProps

/**
 * Header-friendly wrapper over `@tritronik-ui/datepicker` supporting `single` or `range` selection.
 */
export function ListDateControl(props: Readonly<ListDateControlProps>) {
  const {
    mode,
    placeholder,
    ariaLabel,
    minDate,
    maxDate,
    disabled = false,
    clearable = true,
    showActions,
    applyText,
    cancelText,
    size = 'small',
    format = 'MMM d, y',
    className,
  } = props

  const resolvedShowActions = showActions ?? mode === 'range'
  const resolvedAriaLabel =
    ariaLabel ?? (mode === 'single' ? 'Filter by date' : 'Filter by date range')
  const resolvedPlaceholder =
    placeholder ?? (mode === 'single' ? 'Select date' : 'Select date range')

  if (mode === 'single') {
    const { value, onChange, onApply, onCancel } = props
    return (
      <DatePicker
        mode="single"
        size={size}
        fullWidth={false}
        format={format}
        minDate={minDate}
        maxDate={maxDate}
        disabled={disabled}
        clearable={clearable}
        showActions={resolvedShowActions}
        applyText={applyText}
        cancelText={cancelText}
        placeholder={resolvedPlaceholder}
        aria-label={resolvedAriaLabel}
        value={value}
        onChange={resolvedShowActions ? undefined : onChange}
        onApply={(applied) => {
          const next = applied instanceof Date ? applied : undefined
          onChange?.(next)
          onApply?.(next)
        }}
        onCancel={onCancel}
        slotProps={{
          button: {
            'aria-label': resolvedAriaLabel,
          },
        }}
        className={cn('min-w-44', className)}
      />
    )
  }

  const { value, onChange, onApply, onCancel } = props
  return (
    <DatePicker
      mode="range"
      size={size}
      fullWidth={false}
      format={format}
      minDate={minDate}
      maxDate={maxDate}
      disabled={disabled}
      clearable={clearable}
      showActions={resolvedShowActions}
      applyText={applyText}
      cancelText={cancelText}
      placeholder={resolvedPlaceholder}
      aria-label={resolvedAriaLabel}
      value={value}
      onChange={resolvedShowActions ? undefined : onChange}
      onApply={(applied) => {
        const next =
          applied && !(applied instanceof Date) && !Array.isArray(applied)
            ? applied
            : undefined
        onChange?.(next)
        onApply?.(next)
      }}
      onCancel={onCancel}
      slotProps={{
        button: {
          'aria-label': resolvedAriaLabel,
        },
      }}
      className={cn('min-w-56', className)}
    />
  )
}

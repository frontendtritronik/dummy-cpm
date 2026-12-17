import { CheckIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/ui/combobox'
import type { ListFilterOption } from '@/hooks/use-configured-filters'
import { cn } from '@/lib/utils'

interface BaseFilterComboboxFieldProps {
  id: string
  label: string
  options: readonly ListFilterOption[]
  placeholder?: string
  emptyText?: string
  invalid?: boolean
  disabled?: boolean
}

interface SingleFilterComboboxFieldProps extends BaseFilterComboboxFieldProps {
  mode: 'single'
  value?: string
  onChange: (nextValue: string | undefined) => void
}

interface MultiFilterComboboxFieldProps extends BaseFilterComboboxFieldProps {
  mode: 'multiple'
  value: readonly string[]
  showChips?: boolean
  onChange: (nextValues: string[]) => void
}

export type FilterComboboxFieldProps =
  SingleFilterComboboxFieldProps | MultiFilterComboboxFieldProps

/**
 * Searchable single-select and checkbox-based multi-select combobox fields
 * aligned with TRION filter dialog & dropdown interaction guidelines.
 */
export function FilterComboboxField(props: Readonly<FilterComboboxFieldProps>) {
  const {
    id,
    label,
    options,
    placeholder = 'Choose or search ...',
    emptyText = 'No options found',
    invalid = false,
    disabled = false,
  } = props

  const [multiInputValue, setMultiInputValue] = useState('')
  const [singleInputValue, setSingleInputValue] = useState<string | undefined>(
    undefined,
  )

  const optionValues = useMemo(
    () => options.map((option) => option.value),
    [options],
  )

  const optionByValue = useMemo(
    () => new Map(options.map((option) => [option.value, option])),
    [options],
  )

  const itemToStringLabel = (val: string) =>
    optionByValue.get(val)?.label ?? val

  if (props.mode === 'single') {
    const selectedLabel = props.value ? itemToStringLabel(props.value) : ''
    const resolvedInputValue = singleInputValue ?? selectedLabel

    return (
      <Combobox<string, false>
        items={optionValues}
        value={props.value ?? null}
        inputValue={resolvedInputValue}
        disabled={disabled}
        itemToStringLabel={itemToStringLabel}
        onInputValueChange={(nextInput) => {
          if (disabled) return
          setSingleInputValue(nextInput)
          if (nextInput === '' && props.value) {
            props.onChange(undefined)
          }
        }}
        onOpenChange={(nextOpen, eventDetails) => {
          if (disabled && nextOpen) {
            eventDetails.cancel()
            return
          }
          if (!nextOpen) {
            setSingleInputValue(undefined)
          }
        }}
        onValueChange={(nextValue) => {
          if (disabled) return
          setSingleInputValue(undefined)
          props.onChange(nextValue ?? undefined)
        }}
      >
        <ComboboxInput
          id={id}
          aria-label={label}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          disabled={disabled}
          showClear={Boolean(props.value) && !disabled}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList>
            {options.map((option) => (
              <ComboboxItem
                key={option.value}
                value={option.value}
                disabled={disabled || option.disabled}
                showIndicator
              >
                {option.label}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    )
  }

  const showChips = props.showChips ?? true
  const selectedSet = new Set(props.value)
  const selectedOptions = options.filter((option) =>
    selectedSet.has(option.value),
  )

  return (
    <div className="space-y-2">
      <Combobox<string, true>
        multiple
        items={optionValues}
        value={[...props.value]}
        inputValue={multiInputValue}
        disabled={disabled}
        itemToStringLabel={itemToStringLabel}
        onInputValueChange={(nextInput, eventDetails) => {
          if (disabled) return
          // Preserve typed search text while toggling checkboxes inside the list.
          if (eventDetails.reason === 'item-press') return
          setMultiInputValue(nextInput)
        }}
        onOpenChange={(nextOpen, eventDetails) => {
          if (disabled && nextOpen) {
            eventDetails.cancel()
            return
          }
          if (!nextOpen && eventDetails.reason === 'item-press') {
            eventDetails.cancel()
            return
          }
          if (!nextOpen) {
            setMultiInputValue('')
          }
        }}
        onValueChange={(nextValues) => {
          if (disabled) return
          props.onChange(Array.from(new Set(nextValues)))
        }}
      >
        <ComboboxInput
          id={id}
          aria-label={label}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          placeholder={
            !showChips && selectedOptions.length > 0
              ? `${selectedOptions.length} selected`
              : placeholder
          }
          showClear={false}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList>
            {options.map((option) => {
              const isSelected = selectedSet.has(option.value)
              return (
                <ComboboxItem
                  key={option.value}
                  value={option.value}
                  disabled={disabled || option.disabled}
                  showIndicator={false}
                  className="hover:bg-accent data-highlighted:bg-accent data-selected:bg-transparent"
                  startIcon={
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded-sm border shadow-xs transition-colors',
                        isSelected
                          ? 'border-primary bg-primary text-background'
                          : 'border-border bg-input',
                      )}
                    >
                      {isSelected && <CheckIcon className="size-3.5" />}
                    </span>
                  }
                >
                  {option.label}
                </ComboboxItem>
              )
            })}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>

      {showChips && selectedOptions.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={`Selected ${label} options`}
        >
          {selectedOptions.map((option) => (
            <Badge
              key={option.value}
              variant="outline"
              tabIndex={-1}
              className="h-6 gap-1 px-2 py-0.5 tracking-[0.0042em]"
              endIcon={
                <button
                  type="button"
                  aria-label={`Remove ${option.label}`}
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return
                    props.onChange(
                      props.value.filter((item) => item !== option.value),
                    )
                  }}
                  className="text-muted-foreground hover:text-secondary-foreground focus-visible:ring-ring inline-flex cursor-pointer items-center justify-center rounded-xs outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XIcon className="size-3" />
                </button>
              }
            >
              {option.label}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

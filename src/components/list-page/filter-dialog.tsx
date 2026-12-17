import { AlertCircleIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { CheckboxGroup, CheckboxGroupItem } from '@/components/ui/checkbox'
import { DatePicker } from '@/components/ui/datepicker'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SwitchGroup, SwitchGroupItem } from '@/components/ui/switch'
import type {
  FilterFieldValue,
  FilterValuesConstraint,
  ListFilterFieldConfig,
  UseConfiguredFiltersReturn,
} from '@/hooks/use-configured-filters'

import { FilterComboboxField } from './filter-combobox-field'
import { ListDateTimeRangeControl } from './list-date-time-range-control'
import { formatDateToIsoDate, parseIsoDateToDate } from './list-search-schema'

const ALL_SENTINEL = '__ALL__'

export interface FilterDialogDiscardConfig {
  title?: string
  keepEditingText?: string
  discardText?: string
}

export interface FilterDialogProps<
  TValues extends FilterValuesConstraint<TValues>,
> {
  fields: readonly ListFilterFieldConfig<Extract<keyof TValues, string>>[]
  controller: UseConfiguredFiltersReturn<TValues>
  title?: string
  description?: string
  applyText?: string
  applyPendingText?: string
  resetText?: string
  disableApplyWhenClean?: boolean
  disableApplyWhenInvalid?: boolean
  confirmOnDirtyDismiss?: boolean
  discardDialog?: FilterDialogDiscardConfig
}

function renderFilterControl<
  TValues extends FilterValuesConstraint<TValues>,
  TKey extends Extract<keyof TValues, string>,
>(
  field: ListFilterFieldConfig<TKey>,
  fieldId: string,
  currentValue: FilterFieldValue,
  hasError: boolean,
  disabled: boolean,
  setDraftValue: UseConfiguredFiltersReturn<TValues>['setDraftValue'],
) {
  switch (field.type) {
    case 'text': {
      const stringValue = typeof currentValue === 'string' ? currentValue : ''
      return (
        <Input
          id={fieldId}
          size="default"
          value={stringValue}
          clearable={field.clearable ?? true}
          disabled={disabled}
          placeholder={field.placeholder}
          aria-label={field.label}
          aria-invalid={hasError || undefined}
          onChange={(event) => setDraftValue(field.key, event.target.value)}
          onClear={() => setDraftValue(field.key, undefined)}
        />
      )
    }

    case 'date-time-range': {
      const stringValue =
        typeof currentValue === 'string' ? currentValue : undefined
      return (
        <ListDateTimeRangeControl
          id={fieldId}
          label={field.label}
          placeholder={field.placeholder}
          value={stringValue}
          invalid={hasError}
          disabled={disabled}
          onChange={(nextValue) => setDraftValue(field.key, nextValue)}
        />
      )
    }

    case 'date': {
      const stringValue =
        typeof currentValue === 'string' ? currentValue : undefined
      return (
        <DatePicker
          mode="single"
          size="default"
          clearable
          showActions={false}
          minDate={field.minDate}
          maxDate={field.maxDate}
          disabled={disabled}
          placeholder={field.placeholder ?? 'Pick a date'}
          value={parseIsoDateToDate(stringValue)}
          onChange={(date) =>
            setDraftValue(field.key, formatDateToIsoDate(date))
          }
          slotProps={{
            button: {
              id: fieldId,
              'aria-label': field.label,
              'aria-invalid': hasError || undefined,
            },
          }}
        />
      )
    }

    case 'switch': {
      return (
        <SwitchGroup variant="default" placement="start">
          <SwitchGroupItem
            id={fieldId}
            variant="default"
            disabled={disabled}
            checked={Boolean(currentValue)}
            aria-invalid={hasError || undefined}
            onCheckedChange={(checked) => setDraftValue(field.key, checked)}
            title={field.switchLabel ?? field.label}
          />
        </SwitchGroup>
      )
    }

    case 'checkbox-group': {
      const selectedValues = Array.isArray(currentValue) ? currentValue : []
      return (
        <CheckboxGroup
          variant="default"
          placement="start"
          value={selectedValues}
          onValueChange={(nextValues) => setDraftValue(field.key, nextValues)}
          className="gap-1.5"
        >
          {field.options.map((option) => (
            <CheckboxGroupItem
              key={option.value}
              value={option.value}
              title={option.label}
              disabled={disabled || option.disabled}
              aria-invalid={hasError || undefined}
            />
          ))}
        </CheckboxGroup>
      )
    }

    case 'multi-select': {
      const selectedValues = Array.isArray(currentValue) ? currentValue : []
      return (
        <FilterComboboxField
          mode="multiple"
          id={fieldId}
          label={field.label}
          options={field.options}
          value={selectedValues}
          placeholder={field.placeholder ?? 'Choose or search ...'}
          emptyText={field.emptyText}
          showChips={field.showChips}
          invalid={hasError}
          disabled={disabled}
          onChange={(nextValues) => setDraftValue(field.key, nextValues)}
        />
      )
    }

    case 'select': {
      const stringValue =
        typeof currentValue === 'string' ? currentValue : undefined
      if (field.searchable !== false) {
        return (
          <FilterComboboxField
            mode="single"
            id={fieldId}
            label={field.label}
            options={field.options}
            value={stringValue}
            placeholder={field.placeholder ?? 'Choose or search ...'}
            emptyText={field.emptyText}
            invalid={hasError}
            disabled={disabled}
            onChange={(nextValue) => setDraftValue(field.key, nextValue)}
          />
        )
      }

      const allLabel = field.allLabel ?? `All ${field.label}`
      const selectedOption = field.options.find(
        (option) => option.value === stringValue,
      )
      const displayLabel = selectedOption?.label ?? allLabel

      return (
        <Select
          value={stringValue ?? ALL_SENTINEL}
          disabled={disabled}
          onValueChange={(nextValue) => {
            setDraftValue(
              field.key,
              nextValue === ALL_SENTINEL || nextValue == null
                ? undefined
                : String(nextValue),
            )
          }}
        >
          <SelectTrigger
            id={fieldId}
            size="default"
            aria-label={field.label}
            aria-invalid={hasError || undefined}
            className="w-full"
          >
            <SelectValue placeholder={field.placeholder ?? allLabel}>
              {displayLabel}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SENTINEL}>{allLabel}</SelectItem>
            {field.options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }
  }
}

/**
 * Configuration-driven filter dialog matching TRION Design System (`6564:5381` / `6317:3311`):
 * borderless header/footer, text/select/multi-select/switch/checkbox/date/GMT+7 date-time-range controls,
 * synchronous or async Apply with inline banner + field errors, and optional dirty-dismiss confirmation.
 */
export function FilterDialog<TValues extends FilterValuesConstraint<TValues>>({
  fields,
  controller,
  title = 'Filters',
  description = 'Apply filters to adjust the data view',
  applyText = 'Apply',
  applyPendingText,
  resetText = 'Reset',
  disableApplyWhenClean = false,
  disableApplyWhenInvalid = false,
  confirmOnDirtyDismiss = false,
  discardDialog,
}: Readonly<FilterDialogProps<TValues>>) {
  const {
    open,
    setOpen,
    draftValues,
    errors,
    applyError,
    isApplying,
    hasValidationErrors,
    isDirty,
    setDraftValue,
    applyAsync,
    resetDraft,
    cancel,
  } = controller

  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (isApplying) return
      if (confirmOnDirtyDismiss && isDirty) {
        setDiscardConfirmOpen(true)
        return
      }
    }
    setDiscardConfirmOpen(false)
    setOpen(nextOpen)
  }

  const isApplyDisabled =
    isApplying ||
    (disableApplyWhenClean && !isDirty) ||
    (disableApplyWhenInvalid && hasValidationErrors)

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent size="default">
          <DialogHeader border={false}>
            <DialogTitle>{title}</DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </DialogHeader>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void applyAsync()
            }}
          >
            <DialogBody>
              {applyError && (
                <div
                  role="alert"
                  data-slot="filter-dialog-apply-error"
                  className="border-destructive-border bg-destructive-subtle text-destructive-text mb-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm"
                >
                  <AlertCircleIcon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <span>{applyError}</span>
                </div>
              )}

              <FieldGroup>
                {fields.map((field) => {
                  const fieldId = `list-filter-${field.key}`
                  const currentValue = draftValues[field.key]
                  const errorMessage = errors[field.key]

                  return (
                    <Field
                      key={field.key}
                      data-invalid={errorMessage ? true : undefined}
                    >
                      <FieldLabel
                        htmlFor={
                          field.type === 'checkbox-group' ||
                          field.type === 'switch'
                            ? undefined
                            : fieldId
                        }
                      >
                        {field.label}
                      </FieldLabel>
                      {renderFilterControl(
                        field,
                        fieldId,
                        currentValue,
                        Boolean(errorMessage),
                        isApplying,
                        setDraftValue,
                      )}
                      {errorMessage && <FieldError>{errorMessage}</FieldError>}
                    </Field>
                  )
                })}
              </FieldGroup>
            </DialogBody>

            <DialogFooter border={false} layout="responsive" className="gap-3">
              <Button
                type="button"
                variant="outline"
                size="default"
                disabled={isApplying}
                onClick={resetDraft}
              >
                {resetText}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="default"
                disabled={isApplyDisabled}
              >
                {isApplying ? (applyPendingText ?? applyText) : applyText}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {confirmOnDirtyDismiss && (
        <Dialog
          open={discardConfirmOpen}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setDiscardConfirmOpen(false)
            }
          }}
        >
          <DialogContent size="small" role="alertdialog">
            <DialogHeader border={false} showCloseButton={false}>
              <DialogTitle>
                {discardDialog?.title ?? 'Discard unsaved changes?'}
              </DialogTitle>
            </DialogHeader>
            <DialogFooter border={false} layout="responsive" className="gap-3">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setDiscardConfirmOpen(false)}
              >
                {discardDialog?.keepEditingText ?? 'Keep editing'}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="default"
                onClick={() => {
                  setDiscardConfirmOpen(false)
                  cancel()
                }}
              >
                {discardDialog?.discardText ?? 'Discard'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

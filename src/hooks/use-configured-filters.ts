import { useCallback, useMemo, useRef, useState } from 'react'
import type { z } from 'zod'

import { parseDateTimeRangeString } from '@/components/list-page/list-date-time-range-control'

export type FilterFieldValue = string | string[] | boolean | undefined

export interface ListFilterOption {
  label: string
  value: string
  disabled?: boolean
}

interface BaseListFilterFieldConfig<
  TKey extends string,
  TValue extends FilterFieldValue,
> {
  key: TKey
  label: string
  placeholder?: string
  schema?: z.ZodType<TValue>
}

export interface ListTextFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string | undefined> {
  type: 'text'
  clearable?: boolean
}

export interface ListSelectFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string | undefined> {
  type: 'select'
  options: readonly ListFilterOption[]
  allLabel?: string
  emptyText?: string
  /** Set `false` to render a non-searchable Select instead of a searchable Combobox. */
  searchable?: boolean
}

export interface ListMultiSelectFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string[] | undefined> {
  type: 'multi-select'
  options: readonly ListFilterOption[]
  emptyText?: string
  /** Displays removable selected chips below the input (defaults to `true`). */
  showChips?: boolean
}

export interface ListSwitchFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, boolean | undefined> {
  type: 'switch'
  switchLabel?: string
}

export interface ListCheckboxGroupFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string[] | undefined> {
  type: 'checkbox-group'
  options: readonly ListFilterOption[]
}

export interface ListDateFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string | undefined> {
  type: 'date'
  minDate?: Date
  maxDate?: Date
}

export interface ListDateTimeRangeFilterFieldConfig<
  TKey extends string = string,
> extends BaseListFilterFieldConfig<TKey, string | undefined> {
  type: 'date-time-range'
  invalidRangeMessage?: string
}

export type ListFilterFieldConfig<TKey extends string = string> =
  | ListTextFilterFieldConfig<TKey>
  | ListSelectFilterFieldConfig<TKey>
  | ListMultiSelectFilterFieldConfig<TKey>
  | ListSwitchFilterFieldConfig<TKey>
  | ListCheckboxGroupFilterFieldConfig<TKey>
  | ListDateFilterFieldConfig<TKey>
  | ListDateTimeRangeFilterFieldConfig<TKey>

export type FilterValuesRecord<TKey extends string> = Partial<
  Record<TKey, FilterFieldValue>
>

export type FilterValuesConstraint<TValues> = {
  [K in keyof TValues]: FilterFieldValue
}

export interface FilterApplyErrorResolution<TKey extends string = string> {
  banner?: string | null
  fieldErrors?: Partial<Record<TKey, string>>
}

export interface UseConfiguredFiltersOptions<
  TValues extends FilterValuesConstraint<TValues>,
> {
  fields: readonly ListFilterFieldConfig<Extract<keyof TValues, string>>[]
  appliedValues: TValues
  defaultValues?: TValues
  validate?: (
    draft: TValues,
  ) => Partial<Record<Extract<keyof TValues, string>, string>> | null
  onApply: (nextValues: TValues) => void | boolean | Promise<void | boolean>
  onApplyError?: (
    error: unknown,
  ) => FilterApplyErrorResolution<Extract<keyof TValues, string>>
}

export interface UseConfiguredFiltersReturn<
  TValues extends FilterValuesConstraint<TValues>,
> {
  open: boolean
  setOpen: (open: boolean) => void
  openDialog: () => void
  draftValues: TValues
  errors: Partial<Record<Extract<keyof TValues, string>, string>>
  applyError: string | null
  isApplying: boolean
  hasValidationErrors: boolean
  activeCount: number
  isDirty: boolean
  setDraftValue: <TKey extends Extract<keyof TValues, string>>(
    key: TKey,
    value: TValues[TKey] | FilterFieldValue,
  ) => void
  apply: () => boolean
  applyAsync: () => Promise<boolean>
  resetDraft: () => void
  cancel: () => void
}

function normalizeDraftFieldValue(
  value: FilterFieldValue,
  defaultValue?: FilterFieldValue,
): FilterFieldValue {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? value : undefined
  }
  if (Array.isArray(value)) {
    const unique = Array.from(
      new Set(value.filter((item) => item.trim().length > 0)),
    )
    return unique.length > 0 ? unique : undefined
  }
  if (typeof value === 'boolean') {
    if (value) return true
    return defaultValue !== undefined ? false : undefined
  }
  return undefined
}

function normalizeComparableValue(value: FilterFieldValue): FilterFieldValue {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (Array.isArray(value)) {
    const unique = Array.from(
      new Set(value.filter((item) => item.trim().length > 0)),
    ).sort((a, b) => a.localeCompare(b))
    return unique.length > 0 ? unique : undefined
  }
  if (typeof value === 'boolean') {
    return value ? true : undefined
  }
  return undefined
}

function isFieldValueEqual(
  left: FilterFieldValue,
  right: FilterFieldValue,
): boolean {
  const normLeft = normalizeComparableValue(left)
  const normRight = normalizeComparableValue(right)

  if (Array.isArray(normLeft) && Array.isArray(normRight)) {
    if (normLeft.length !== normRight.length) return false
    return normLeft.every((item, index) => item === normRight[index])
  }

  return normLeft === normRight
}

function buildEmptyValues<TValues extends FilterValuesConstraint<TValues>>(
  fields: readonly ListFilterFieldConfig<Extract<keyof TValues, string>>[],
  defaultValues?: TValues,
): TValues {
  const result = {} as Record<string, FilterFieldValue>
  for (const field of fields) {
    result[field.key] = defaultValues?.[field.key]
  }
  return result as TValues
}

function areFilterValuesEqual<TValues extends FilterValuesConstraint<TValues>>(
  left: TValues,
  right: TValues,
  fields: readonly ListFilterFieldConfig<Extract<keyof TValues, string>>[],
): boolean {
  return fields.every((field) =>
    isFieldValueEqual(left[field.key], right[field.key]),
  )
}

function isPromiseLike(value: unknown): value is Promise<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof (value as { then?: unknown }).then === 'function'
  )
}

function validateSingleField<TValues extends FilterValuesConstraint<TValues>>(
  field: ListFilterFieldConfig<Extract<keyof TValues, string>>,
  raw: TValues[Extract<keyof TValues, string>],
): {
  error?: string
  parsedValue?: TValues[Extract<keyof TValues, string>]
} {
  if (field.type === 'date-time-range' && typeof raw === 'string') {
    const { startMs, endMs } = parseDateTimeRangeString(raw)
    if (startMs !== undefined && endMs !== undefined && startMs > endMs) {
      return {
        error:
          field.invalidRangeMessage ??
          'Start date & time must be on or before end date & time.',
      }
    }
  }

  if (!field.schema) {
    return {}
  }

  const parsed = field.schema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? `Invalid ${field.label}`,
    }
  }

  return {
    parsedValue: parsed.data as TValues[Extract<keyof TValues, string>],
  }
}

function validateFilterDraft<TValues extends FilterValuesConstraint<TValues>>(
  draftValues: TValues,
  fields: readonly ListFilterFieldConfig<Extract<keyof TValues, string>>[],
  validate?: UseConfiguredFiltersOptions<TValues>['validate'],
) {
  const nextErrors: Partial<Record<Extract<keyof TValues, string>, string>> = {}
  const validated = { ...draftValues }

  for (const field of fields) {
    const result = validateSingleField(field, validated[field.key])
    if (result.error) {
      nextErrors[field.key] = result.error
      continue
    }
    if ('parsedValue' in result) {
      validated[field.key] = result.parsedValue as TValues[typeof field.key]
    }
  }

  if (validate) {
    const customErrors = validate(validated)
    if (customErrors) {
      Object.assign(nextErrors, customErrors)
    }
  }

  return { nextErrors, validated }
}

/**
 * Draft/Apply/Reset/Cancel state controller for configuration-driven list filters.
 * Supports synchronous and asynchronous `onApply` handlers while preserving draft state on failure.
 */
export function useConfiguredFilters<
  TValues extends FilterValuesConstraint<TValues>,
>({
  fields,
  appliedValues,
  defaultValues,
  validate,
  onApply,
  onApplyError,
}: UseConfiguredFiltersOptions<TValues>): UseConfiguredFiltersReturn<TValues> {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [draftValues, setDraftValues] = useState<TValues>(appliedValues)
  const [errors, setErrors] = useState<
    Partial<Record<Extract<keyof TValues, string>, string>>
  >({})
  const [applyError, setApplyError] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const applyEpochRef = useRef(0)

  const effectiveDraftValues = dialogOpen ? draftValues : appliedValues

  const defaultByKey = useMemo(() => {
    const map = new Map<string, FilterFieldValue>()
    for (const field of fields) {
      map.set(field.key, defaultValues?.[field.key])
    }
    return map
  }, [fields, defaultValues])

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && isApplying) return
      applyEpochRef.current += 1
      setDraftValues(appliedValues)
      setErrors({})
      setApplyError(null)
      setIsApplying(false)
      setDialogOpen(nextOpen)
    },
    [appliedValues, isApplying],
  )

  const openDialog = useCallback(() => {
    setOpen(true)
  }, [setOpen])

  const setDraftValue = useCallback(
    <TKey extends Extract<keyof TValues, string>>(
      key: TKey,
      value: TValues[TKey] | FilterFieldValue,
    ) => {
      if (isApplying) return
      const normalized = normalizeDraftFieldValue(value, defaultByKey.get(key))
      setDraftValues((prev) => ({
        ...prev,
        [key]: normalized,
      }))
      setApplyError(null)
      setErrors((prev) => {
        if (!prev[key]) return prev
        const next = { ...prev }
        delete next[key]
        return next
      })
    },
    [defaultByKey, isApplying],
  )

  const resetDraft = useCallback(() => {
    if (isApplying) return
    setDraftValues(buildEmptyValues(fields, defaultValues))
    setErrors({})
    setApplyError(null)
  }, [fields, defaultValues, isApplying])

  const cancel = useCallback(() => {
    applyEpochRef.current += 1
    setDraftValues(appliedValues)
    setErrors({})
    setApplyError(null)
    setIsApplying(false)
    setDialogOpen(false)
  }, [appliedValues])

  const handleAsyncApplyOutcome = useCallback(
    async (promise: Promise<unknown>, epoch: number): Promise<boolean> => {
      try {
        const result = await promise
        if (epoch !== applyEpochRef.current) {
          return false
        }
        setIsApplying(false)
        if (result === false) {
          return false
        }
        setErrors({})
        setApplyError(null)
        setDialogOpen(false)
        return true
      } catch (error) {
        if (epoch !== applyEpochRef.current) {
          return false
        }
        setIsApplying(false)
        const resolved = onApplyError?.(error)
        if (resolved?.fieldErrors) {
          setErrors(resolved.fieldErrors)
        }
        setApplyError(
          resolved?.banner ??
            (error instanceof Error && error.message
              ? error.message
              : 'Unable to apply filters. Please try again.'),
        )
        return false
      }
    },
    [onApplyError],
  )

  const startApply = useCallback((): {
    started: boolean
    promise?: Promise<boolean>
  } => {
    if (isApplying) return { started: false }

    const { nextErrors, validated } = validateFilterDraft(
      draftValues,
      fields,
      validate,
    )

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return { started: false }
    }

    setErrors({})
    setApplyError(null)

    const epoch = ++applyEpochRef.current
    try {
      const result = onApply(validated)
      if (isPromiseLike(result)) {
        setIsApplying(true)
        return {
          started: true,
          promise: handleAsyncApplyOutcome(result, epoch),
        }
      }
      if (result === false) {
        return { started: false }
      }
      setDialogOpen(false)
      return { started: true }
    } catch (error) {
      const resolved = onApplyError?.(error)
      if (resolved?.fieldErrors) {
        setErrors(resolved.fieldErrors)
      }
      setApplyError(
        resolved?.banner ??
          (error instanceof Error && error.message
            ? error.message
            : 'Unable to apply filters. Please try again.'),
      )
      return { started: false }
    }
  }, [
    draftValues,
    fields,
    handleAsyncApplyOutcome,
    isApplying,
    onApply,
    onApplyError,
    validate,
  ])

  const applyAsync = useCallback(async (): Promise<boolean> => {
    const outcome = startApply()
    if (outcome.promise) {
      return await outcome.promise
    }
    return outcome.started
  }, [startApply])

  const apply = useCallback((): boolean => {
    const outcome = startApply()
    if (outcome.promise) {
      void outcome.promise
    }
    return outcome.started
  }, [startApply])

  const hasValidationErrors = useMemo(() => {
    const { nextErrors } = validateFilterDraft(
      effectiveDraftValues,
      fields,
      validate,
    )
    return Object.keys(nextErrors).length > 0
  }, [effectiveDraftValues, fields, validate])

  const activeCount = useMemo(
    () =>
      fields.reduce((count, field) => {
        const val = appliedValues[field.key]
        const def = defaultValues?.[field.key]
        return !isFieldValueEqual(val, def) ? count + 1 : count
      }, 0),
    [fields, appliedValues, defaultValues],
  )

  const isDirty = useMemo(
    () => !areFilterValuesEqual(effectiveDraftValues, appliedValues, fields),
    [effectiveDraftValues, appliedValues, fields],
  )

  return {
    open: dialogOpen,
    setOpen,
    openDialog,
    draftValues: effectiveDraftValues,
    errors,
    applyError,
    isApplying,
    hasValidationErrors,
    activeCount,
    isDirty,
    setDraftValue,
    apply,
    applyAsync,
    resetDraft,
    cancel,
  }
}

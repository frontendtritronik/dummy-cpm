import { AlertCircleIcon, RefreshCwIcon, ShieldAlertIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxSearch,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
} from '@/components/ui/combobox'
import { Spinner } from '@/components/ui/spinner'
import { type RoleLookupOption, useRoleLookupQuery } from '@/features/roles'
import { getApiErrorStatus } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { getUserApiErrorMessage } from '../lib/user-error'

const ROLE_LOOKUP_PAGE_SIZE = 10

export interface RoleComboboxProps {
  id?: string
  value: string
  initialRoleName?: string
  onChange: (roleId: string, option: RoleLookupOption | null) => void
  onBlur?: () => void
  disabled?: boolean
  invalid?: boolean
  ariaDescribedBy?: string
  placeholder?: string
  className?: string
  onTriggerRef?: (element: HTMLButtonElement | null) => void
  onForbiddenChange?: (forbidden: boolean) => void
  searchDebounceMs?: number
}

interface RoleLookupPopupBodyProps {
  isForbidden: boolean
  isLoadingOptions: boolean
  hasNonForbiddenError: boolean
  safeErrorMessage: string | null
  visibleOptions: readonly RoleLookupOption[]
  hasSearchQuery: boolean
  onRetry: () => void
}

function RoleLookupPopupBody({
  isForbidden,
  isLoadingOptions,
  hasNonForbiddenError,
  safeErrorMessage,
  visibleOptions,
  hasSearchQuery,
  onRetry,
}: Readonly<RoleLookupPopupBodyProps>) {
  const { t } = useTranslation()

  if (isForbidden) {
    return (
      <div
        role="alert"
        data-slot="role-lookup-popup-forbidden"
        className="text-error-foreground flex items-center gap-2 px-3 py-3 text-xs"
      >
        <ShieldAlertIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>{t('users.form.roleLookup.forbidden')}</span>
      </div>
    )
  }

  if (isLoadingOptions) {
    return (
      <output
        data-slot="role-lookup-loading"
        className="text-muted-foreground flex items-center justify-center gap-2 px-3 py-4 text-sm"
      >
        <Spinner className="size-4" />
        <span>{t('users.form.roleLookup.loading')}</span>
      </output>
    )
  }

  if (hasNonForbiddenError) {
    return (
      <div
        role="alert"
        data-slot="role-lookup-error"
        className="flex flex-col items-center gap-2 px-3 py-4 text-center"
      >
        <div className="text-destructive-text flex items-center gap-1.5 text-xs">
          <AlertCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{safeErrorMessage}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="mini"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
        >
          {t('users.form.roleLookup.retry')}
        </Button>
      </div>
    )
  }

  if (visibleOptions.length === 0) {
    return (
      <div
        data-slot="role-lookup-empty"
        className="text-muted-foreground px-3 py-4 text-center text-sm"
      >
        {hasSearchQuery
          ? t('users.form.roleLookup.emptySearch')
          : t('users.form.roleLookup.empty')}
      </div>
    )
  }

  return (
    <ComboboxList>
      {visibleOptions.map((option) => (
        <ComboboxItem key={option.id} value={option.id} showIndicator>
          {option.name}
        </ComboboxItem>
      ))}
    </ComboboxList>
  )
}

export function RoleCombobox({
  id,
  value,
  initialRoleName,
  onChange,
  onBlur,
  disabled = false,
  invalid = false,
  ariaDescribedBy,
  placeholder,
  className,
  onTriggerRef,
  onForbiddenChange,
  searchDebounceMs = 150,
}: Readonly<RoleComboboxProps>) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [knownLabels, setKnownLabels] = useState<Record<string, string>>({})

  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === debouncedSearch) {
      return
    }
    const delayMs =
      trimmed === '' || searchDebounceMs <= 0 ? 0 : searchDebounceMs
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed)
      setPage(1)
    }, delayMs)
    return () => clearTimeout(timer)
  }, [debouncedSearch, searchDebounceMs, searchInput])

  const lookupQuery = useRoleLookupQuery(
    {
      page,
      pageSize: ROLE_LOOKUP_PAGE_SIZE,
      q: debouncedSearch || undefined,
    },
    { enabled: !disabled },
  )

  const errorStatus = getApiErrorStatus(lookupQuery.error)
  const isForbidden = errorStatus === 403 && !lookupQuery.isLoading
  const isSearchPending = searchInput.trim() !== debouncedSearch
  const isStalePlaceholder = lookupQuery.isPlaceholderData
  const isLoadingOptions =
    lookupQuery.isLoading || isStalePlaceholder || isSearchPending
  const hasNonForbiddenError =
    Boolean(lookupQuery.error) && !isForbidden && !isLoadingOptions

  useEffect(() => {
    onForbiddenChange?.(isForbidden)
  }, [isForbidden, onForbiddenChange])

  const visibleOptions = useMemo(() => {
    if (isLoadingOptions || hasNonForbiddenError || isForbidden) {
      return [] as readonly RoleLookupOption[]
    }
    return lookupQuery.data?.items ?? []
  }, [hasNonForbiddenError, isForbidden, isLoadingOptions, lookupQuery.data])

  const pageMeta = lookupQuery.data?.pageMeta
  const totalPages = pageMeta?.totalPages ?? 0

  const labelById = useMemo(() => {
    const map = new Map<string, string>(Object.entries(knownLabels))
    if (value && initialRoleName && !map.has(value)) {
      map.set(value, initialRoleName)
    }
    for (const option of visibleOptions) {
      map.set(option.id, option.name)
    }
    return map
  }, [initialRoleName, knownLabels, value, visibleOptions])

  const resolvedPlaceholder =
    placeholder ?? t('users.form.fields.rolePlaceholder')
  const isTriggerDisabled = disabled || isForbidden

  const handleAssignTriggerRef = (element: HTMLButtonElement | null) => {
    onTriggerRef?.(element)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && isTriggerDisabled) {
      return
    }
    setOpen(nextOpen)
    if (!nextOpen) {
      setSearchInput('')
      setDebouncedSearch('')
      setPage(1)
    }
  }

  const safeErrorMessage = useMemo(() => {
    if (!lookupQuery.error) return null
    return getUserApiErrorMessage(
      lookupQuery.error,
      t('users.form.roleLookup.error'),
    )
  }, [lookupQuery.error, t])

  return (
    <div className="flex w-full flex-col gap-1.5">
      <Combobox<string, false>
        filter={null}
        open={open && !isTriggerDisabled}
        onOpenChange={handleOpenChange}
        value={value || null}
        inputValue={searchInput}
        itemToStringLabel={(itemValue) => labelById.get(itemValue) ?? itemValue}
        onInputValueChange={(nextInput, eventDetails) => {
          if (eventDetails.reason === 'item-press') return
          setSearchInput(nextInput)
          setPage(1)
        }}
        onValueChange={(nextValue) => {
          if (isLoadingOptions || isStalePlaceholder || isForbidden) {
            return
          }
          if (!nextValue) {
            return
          }
          const matchedOption = visibleOptions.find(
            (option) => option.id === nextValue,
          )
          if (!matchedOption) {
            return
          }
          setKnownLabels((prev) => ({
            ...prev,
            [matchedOption.id]: matchedOption.name,
          }))
          onChange(matchedOption.id, matchedOption)
        }}
      >
        <ComboboxTrigger
          ref={handleAssignTriggerRef}
          id={id}
          type="button"
          size="default"
          showClear={false}
          disabled={isTriggerDisabled}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={ariaDescribedBy}
          className={cn('w-full scroll-mb-24', className)}
        >
          <ComboboxValue placeholder={resolvedPlaceholder}>
            {(selectedValue: string | null) =>
              selectedValue ? (
                (labelById.get(selectedValue) ?? selectedValue)
              ) : (
                <span className="text-muted-foreground">
                  {resolvedPlaceholder}
                </span>
              )
            }
          </ComboboxValue>
        </ComboboxTrigger>

        <ComboboxContent>
          <ComboboxSearch
            aria-label={t('users.form.roleLookup.searchLabel')}
            placeholder={t('users.form.roleLookup.searchPlaceholder')}
            showClear={false}
            disabled={isTriggerDisabled}
          />

          <RoleLookupPopupBody
            isForbidden={isForbidden}
            isLoadingOptions={isLoadingOptions}
            hasNonForbiddenError={hasNonForbiddenError}
            safeErrorMessage={safeErrorMessage}
            visibleOptions={visibleOptions}
            hasSearchQuery={Boolean(debouncedSearch)}
            onRetry={() => {
              void lookupQuery.refetch()
            }}
          />

          {!isForbidden && !hasNonForbiddenError && totalPages > 1 && (
            <>
              <ComboboxSeparator className="my-0" />
              <div
                data-slot="role-lookup-pagination"
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <span className="text-muted-foreground">
                  {t('users.form.roleLookup.paginationSummary', {
                    page,
                    totalPages,
                  })}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="mini"
                    disabled={page <= 1 || isLoadingOptions}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setPage((prev) => Math.max(1, prev - 1))
                    }}
                  >
                    {t('users.form.roleLookup.previousPage')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="mini"
                    disabled={page >= totalPages || isLoadingOptions}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setPage((prev) => Math.min(totalPages, prev + 1))
                    }}
                  >
                    {t('users.form.roleLookup.nextPage')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </ComboboxContent>
      </Combobox>

      {isForbidden && (
        <div
          role="alert"
          data-slot="role-lookup-forbidden"
          className="border-error-border bg-error text-error-foreground flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"
        >
          <ShieldAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{t('users.form.roleLookup.forbidden')}</span>
        </div>
      )}
    </div>
  )
}

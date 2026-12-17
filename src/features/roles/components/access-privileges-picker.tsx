import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react'
import { type ReactNode, type Ref, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { getRoleApiErrorMessage } from '../lib/role-error'
import type { RoleFeatureCategory } from '../types/domain.type'

export interface AccessPrivilegesPickerProps {
  categories: readonly RoleFeatureCategory[]
  selectedIds: readonly number[]
  onChange: (nextIds: number[]) => void
  disabled?: boolean
  isLoading?: boolean
  error?: Error | null
  onRetry?: () => void
  hasError?: boolean
  errorMessageId?: string
  selectAllRef?: Ref<HTMLSpanElement>
}

function toggleIdsInSelection(
  currentSelected: readonly number[],
  targetIds: readonly number[],
  shouldSelect: boolean,
): number[] {
  const nextSet = new Set(currentSelected)
  for (const id of targetIds) {
    if (shouldSelect) {
      nextSet.add(id)
    } else {
      nextSet.delete(id)
    }
  }
  return Array.from(nextSet)
}

function CatalogLoadingState() {
  return (
    <div
      data-slot="access-privileges-loading"
      className="divide-border divide-y p-4"
    >
      <div className="space-y-3 pb-4">
        <Skeleton className="h-5 w-36" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
        </div>
      </div>
      <div className="space-y-3 pt-4">
        <Skeleton className="h-5 w-40" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
        </div>
      </div>
    </div>
  )
}

function CatalogErrorState({
  error,
  onRetry,
}: Readonly<{
  error: Error
  onRetry?: () => void
}>) {
  const { t } = useTranslation()

  return (
    <div className="p-4">
      <div
        role="alert"
        className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
      >
        <div className="flex items-start gap-2">
          <AlertCircleIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {t('roles.form.states.loadErrorTitle')}
            </p>
            <p className="text-xs opacity-90">
              {getRoleApiErrorMessage(
                error,
                t('roles.form.states.loadErrorTitle'),
              )}
            </p>
          </div>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="small"
            onClick={onRetry}
            startIcon={
              <RefreshCwIcon aria-hidden="true" className="size-3.5" />
            }
          >
            {t('roles.common.retry')}
          </Button>
        )}
      </div>
    </div>
  )
}

function CategoryPermissionSection({
  category,
  selectedSet,
  disabled,
  hasError,
  onToggleCategory,
  onToggleFeature,
}: Readonly<{
  category: RoleFeatureCategory
  selectedSet: ReadonlySet<number>
  disabled: boolean
  hasError: boolean
  onToggleCategory: (
    featureIds: readonly number[],
    nextChecked: boolean,
  ) => void
  onToggleFeature: (featureId: number, nextChecked: boolean) => void
}>) {
  const { t } = useTranslation()
  const baseId = useId()
  const categoryIds = category.features.map((feature) => feature.id)
  const selectedInCategory = categoryIds.filter((id) =>
    selectedSet.has(id),
  ).length
  const totalInCategory = category.features.length
  const isAllChecked =
    totalInCategory > 0 && selectedInCategory === totalInCategory
  const isIndeterminate =
    selectedInCategory > 0 && selectedInCategory < totalInCategory
  const selectAllCheckboxId = `${baseId}-category-all`

  return (
    <section
      data-slot="access-category-group"
      className="border-border border-b last:border-b-0"
    >
      <div className="bg-background border-border flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-foreground text-base font-medium">
            {category.name}
          </h3>
          <Badge variant="outline" className="tracking-[0.0042em]">
            {t('roles.form.selectedCount', {
              selected: selectedInCategory,
              total: totalInCategory,
            })}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <Checkbox
            id={selectAllCheckboxId}
            aria-label={t('roles.form.selectAllCategory', {
              category: category.name,
            })}
            checked={isAllChecked}
            indeterminate={isIndeterminate}
            disabled={disabled || totalInCategory === 0}
            aria-invalid={hasError || undefined}
            onCheckedChange={(checked) =>
              onToggleCategory(categoryIds, checked === true)
            }
          />
          <Label
            htmlFor={selectAllCheckboxId}
            className="text-foreground cursor-pointer text-sm font-medium"
          >
            <span>{t('roles.form.selectAll')}</span>{' '}
            <span className="sr-only">{category.name}</span>
          </Label>
        </div>
      </div>

      <div className="bg-muted grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {category.features.map((feature) => {
          const checkboxId = `${baseId}-feature-${feature.id}`
          const isChecked = selectedSet.has(feature.id)
          return (
            <div key={feature.id} className="flex items-start gap-3">
              <Checkbox
                id={checkboxId}
                checked={isChecked}
                disabled={disabled}
                aria-invalid={hasError || undefined}
                onCheckedChange={(checked) =>
                  onToggleFeature(feature.id, checked === true)
                }
                className="mt-0.5"
              />
              <Label
                htmlFor={checkboxId}
                className="text-foreground cursor-pointer text-sm leading-5 font-medium"
              >
                {feature.name}
              </Label>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function AccessPrivilegesPicker({
  categories,
  selectedIds,
  onChange,
  disabled = false,
  isLoading = false,
  error = null,
  onRetry,
  hasError = false,
  errorMessageId,
  selectAllRef,
}: Readonly<AccessPrivilegesPickerProps>) {
  const { t } = useTranslation()
  const selectAllId = useId()

  const allFeatureIds = categories.flatMap((category) =>
    category.features.map((feature) => feature.id),
  )
  const uniqueFeatureIds = Array.from(new Set(allFeatureIds))
  const selectedSet = new Set(selectedIds)
  const selectedInCatalog = uniqueFeatureIds.filter((id) =>
    selectedSet.has(id),
  ).length
  const totalCatalogCount = uniqueFeatureIds.length
  const isGlobalChecked =
    totalCatalogCount > 0 && selectedInCatalog === totalCatalogCount
  const isGlobalIndeterminate =
    selectedInCatalog > 0 && selectedInCatalog < totalCatalogCount

  const handleToggleAll = (checked: boolean) => {
    onChange(toggleIdsInSelection(selectedIds, uniqueFeatureIds, checked))
  }

  const handleToggleCategory = (
    categoryFeatureIds: readonly number[],
    checked: boolean,
  ) => {
    onChange(toggleIdsInSelection(selectedIds, categoryFeatureIds, checked))
  }

  const handleToggleFeature = (featureId: number, checked: boolean) => {
    onChange(toggleIdsInSelection(selectedIds, [featureId], checked))
  }

  let bodyContent: ReactNode
  if (isLoading) {
    bodyContent = <CatalogLoadingState />
  } else if (error) {
    bodyContent = <CatalogErrorState error={error} onRetry={onRetry} />
  } else if (categories.length === 0) {
    bodyContent = (
      <div className="p-6">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t('roles.form.states.emptyCatalogTitle')}</EmptyTitle>
            <EmptyDescription>
              {t('roles.form.states.emptyCatalogDescription')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  } else {
    bodyContent = categories.map((category) => (
      <CategoryPermissionSection
        key={category.id}
        category={category}
        selectedSet={selectedSet}
        disabled={disabled}
        hasError={hasError}
        onToggleCategory={handleToggleCategory}
        onToggleFeature={handleToggleFeature}
      />
    ))
  }

  return (
    <div
      data-slot="access-privileges-picker"
      aria-describedby={hasError ? errorMessageId : undefined}
      className={
        hasError
          ? 'border-destructive-border bg-card overflow-hidden rounded-lg border'
          : 'border-border bg-card overflow-hidden rounded-lg border'
      }
    >
      <div className="bg-card border-border flex items-center justify-between gap-3 border-b p-4">
        <span className="text-foreground text-base font-medium">
          {t('roles.form.accessList')}
        </span>

        <div className="flex items-center gap-3">
          <Checkbox
            ref={selectAllRef}
            id={selectAllId}
            aria-label={t('roles.form.selectAll')}
            checked={isGlobalChecked}
            indeterminate={isGlobalIndeterminate}
            disabled={
              disabled || isLoading || Boolean(error) || totalCatalogCount === 0
            }
            aria-invalid={hasError || undefined}
            onCheckedChange={(checked) => handleToggleAll(checked === true)}
          />
          <Label
            htmlFor={selectAllId}
            className="text-foreground cursor-pointer text-sm font-medium"
          >
            {t('roles.form.selectAll')}
          </Label>
        </div>
      </div>

      {bodyContent}
    </div>
  )
}

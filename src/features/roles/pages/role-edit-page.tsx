import { AlertCircleIcon, RefreshCwIcon, ShieldAlertIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorStatus } from '@/lib/api-error'
import { resolveRoleIsActiveFlag } from '../api/roles.adapter'
import {
  useRoleDetailQuery,
  useRoleEditFeaturesQuery,
  useUpdateRoleMutation,
} from '../api/roles.queries'
import { RoleForm } from '../components/role-form'
import { getRoleApiErrorMessage } from '../lib/role-error'
import type { RoleFormValues } from '../types/domain.type'

export interface RoleEditPageProps {
  roleId: string
  onBackToList: () => void
}

function RoleEditLoadingState({
  onCancel,
}: Readonly<{
  onCancel: () => void
}>) {
  const { t } = useTranslation()

  return (
    <section
      data-slot="role-edit-loading"
      className="flex w-full flex-col gap-6"
    >
      <header>
        <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
          {t('roles.form.editTitle')}
        </h1>
      </header>
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
      <footer className="border-border flex items-center justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('roles.form.buttons.cancel')}
        </Button>
        <Button type="button" variant="primary" disabled>
          {t('roles.form.buttons.save')}
        </Button>
      </footer>
    </section>
  )
}

function RoleEditNotFoundState({
  onBackToList,
}: Readonly<{
  onBackToList: () => void
}>) {
  const { t } = useTranslation()

  return (
    <section className="flex w-full flex-col gap-6">
      <header>
        <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
          {t('roles.form.editTitle')}
        </h1>
      </header>
      <div
        role="alert"
        data-slot="role-edit-not-found"
        className="border-border bg-card flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center"
      >
        <AlertCircleIcon
          aria-hidden="true"
          className="text-muted-foreground size-8"
        />
        <p className="text-foreground text-base font-semibold">
          {t('roles.form.states.notFoundTitle')}
        </p>
        <p className="text-muted-foreground max-w-md text-sm">
          {t('roles.form.states.notFoundDescription')}
        </p>
        <Button type="button" variant="outline" onClick={onBackToList}>
          {t('roles.form.states.backToRoles')}
        </Button>
      </div>
    </section>
  )
}

export function RoleEditPage({
  roleId,
  onBackToList,
}: Readonly<RoleEditPageProps>) {
  const { t } = useTranslation()
  const isDecimalRoleId = /^\d+$/.test(roleId.trim())
  const queryRoleId = isDecimalRoleId ? roleId.trim() : null
  const detailQuery = useRoleDetailQuery(queryRoleId)
  const featuresQuery = useRoleEditFeaturesQuery(queryRoleId)
  const updateRoleMutation = useUpdateRoleMutation()

  if (!isDecimalRoleId) {
    return <RoleEditNotFoundState onBackToList={onBackToList} />
  }

  const detailStatus = getApiErrorStatus(detailQuery.error)
  const featuresStatus = getApiErrorStatus(featuresQuery.error)

  if (detailStatus === 403 || featuresStatus === 403) {
    return (
      <section className="flex w-full flex-col gap-6">
        <header>
          <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
            {t('roles.form.editTitle')}
          </h1>
        </header>
        <div
          role="alert"
          data-slot="role-edit-forbidden"
          className="border-error-border bg-error text-error-foreground flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center"
        >
          <ShieldAlertIcon aria-hidden="true" className="size-8" />
          <p className="text-sm leading-5 font-semibold">
            {t('roles.errors.forbiddenTitle')}
          </p>
          <p className="text-xs leading-4 opacity-90">
            {t('roles.errors.forbiddenDescription')}
          </p>
          <Button type="button" variant="outline" onClick={onBackToList}>
            {t('roles.form.states.backToRoles')}
          </Button>
        </div>
      </section>
    )
  }

  if (detailStatus === 404 || featuresStatus === 404) {
    return <RoleEditNotFoundState onBackToList={onBackToList} />
  }

  if (detailQuery.isLoading || featuresQuery.isLoading) {
    return <RoleEditLoadingState onCancel={onBackToList} />
  }

  const activeError = detailQuery.error ?? featuresQuery.error
  if (activeError || !detailQuery.data || !featuresQuery.data) {
    return (
      <section className="flex w-full flex-col gap-6">
        <header>
          <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
            {t('roles.form.editTitle')}
          </h1>
        </header>
        <div
          role="alert"
          data-slot="role-edit-error"
          className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm"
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
                  activeError,
                  t('roles.form.states.loadErrorTitle'),
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onBackToList}>
              {t('roles.form.states.backToRoles')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (detailQuery.error || !detailQuery.data) {
                  void detailQuery.refetch()
                }
                if (featuresQuery.error || !featuresQuery.data) {
                  void featuresQuery.refetch()
                }
              }}
              startIcon={
                <RefreshCwIcon aria-hidden="true" className="size-3.5" />
              }
            >
              {t('roles.common.retry')}
            </Button>
          </div>
        </div>
      </section>
    )
  }

  const preservedIsActive = resolveRoleIsActiveFlag(detailQuery.data)
  const initialName = detailQuery.data.name === '—' ? '' : detailQuery.data.name

  const handleSubmit = async (values: RoleFormValues) => {
    await updateRoleMutation.mutateAsync({
      roleId: queryRoleId!,
      ...values,
      isActive: preservedIsActive,
    })
    toast.success(t('roles.form.toasts.updated'))
    onBackToList()
  }

  return (
    <RoleForm
      key={queryRoleId}
      mode="edit"
      defaultValues={{
        name: initialName,
        description: detailQuery.data.description ?? '',
        featuresId: featuresQuery.data.grantedIds,
      }}
      categories={featuresQuery.data.categories}
      isSubmitting={updateRoleMutation.isPending}
      onSubmit={handleSubmit}
      onCancel={onBackToList}
    />
  )
}

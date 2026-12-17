import { ShieldAlertIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  useCreateRoleMutation,
  useGroupedFeaturesQuery,
} from '../api/roles.queries'
import { getApiErrorStatus } from '@/lib/api-error'
import { RoleForm } from '../components/role-form'
import type { RoleFormValues } from '../types/domain.type'

export interface RoleCreatePageProps {
  onBackToList: () => void
}

export function RoleCreatePage({
  onBackToList,
}: Readonly<RoleCreatePageProps>) {
  const { t } = useTranslation()
  const groupedFeaturesQuery = useGroupedFeaturesQuery()
  const createRoleMutation = useCreateRoleMutation()

  if (getApiErrorStatus(groupedFeaturesQuery.error) === 403) {
    return (
      <section className="flex w-full flex-col gap-6">
        <header>
          <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
            {t('roles.form.addTitle')}
          </h1>
        </header>
        <div
          role="alert"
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

  const handleSubmit = async (values: RoleFormValues) => {
    await createRoleMutation.mutateAsync(values)
    toast.success(t('roles.form.toasts.added'))
    onBackToList()
  }

  return (
    <RoleForm
      mode="add"
      defaultValues={{
        name: '',
        description: '',
        featuresId: [],
      }}
      categories={groupedFeaturesQuery.data ?? []}
      isCatalogLoading={groupedFeaturesQuery.isLoading}
      catalogError={groupedFeaturesQuery.error}
      onRetryCatalog={() => {
        void groupedFeaturesQuery.refetch()
      }}
      isSubmitting={createRoleMutation.isPending}
      onSubmit={handleSubmit}
      onCancel={onBackToList}
    />
  )
}

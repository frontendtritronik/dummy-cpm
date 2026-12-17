import { AlertCircleIcon, FileTextIcon, RefreshCwIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatTimestamp } from '@/lib/format-timestamp'
import { getApiErrorStatus } from '@/lib/api-error'
import { nonEmptyString } from '@/lib/utils'
import type { RoleDetail } from '../types/domain.type'
import { RoleStatusBadge } from './role-status-badge'

export interface RoleInformationSectionProps {
  role: RoleDetail | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  onCloseDrawer?: () => void
  onReloadList?: () => void
}

function getErrorMessage(error: Error | null, fallback: string): string {
  return nonEmptyString(error?.message) ?? fallback
}

function RoleInformationErrorAlert({
  error,
  isNotFound,
  isForbidden,
  onRetry,
  onCloseDrawer,
  onReloadList,
}: Readonly<{
  error: Error | null
  isNotFound: boolean
  isForbidden: boolean
  onRetry: () => void
  onCloseDrawer?: () => void
  onReloadList?: () => void
}>) {
  const { t } = useTranslation()

  let title: string = t('roles.drawer.info.errorTitle')
  let description = getErrorMessage(error, t('roles.drawer.info.errorTitle'))
  if (isNotFound) {
    title = t('roles.drawer.info.notFoundTitle')
    description = t('roles.drawer.info.notFoundDescription')
  } else if (isForbidden) {
    title = t('roles.errors.forbiddenTitle')
    description = t('roles.errors.forbiddenDescription')
  }

  let actions: ReactNode = null
  if (isNotFound) {
    actions = (
      <div className="flex flex-wrap items-center gap-2">
        {onCloseDrawer && (
          <Button
            type="button"
            variant="outline"
            size="small"
            onClick={onCloseDrawer}
          >
            {t('roles.drawer.info.closeAction')}
          </Button>
        )}
        {onReloadList && (
          <Button
            type="button"
            variant="outline"
            size="small"
            onClick={onReloadList}
            startIcon={
              <RefreshCwIcon aria-hidden="true" className="size-3.5" />
            }
          >
            {t('roles.drawer.info.reloadListAction')}
          </Button>
        )}
      </div>
    )
  } else if (!isForbidden) {
    actions = (
      <Button
        type="button"
        variant="outline"
        size="small"
        onClick={onRetry}
        startIcon={<RefreshCwIcon aria-hidden="true" className="size-3.5" />}
      >
        {t('roles.common.retry')}
      </Button>
    )
  }

  return (
    <div className="p-5">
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
            <p className="font-semibold">{title}</p>
            <p className="text-xs opacity-90">{description}</p>
          </div>
        </div>
        {actions}
      </div>
    </div>
  )
}

function RoleInformationRefreshBanner({
  error,
  onRetry,
}: Readonly<{
  error: Error | null
  onRetry: () => void
}>) {
  const { t } = useTranslation()

  return (
    <div className="border-border border-b p-4">
      <div
        role="alert"
        className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs"
      >
        <div className="flex items-start gap-2">
          <AlertCircleIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {t('roles.drawer.info.refreshErrorTitle')}
            </p>
            <p className="opacity-90">
              {getErrorMessage(error, t('roles.drawer.info.errorTitle'))}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="mini"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
        >
          {t('roles.common.retry')}
        </Button>
      </div>
    </div>
  )
}

function RoleInformationFields({ role }: Readonly<{ role: RoleDetail }>) {
  const { t, i18n } = useTranslation()
  const notAvailable = t('roles.common.notAvailable')

  return (
    <dl className="divide-border divide-y text-sm">
      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-center sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.roleName')}
        </dt>
        <dd className="text-foreground font-normal wrap-break-word">
          {role.name}
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-start sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.description')}
        </dt>
        <dd className="text-foreground wrap-break-word">
          {role.description ?? notAvailable}
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-center sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.assignedUsers')}
        </dt>
        <dd className="text-foreground">
          {t('roles.drawer.info.assignedUsersCount', {
            count: role.userCount,
          })}
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-center sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.rolePrivileges')}
        </dt>
        <dd className="text-foreground">
          {role.featureCount !== null
            ? t('roles.drawer.info.permissionsCount', {
                count: role.featureCount,
              })
            : notAvailable}
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-center sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.status')}
        </dt>
        <dd>
          <RoleStatusBadge
            status={role.status}
            labelFormat="titlecase"
            activeLabel={t('roles.drawer.info.activeLabel')}
            inactiveLabel={t('roles.drawer.info.inactiveLabel')}
          />
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-start sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.createdDate')}
        </dt>
        <dd className="space-y-0.5">
          <p className="text-foreground">
            {formatTimestamp(role.createdAt, 'detail', i18n.language)}
          </p>
          <p className="text-muted-foreground text-xs">
            {role.createdBy ?? notAvailable}
          </p>
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[150px_1fr] sm:items-start sm:gap-4">
        <dt className="text-muted-foreground font-normal">
          {t('roles.drawer.info.lastUpdated')}
        </dt>
        <dd className="space-y-0.5">
          <p className="text-foreground">
            {formatTimestamp(role.updatedAt, 'detail', i18n.language)}
          </p>
          <p className="text-muted-foreground text-xs">
            {role.updatedBy ?? notAvailable}
          </p>
        </dd>
      </div>
    </dl>
  )
}

export function RoleInformationSection({
  role,
  isLoading,
  error,
  onRetry,
  onCloseDrawer,
  onReloadList,
}: Readonly<RoleInformationSectionProps>) {
  const { t } = useTranslation()
  const errorStatus = getApiErrorStatus(error)
  const isForbidden = errorStatus === 403
  const isNotFound = errorStatus === 404
  const hasBlockingError =
    Boolean(error) && (isNotFound || isForbidden || !role)
  const hasTransientRefreshError =
    Boolean(error) && Boolean(role) && !isNotFound && !isForbidden

  let sectionContent: ReactNode = null
  if (isLoading && !role) {
    sectionContent = (
      <div className="space-y-3 p-5" aria-busy="true">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    )
  } else if (hasBlockingError) {
    sectionContent = (
      <RoleInformationErrorAlert
        error={error}
        isNotFound={isNotFound}
        isForbidden={isForbidden}
        onRetry={onRetry}
        onCloseDrawer={onCloseDrawer}
        onReloadList={onReloadList}
      />
    )
  } else if (role) {
    sectionContent = (
      <div>
        {hasTransientRefreshError && (
          <RoleInformationRefreshBanner error={error} onRetry={onRetry} />
        )}
        <RoleInformationFields role={role} />
      </div>
    )
  }

  return (
    <AccordionItem
      value="information"
      className="border-border bg-card overflow-hidden rounded-xl border"
    >
      <AccordionTrigger
        className="data-panel-open:border-border data-hover:rounded-none rounded-none px-5 py-3.5 text-sm font-semibold enabled:hover:rounded-none data-panel-open:border-b"
        startIcon={
          <FileTextIcon aria-hidden="true" className="text-primary size-4" />
        }
      >
        {t('roles.drawer.sections.roleInformation')}
      </AccordionTrigger>
      <AccordionContent className="p-0">{sectionContent}</AccordionContent>
    </AccordionItem>
  )
}

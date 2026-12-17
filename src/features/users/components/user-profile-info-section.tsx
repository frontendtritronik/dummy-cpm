import { AlertCircleIcon, RefreshCwIcon, UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { formatTimestamp } from '@/lib/format-timestamp'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import type {
  UserDetail,
  UserRoleAccess,
  UserSummary,
} from '../types/domain.type'
import { UserStatusBadge } from './user-status-badge'

export interface UserProfileInfoSectionProps {
  rowUser: UserSummary
  detail: UserDetail | undefined
  roleAccess: UserRoleAccess | undefined
  roleAccessError?: Error | null
  isFetchingDetail: boolean
  detailError: Error | null
  onRetryDetail: () => void
}

interface ProfilePairRow {
  leftLabel: string
  leftValue: React.ReactNode
  rightLabel: string
  rightValue: React.ReactNode
}

export function UserProfileInfoSection({
  rowUser,
  detail,
  roleAccess,
  roleAccessError,
  isFetchingDetail,
  detailError,
  onRetryDetail,
}: Readonly<UserProfileInfoSectionProps>) {
  const { t, i18n } = useTranslation()
  const notAvailable = t('users.common.notAvailable')

  const fullName = detail
    ? (detail.fullName ?? notAvailable)
    : (rowUser.fullName ?? notAvailable)
  const username = (detail ? detail.username : rowUser.username) ?? notAvailable
  const phone = detail
    ? (detail.phone ?? notAvailable)
    : (rowUser.phone ?? notAvailable)
  const email = (detail ? detail.email : rowUser.email) ?? notAvailable
  const status = detail ? detail.status : rowUser.status
  const resolvedRoleAccess = roleAccessError ? undefined : roleAccess
  const roleLabel = resolvedRoleAccess?.roleName ?? rowUser.role ?? notAvailable
  const roleAccessSummary = resolvedRoleAccess
    ? t('users.drawer.profile.permissionsSummary', {
        count: resolvedRoleAccess.totalCount,
        granted: resolvedRoleAccess.grantedCount,
        total: resolvedRoleAccess.totalCount,
      })
    : notAvailable

  const rows: readonly ProfilePairRow[] = [
    {
      leftLabel: t('users.drawer.profile.fullName'),
      leftValue: fullName,
      rightLabel: t('users.drawer.profile.status'),
      rightValue: <UserStatusBadge status={status} roundness="round" />,
    },
    {
      leftLabel: t('users.drawer.profile.username'),
      leftValue: username,
      rightLabel: t('users.drawer.profile.createdDate'),
      rightValue: formatTimestamp(
        rowUser.createdAt,
        'detail',
        i18n.language,
        notAvailable,
      ),
    },
    {
      leftLabel: t('users.drawer.profile.phoneNumber'),
      leftValue: phone,
      rightLabel: t('users.drawer.profile.createdBy'),
      rightValue: rowUser.createdBy ?? notAvailable,
    },
    {
      leftLabel: t('users.drawer.profile.emailAddress'),
      leftValue: email,
      rightLabel: t('users.drawer.profile.lastUpdated'),
      rightValue: formatTimestamp(
        rowUser.updatedAt,
        'detail',
        i18n.language,
        notAvailable,
      ),
    },
    {
      leftLabel: t('users.drawer.profile.role'),
      leftValue: roleLabel,
      rightLabel: t('users.drawer.profile.lastUpdatedBy'),
      rightValue: rowUser.updatedBy ?? notAvailable,
    },
    {
      leftLabel: t('users.drawer.profile.roleAccess'),
      leftValue: roleAccessSummary,
      rightLabel: t('users.drawer.profile.passwordExpired'),
      rightValue: notAvailable,
    },
  ]

  const isForbidden = getApiErrorStatus(detailError) === 403

  return (
    <section
      aria-label={t('users.drawer.sections.profileInfo')}
      className="border-border bg-card overflow-hidden rounded-lg border"
    >
      <div className="bg-card flex items-center justify-between gap-2 p-4">
        <div className="flex items-center gap-2">
          <UserIcon aria-hidden="true" className="text-primary size-5" />
          <h2 className="text-foreground text-sm leading-5 font-semibold">
            {t('users.drawer.sections.profileInfo')}
          </h2>
        </div>

        {isFetchingDetail && (
          <output
            aria-live="polite"
            className="text-muted-foreground flex items-center gap-1.5 text-xs"
          >
            <Spinner className="size-3.5" />
            <span>{t('users.drawer.profile.refreshing')}</span>
          </output>
        )}
      </div>

      {detailError && (
        <div className="border-border border-t px-4 py-3">
          <div
            role="alert"
            data-slot="user-profile-error"
            className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
          >
            <div className="flex items-start gap-2">
              <AlertCircleIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {isForbidden
                    ? t('users.errors.forbiddenTitle')
                    : t('users.drawer.profile.errorTitle')}
                </p>
                <p className="opacity-90">
                  {isForbidden
                    ? t('users.errors.forbiddenDescription')
                    : getSafeApiErrorMessage(
                        detailError,
                        t('users.drawer.profile.errorTitle'),
                      )}
                </p>
              </div>
            </div>
            {!isForbidden && (
              <Button
                type="button"
                variant="outline"
                size="mini"
                onClick={onRetryDetail}
                startIcon={
                  <RefreshCwIcon aria-hidden="true" className="size-3" />
                }
              >
                {t('users.common.retry')}
              </Button>
            )}
          </div>
        </div>
      )}

      <dl className="border-border divide-border divide-y border-t text-sm">
        {rows.map((row) => (
          <div
            key={row.leftLabel}
            className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-y-0"
          >
            <div className="grid grid-cols-[136px_1fr] items-center gap-2 p-4 sm:p-5">
              <dt className="text-muted-foreground text-sm leading-5">
                {row.leftLabel}
              </dt>
              <dd className="text-foreground text-sm leading-5 wrap-break-word">
                {row.leftValue}
              </dd>
            </div>
            <div className="grid grid-cols-[155px_1fr] items-center gap-2 p-4 sm:p-5">
              <dt className="text-muted-foreground text-sm leading-5">
                {row.rightLabel}
              </dt>
              <dd className="text-foreground text-sm leading-5 wrap-break-word">
                {row.rightValue}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  )
}

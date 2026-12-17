import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  useUserDetailQuery,
  useUserRoleAccessQuery,
} from '../api/users.queries'
import type { UserSummary } from '../types/domain.type'
import { UserProfileInfoSection } from './user-profile-info-section'
import { UserRoleAccessSection } from './user-role-access-section'

export interface UserDetailDrawerProps {
  user: UserSummary | null
  open: boolean
  canEdit?: boolean
  canDelete?: boolean
  suspendQueries?: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: (user: UserSummary) => void
  onDelete?: (user: UserSummary, roleId: string | null) => void
}

function UserDetailDrawerBody({
  user,
  canEdit = false,
  canDelete = false,
  suspendQueries = false,
  onEdit,
  onDelete,
}: Readonly<{
  user: UserSummary
  canEdit?: boolean
  canDelete?: boolean
  suspendQueries?: boolean
  onEdit?: (user: UserSummary) => void
  onDelete?: (user: UserSummary, roleId: string | null) => void
}>) {
  const { t } = useTranslation()
  const detailQuery = useUserDetailQuery(user.id, { enabled: !suspendQueries })
  const roleAccessQuery = useUserRoleAccessQuery(user.id, {
    enabled: !suspendQueries,
  })
  const activeRoleAccess = roleAccessQuery.error
    ? undefined
    : roleAccessQuery.data

  const canTriggerDelete = canDelete && Boolean(onDelete)
  const canTriggerEdit = canEdit && Boolean(onEdit)

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <UserProfileInfoSection
          rowUser={user}
          detail={detailQuery.data}
          roleAccess={activeRoleAccess}
          roleAccessError={roleAccessQuery.error}
          isFetchingDetail={detailQuery.isFetching}
          detailError={detailQuery.error}
          onRetryDetail={() => {
            void detailQuery.refetch()
          }}
        />
        <UserRoleAccessSection
          roleAccess={roleAccessQuery.data}
          isLoading={roleAccessQuery.isLoading}
          error={roleAccessQuery.error}
          onRetry={() => {
            void roleAccessQuery.refetch()
          }}
        />
      </div>

      <SheetFooter>
        <Button
          type="button"
          variant="outline"
          size="large"
          disabled={!canTriggerDelete}
          onClick={() => {
            onDelete?.(user, activeRoleAccess?.roleId ?? null)
          }}
          className="border-destructive text-destructive"
        >
          {t('users.drawer.footer.delete')}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="large"
          disabled={!canTriggerEdit}
          onClick={() => {
            onEdit?.(user)
          }}
        >
          {t('users.drawer.footer.editUser')}
        </Button>
      </SheetFooter>
    </>
  )
}

export function UserDetailDrawer({
  user,
  open,
  canEdit = false,
  canDelete = false,
  suspendQueries = false,
  onOpenChange,
  onEdit,
  onDelete,
}: Readonly<UserDetailDrawerProps>) {
  const { t } = useTranslation()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="border-border flex h-full w-full flex-col gap-0 border-l sm:max-w-232"
      >
        <SheetHeader>
          <SheetTitle>{t('users.drawer.title')}</SheetTitle>
          <SheetDescription>{t('users.drawer.subtitle')}</SheetDescription>
        </SheetHeader>

        {user ? (
          <UserDetailDrawerBody
            key={user.id}
            user={user}
            canEdit={canEdit}
            canDelete={canDelete}
            suspendQueries={suspendQueries}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

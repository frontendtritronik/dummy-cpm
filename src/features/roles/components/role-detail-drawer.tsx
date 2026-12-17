import { useTranslation } from 'react-i18next'
import { Accordion } from '@/components/ui/accordion'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useRoleDetailQuery, useRoleFeaturesQuery } from '../api/roles.queries'
import { RoleAssignedUsersSection } from './role-assigned-users-section'
import { RoleInformationSection } from './role-information-section'
import { RolePrivilegesSection } from './role-privileges-section'

export interface RoleDetailDrawerProps {
  roleId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onReloadList?: () => void
}

function RoleDetailDrawerBody({
  roleId,
  onCloseDrawer,
  onReloadList,
}: Readonly<{
  roleId: string
  onCloseDrawer: () => void
  onReloadList?: () => void
}>) {
  const detailQuery = useRoleDetailQuery(roleId)
  const roleFeaturesQuery = useRoleFeaturesQuery(roleId)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6">
      <Accordion
        multiple
        defaultValue={['information', 'privileges', 'users']}
        className="space-y-4"
      >
        <RoleInformationSection
          role={detailQuery.data}
          isLoading={detailQuery.isLoading}
          error={detailQuery.error}
          onRetry={() => {
            void detailQuery.refetch()
          }}
          onCloseDrawer={onCloseDrawer}
          onReloadList={onReloadList}
        />
        <RolePrivilegesSection
          matrix={roleFeaturesQuery.data}
          isLoading={roleFeaturesQuery.isLoading}
          error={roleFeaturesQuery.error}
          onRetry={() => {
            void roleFeaturesQuery.refetch()
          }}
        />
        <RoleAssignedUsersSection roleId={roleId} />
      </Accordion>
    </div>
  )
}

export function RoleDetailDrawer({
  roleId,
  open,
  onOpenChange,
  onReloadList,
}: Readonly<RoleDetailDrawerProps>) {
  const { t } = useTranslation()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="border-border flex h-full w-full flex-col gap-0 border-l sm:max-w-184 lg:max-w-3xl"
      >
        <SheetHeader>
          <SheetTitle>{t('roles.drawer.title')}</SheetTitle>
          <SheetDescription>{t('roles.drawer.subtitle')}</SheetDescription>
        </SheetHeader>

        {roleId ? (
          <RoleDetailDrawerBody
            key={roleId}
            roleId={roleId}
            onCloseDrawer={() => onOpenChange(false)}
            onReloadList={onReloadList}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

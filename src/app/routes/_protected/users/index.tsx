import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { UsersPage, usersRouteValidateSearch } from '@/features/users'

export const Route = createFileRoute('/_protected/users/')({
  validateSearch: usersRouteValidateSearch,
  component: UsersRoutePage,
})

function UsersRoutePage() {
  const canReadUsers = useCan('users.read')
  const router = useRouter()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [historySyncKey, setHistorySyncKey] = useState(0)

  useEffect(() => {
    return router.history.subscribe(({ action }) => {
      if (
        action.type === 'BACK' ||
        action.type === 'FORWARD' ||
        action.type === 'GO'
      ) {
        setHistorySyncKey((prev) => prev + 1)
      }
    })
  }, [router])

  if (!canReadUsers) {
    return <AccessDeniedState />
  }

  return (
    <UsersPage
      search={search}
      searchSyncKey={historySyncKey}
      onSearchChange={(updater, options) => {
        void navigate({
          search: (prev) => updater(prev),
          replace: options?.replace ?? false,
        })
      }}
      onAddUser={() => {
        void navigate({
          to: '/users/add',
          search,
        })
      }}
      onEditUser={(targetUser) => {
        void navigate({
          to: '/users/$userId/edit',
          params: { userId: targetUser.id },
          search,
        })
      }}
    />
  )
}

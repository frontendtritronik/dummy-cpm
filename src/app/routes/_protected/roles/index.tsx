import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { RolesPage, rolesRouteValidateSearch } from '@/features/roles'

export const Route = createFileRoute('/_protected/roles/')({
  validateSearch: rolesRouteValidateSearch,
  component: RolesRoutePage,
})

function RolesRoutePage() {
  const canReadRoles = useCan('roles.read')
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!canReadRoles) {
    return <AccessDeniedState />
  }

  return (
    <RolesPage
      search={search}
      onSearchChange={(updater, options) => {
        void navigate({
          search: (prev) => updater(prev),
          replace: options?.replace ?? false,
        })
      }}
      onAddRole={() => {
        void navigate({
          to: '/roles/add',
          search,
        })
      }}
      onEditRole={(role) => {
        void navigate({
          to: '/roles/$roleId/edit',
          params: { roleId: role.id },
          search,
        })
      }}
    />
  )
}

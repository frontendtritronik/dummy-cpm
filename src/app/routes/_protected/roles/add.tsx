import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { RoleCreatePage, rolesRouteValidateSearch } from '@/features/roles'

export const Route = createFileRoute('/_protected/roles/add')({
  validateSearch: rolesRouteValidateSearch,
  component: RoleCreateRoutePage,
})

function RoleCreateRoutePage() {
  const canCreateRole = useCan('roles.create')
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!canCreateRole) {
    return <AccessDeniedState />
  }

  return (
    <RoleCreatePage
      onBackToList={() => {
        void navigate({
          to: '/roles',
          search,
        })
      }}
    />
  )
}

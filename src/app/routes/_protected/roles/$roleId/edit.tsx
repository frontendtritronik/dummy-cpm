import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { RoleEditPage, rolesRouteValidateSearch } from '@/features/roles'

export const Route = createFileRoute('/_protected/roles/$roleId/edit')({
  validateSearch: rolesRouteValidateSearch,
  component: RoleEditRoutePage,
})

function RoleEditRoutePage() {
  const canUpdateRole = useCan('roles.update')
  const { roleId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!canUpdateRole) {
    return <AccessDeniedState />
  }

  return (
    <RoleEditPage
      roleId={roleId}
      onBackToList={() => {
        void navigate({
          to: '/roles',
          search,
        })
      }}
    />
  )
}

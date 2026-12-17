import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { UserCreatePage, usersRouteValidateSearch } from '@/features/users'

export const Route = createFileRoute('/_protected/users/add')({
  validateSearch: usersRouteValidateSearch,
  component: UserCreateRoutePage,
})

function UserCreateRoutePage() {
  const canReadUsers = useCan('users.read')
  const canCreateUser = useCan('users.create')
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!canReadUsers || !canCreateUser) {
    return <AccessDeniedState />
  }

  return (
    <UserCreatePage
      onBackToList={() => {
        void navigate({
          to: '/users',
          search,
        })
      }}
    />
  )
}

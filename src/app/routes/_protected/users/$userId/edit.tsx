import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { UserEditPage, usersRouteValidateSearch } from '@/features/users'

export const Route = createFileRoute('/_protected/users/$userId/edit')({
  validateSearch: usersRouteValidateSearch,
  component: UserEditRoutePage,
})

function UserEditRoutePage() {
  const canReadUsers = useCan('users.read')
  const canUpdateUser = useCan('users.update')
  const { userId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!canReadUsers || !canUpdateUser) {
    return <AccessDeniedState />
  }

  return (
    <UserEditPage
      userId={userId}
      onBackToList={() => {
        void navigate({
          to: '/users',
          search,
        })
      }}
    />
  )
}

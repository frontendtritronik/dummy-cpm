import { createFileRoute } from '@tanstack/react-router'
import { AccessDeniedState } from '@/components/app-shell'
import { ProfilePage, useCan } from '@/features/auth'

export const Route = createFileRoute('/_protected/users/profile')({
  component: ProtectedProfileRoute,
})

function ProtectedProfileRoute() {
  const canReadProfile = useCan('profile.read')

  if (!canReadProfile) {
    return <AccessDeniedState />
  }

  return <ProfilePage />
}

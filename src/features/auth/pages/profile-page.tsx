import { ProfileCard } from '../components/profile-card'
import { useAuthProfile } from '../api/auth.queries'

export function ProfilePage() {
  const { data: profile, isLoading, error } = useAuthProfile()

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <p className="text-muted-foreground">Loading profile...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-error text-error-foreground rounded-md border border-error-border">
        <p>Error loading profile. Please try again later.</p>
      </div>
    )
  }

  if (!profile) {
    return null
  }

  return (
    <div className="w-full max-w-[42rem] space-y-6">
      <ProfileCard name={profile.name} email={profile.email} />
    </div>
  )
}

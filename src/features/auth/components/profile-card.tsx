export interface ProfileCardProps {
  name: string
  email: string
}

export function ProfileCard({ name, email }: Readonly<ProfileCardProps>) {
  return (
    <div className="w-full max-w-[42rem] bg-card p-6 rounded-lg border border-border shadow-sm">
      <h2 className="text-xl font-semibold mb-4 text-foreground">
        User Profile
      </h2>
      <div className="space-y-4">
        <div>
          <div className="text-sm font-medium text-muted-foreground">Name</div>
          <p className="text-base text-foreground">{name}</p>
        </div>
        <div>
          <div className="text-sm font-medium text-muted-foreground">Email</div>
          <p className="text-base text-foreground">{email}</p>
        </div>
      </div>
    </div>
  )
}

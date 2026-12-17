import { Badge } from '@/components/ui/badge'

export interface UserLoginBadgeProps {
  loginMethod: string | null
}

export function UserLoginBadge({ loginMethod }: Readonly<UserLoginBadgeProps>) {
  if (!loginMethod?.trim()) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <Badge
      variant="outline"
      roundness="default"
      className="tracking-[0.0042em]"
    >
      {loginMethod.trim().toUpperCase()}
    </Badge>
  )
}

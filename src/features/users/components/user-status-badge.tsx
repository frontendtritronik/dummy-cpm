import { Badge } from '@/components/ui/badge'

export interface UserStatusBadgeProps {
  status: string | null
  roundness?: 'default' | 'round'
}

export function UserStatusBadge({
  status,
  roundness = 'default',
}: Readonly<UserStatusBadgeProps>) {
  if (!status?.trim()) {
    return <span className="text-muted-foreground">—</span>
  }

  const normalized = status.trim().toUpperCase()
  let variant: 'success' | 'error' | 'outline' = 'outline'
  if (normalized === 'ACTIVE') {
    variant = 'success'
  } else if (normalized === 'INACTIVE') {
    variant = 'error'
  }

  return (
    <Badge
      variant={variant}
      roundness={roundness}
      className="tracking-[0.0042em]"
    >
      {normalized}
    </Badge>
  )
}

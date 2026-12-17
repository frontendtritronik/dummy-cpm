import { Badge } from '@/components/ui/badge'

export interface RoleStatusBadgeProps {
  status: string | null
  labelFormat?: 'uppercase' | 'titlecase'
  activeLabel?: string
  inactiveLabel?: string
}

export function RoleStatusBadge({
  status,
  labelFormat = 'uppercase',
  activeLabel,
  inactiveLabel,
}: Readonly<RoleStatusBadgeProps>) {
  if (!status?.trim()) {
    return <span className="text-muted-foreground">—</span>
  }

  const normalized = status.trim().toUpperCase()
  const isActive = normalized === 'ACTIVE'
  const isInactive = normalized === 'INACTIVE'

  let displayText: string
  if (labelFormat === 'titlecase') {
    if (isActive && activeLabel) {
      displayText = activeLabel
    } else if (isInactive && inactiveLabel) {
      displayText = inactiveLabel
    } else {
      displayText =
        normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase()
    }
  } else {
    displayText = normalized
  }

  return (
    <Badge
      variant={isActive ? 'success' : 'outline'}
      roundness="round"
      className="tracking-[0.0042em]"
    >
      {displayText}
    </Badge>
  )
}

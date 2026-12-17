import { useTranslation } from 'react-i18next'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { JobScheduleStatus } from '../types/domain.type'

const SCHEDULE_STATUS_CONFIG: Record<
  JobScheduleStatus,
  {
    variant: BadgeProps['variant']
    labelKey:
      | 'monitoring.jobs.page.scheduleStatus.active'
      | 'monitoring.jobs.page.scheduleStatus.paused'
      | 'monitoring.jobs.page.scheduleStatus.stopped'
  }
> = {
  active: {
    variant: 'outline',
    labelKey: 'monitoring.jobs.page.scheduleStatus.active',
  },
  paused: {
    variant: 'warning',
    labelKey: 'monitoring.jobs.page.scheduleStatus.paused',
  },
  stopped: {
    variant: 'secondary',
    labelKey: 'monitoring.jobs.page.scheduleStatus.stopped',
  },
}

export interface JobScheduleStatusBadgeProps {
  status: JobScheduleStatus
}

export function JobScheduleStatusBadge({
  status,
}: Readonly<JobScheduleStatusBadgeProps>) {
  const { t } = useTranslation()
  const config = SCHEDULE_STATUS_CONFIG[status]

  return (
    <Badge variant={config.variant} roundness="default">
      {t(config.labelKey)}
    </Badge>
  )
}

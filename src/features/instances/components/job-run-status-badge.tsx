import { useTranslation } from 'react-i18next'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import type { JobRunStatus } from '../types/domain.type'

const RUN_STATUS_CONFIG: Record<
  JobRunStatus,
  {
    variant: BadgeProps['variant']
    labelKey:
      | 'monitoring.jobs.page.runStatus.queued'
      | 'monitoring.jobs.page.runStatus.running'
      | 'monitoring.jobs.page.runStatus.failed'
      | 'monitoring.jobs.page.runStatus.success'
  }
> = {
  success: {
    variant: 'success',
    labelKey: 'monitoring.jobs.page.runStatus.success',
  },
  running: {
    variant: 'info',
    labelKey: 'monitoring.jobs.page.runStatus.running',
  },
  queued: {
    variant: 'secondary',
    labelKey: 'monitoring.jobs.page.runStatus.queued',
  },
  failed: {
    variant: 'error',
    labelKey: 'monitoring.jobs.page.runStatus.failed',
  },
}

export interface JobRunStatusBadgeProps {
  status: JobRunStatus | null
}

export function JobRunStatusBadge({
  status,
}: Readonly<JobRunStatusBadgeProps>) {
  const { t } = useTranslation()

  if (!status) {
    return (
      <span className="text-muted-foreground">
        {t('monitoring.common.notAvailable')}
      </span>
    )
  }

  const config = RUN_STATUS_CONFIG[status]

  return (
    <Badge variant={config.variant} roundness="default">
      {t(config.labelKey)}
    </Badge>
  )
}

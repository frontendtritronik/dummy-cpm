import {
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  HistoryIcon,
  UserIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { JobRunStatusBadge } from '@/features/instances'
import { formatGmt7Timestamp } from '@/lib/format-gmt7-timestamp'
import { cn } from '@/lib/utils'
import {
  formatJobHeaderSchedule,
  getOwnerInitials,
} from '../api/job-detail.adapter'
import type { ObservabilityJobDetail } from '../types/domain.type'

export interface JobSummaryHeaderProps {
  job?: ObservabilityJobDetail
  isLoading?: boolean
  locale: string
}

function JobSummaryTitleBlock({
  job,
}: Readonly<{ job?: ObservabilityJobDetail }>) {
  if (!job) {
    return (
      <>
        <Skeleton
          data-testid="job-header-title-skeleton"
          className="bg-accent-0 h-7 w-65 rounded-lg"
        />
        <Skeleton
          data-testid="job-header-version-skeleton"
          className="bg-accent-0 h-5 w-8 rounded-lg"
        />
      </>
    )
  }

  return (
    <>
      <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
        {job.jobName}
      </h1>
      {job.jobVersion !== null ? (
        <Badge
          variant="outline"
          roundness="default"
          data-testid="job-header-version-badge"
        >
          {`V${String(job.jobVersion)}`}
        </Badge>
      ) : null}
    </>
  )
}

function JobSummaryOwnerValue({
  job,
  fallback,
}: Readonly<{ job?: ObservabilityJobDetail; fallback: string }>) {
  if (!job) {
    return <Skeleton className="bg-accent-0 size-8 rounded-full" />
  }
  if (!job.ownerName) {
    return (
      <span className="text-muted-foreground text-base leading-6">
        {fallback}
      </span>
    )
  }

  const ownerInitials = getOwnerInitials(job.ownerName)
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          type="button"
          aria-label={job.ownerName}
          data-testid="job-header-owner-trigger"
          className="focus-visible:outline-ring-primary inline-flex rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid"
        >
          <Avatar
            size="regular"
            roundness="round"
            className="border-background border"
          >
            <AvatarFallback>{ownerInitials}</AvatarFallback>
          </Avatar>
        </TooltipTrigger>
        <TooltipContent side="bottom">{job.ownerName}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function JobSummaryNextRunValue({
  job,
  locale,
  fallback,
}: Readonly<{
  job?: ObservabilityJobDetail
  locale: string
  fallback: string
}>) {
  if (!job) {
    return <Skeleton className="bg-accent-0 h-4 w-42.5 rounded-lg" />
  }

  const formattedNextRun = formatGmt7Timestamp(job.nextRunAt, locale)
  if (!formattedNextRun) {
    return (
      <span className="text-muted-foreground text-base leading-6">
        {fallback}
      </span>
    )
  }

  return (
    <span className="text-foreground text-base leading-6">
      {`${formattedNextRun.dateText} ${formattedNextRun.timeText}`}
    </span>
  )
}

function JobSummaryLatestRunValue({
  job,
  locale,
  fallback,
}: Readonly<{
  job?: ObservabilityJobDetail
  locale: string
  fallback: string
}>) {
  if (!job) {
    return (
      <div className="flex items-center gap-2">
        <Skeleton className="bg-accent-0 h-4 w-42.5 rounded-lg" />
        <Skeleton className="bg-accent-0 h-5.5 w-16 rounded-lg" />
      </div>
    )
  }
  if (job.lastRunStatus === null) {
    return (
      <span className="text-muted-foreground text-base leading-6">
        {fallback}
      </span>
    )
  }

  const formattedLatestRun =
    job.lastRunStatus === 'queued'
      ? null
      : formatGmt7Timestamp(job.lastRunStartedAt, locale)

  return (
    <div className="flex flex-wrap items-center gap-2">
      {formattedLatestRun ? (
        <span className="text-foreground text-base leading-6">
          {`${formattedLatestRun.dateText} ${formattedLatestRun.timeText}`}
        </span>
      ) : (
        <span className="text-muted-foreground text-base leading-6">
          {fallback}
        </span>
      )}
      <JobRunStatusBadge status={job.lastRunStatus} />
    </div>
  )
}

export function JobSummaryHeader({
  job,
  isLoading = false,
  locale,
}: Readonly<JobSummaryHeaderProps>) {
  const { t } = useTranslation()
  const fallback = t('monitoring.common.notAvailable')
  const resolvedJob = isLoading ? undefined : job

  const scheduleDisplay = resolvedJob
    ? formatJobHeaderSchedule(
        resolvedJob.scheduleType,
        (schedule) =>
          t('monitoring.jobs.detail.header.schedulePeriodically', { schedule }),
        fallback,
      )
    : fallback

  return (
    <div
      data-slot="job-summary-header"
      data-testid="job-summary-header"
      className="flex flex-col gap-4"
    >
      {/* Title + Version Badge */}
      <div className="flex flex-col items-start gap-1">
        <JobSummaryTitleBlock job={resolvedJob} />
      </div>

      {/* 2-Row Metadata Grid */}
      <div className="flex flex-col gap-2 pb-2">
        <div className="grid grid-cols-1 gap-x-6 gap-y-2 lg:grid-cols-[380px_minmax(0,1fr)]">
          {/* Schedule */}
          <div
            data-testid="job-header-schedule"
            className="flex min-h-8 items-center gap-4"
          >
            <div className="text-muted-foreground flex w-25 shrink-0 items-center gap-1 text-base leading-6">
              <ClockIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('monitoring.jobs.detail.header.schedule')}</span>
            </div>
            {resolvedJob ? (
              <span
                className={cn(
                  'min-w-0 text-base leading-6',
                  resolvedJob.scheduleType
                    ? 'text-foreground'
                    : 'text-muted-foreground',
                )}
              >
                {scheduleDisplay}
              </span>
            ) : (
              <Skeleton className="bg-accent-0 h-4 w-47.5 rounded-lg" />
            )}
          </div>

          {/* Owner */}
          <div
            data-testid="job-header-owner"
            className="flex min-h-8 items-center gap-4"
          >
            <div className="text-muted-foreground flex w-25 shrink-0 items-center gap-1 text-base leading-6">
              <UserIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('monitoring.jobs.detail.header.owner')}</span>
            </div>
            <JobSummaryOwnerValue job={resolvedJob} fallback={fallback} />
          </div>

          {/* Next Run */}
          <div
            data-testid="job-header-next-run"
            className="flex min-h-8 items-center gap-4"
          >
            <div className="text-muted-foreground flex w-25 shrink-0 items-center gap-1 text-base leading-6">
              <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('monitoring.jobs.detail.header.nextRun')}</span>
            </div>
            <JobSummaryNextRunValue
              job={resolvedJob}
              locale={locale}
              fallback={fallback}
            />
          </div>

          {/* Latest Run */}
          <div
            data-testid="job-header-latest-run"
            className="flex min-h-8 items-center gap-4"
          >
            <div className="text-muted-foreground flex w-25 shrink-0 items-center gap-1 text-base leading-6">
              <HistoryIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('monitoring.jobs.detail.header.latestRun')}</span>
            </div>
            <JobSummaryLatestRunValue
              job={resolvedJob}
              locale={locale}
              fallback={fallback}
            />
          </div>
        </div>

        {/* Description Block */}
        <div
          data-testid="job-header-description"
          className="flex flex-col gap-1"
        >
          <div className="text-muted-foreground flex items-center gap-1 text-base leading-6">
            <FileTextIcon className="size-4 shrink-0" aria-hidden="true" />
            <span>{t('monitoring.jobs.detail.header.description')}</span>
          </div>
          {resolvedJob ? (
            <p
              className={cn(
                'text-base leading-6 whitespace-pre-wrap',
                resolvedJob.description
                  ? 'text-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {resolvedJob.description ?? fallback}
            </p>
          ) : (
            <Skeleton className="bg-accent-0 h-4 w-70 rounded-lg" />
          )}
        </div>
      </div>
    </div>
  )
}

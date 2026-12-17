import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TableSortButton,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatGmt7Timestamp } from '@/lib/format-gmt7-timestamp'
import { CircleAlertIcon, InboxIcon } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  formatRunningType,
  formatTriggeringUser,
  sortJobDetailInstances,
} from '../api/instances.adapter'
import type {
  JobDetailInstanceSort,
  JobDetailInstanceSortableField,
  ObservabilityInstance,
} from '../types/domain.type'
import { JobRunStatusBadge } from './job-run-status-badge'

export interface JobDetailInstancesTableProps {
  items: readonly ObservabilityInstance[]
  sort: JobDetailInstanceSort | null
  onSortChange: (field: JobDetailInstanceSortableField) => void
  isLoading?: boolean
  error?: Error | null
  onRetry: () => void
  locale: string
}

const SKELETON_ROW_COUNT = 6

const COLUMN_CLASSES = {
  instanceId: 'w-auto',
  status: 'w-36',
  runningType: 'w-[136px]',
  triggeringUser: 'w-[158px]',
  startTime: 'w-[148px]',
  duration: 'w-[113px]',
  jobVersion: 'w-[116px]',
} as const

function TruncatedCellWithTooltip({
  text,
}: Readonly<{
  text: string
}>) {
  const textRef = useRef<HTMLSpanElement | null>(null)
  const [open, setOpen] = useState(false)

  const isTextTruncated = useCallback((): boolean => {
    const el = textRef.current
    return Boolean(el && el.scrollWidth > el.clientWidth)
  }, [])

  return (
    <Tooltip
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setOpen(false)
          return
        }
        setOpen(isTextTruncated())
      }}
    >
      <TooltipTrigger
        type="button"
        className="focus-visible:outline-ring-primary block w-full max-w-full cursor-text text-left outline-none focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid"
      >
        <span ref={textRef} className="block w-full truncate">
          {text}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-md break-all">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

function getAriaSort(
  activeSort: JobDetailInstanceSort | null,
  field: JobDetailInstanceSortableField,
): 'ascending' | 'descending' | 'none' {
  if (activeSort?.field !== field) return 'none'
  return activeSort.direction === 'asc' ? 'ascending' : 'descending'
}

interface InstancesTableBodyRowsProps {
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  sortedItems: readonly ObservabilityInstance[]
  locale: string
  fallback: string
}

function InstancesTableBodyRows({
  isLoading,
  error,
  onRetry,
  sortedItems,
  locale,
  fallback,
}: Readonly<InstancesTableBodyRowsProps>) {
  const { t } = useTranslation()

  if (isLoading) {
    return Array.from({ length: SKELETON_ROW_COUNT }, (_, rowIndex) => (
      <TableRow
        key={`skeleton-${rowIndex}`}
        data-testid="job-detail-instances-skeleton-row"
        className="hover:bg-transparent"
      >
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3.5 w-63.25 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-5.5 w-16.5 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3.5 w-18 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3.5 w-21 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3 w-23 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3.5 w-16 rounded-lg" />
        </TableCell>
        <TableCell className="h-15 px-4 py-0">
          <Skeleton className="bg-accent-0 h-3.5 w-6 rounded-lg" />
        </TableCell>
      </TableRow>
    ))
  }

  if (error) {
    return (
      <TableEmpty colSpan={7}>
        <div data-testid="job-detail-instances-error" className="px-6 py-12">
          <Empty className="gap-2 p-8">
            <EmptyMedia variant="icon">
              <CircleAlertIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>
                {t('monitoring.jobs.detail.instances.error.title')}
              </EmptyTitle>
              <EmptyDescription>
                {t('monitoring.jobs.detail.instances.error.description')}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="primary" onClick={onRetry}>
                {t('monitoring.jobs.detail.instances.error.tryAgain')}
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </TableEmpty>
    )
  }

  if (sortedItems.length === 0) {
    return (
      <TableEmpty colSpan={7}>
        <div data-testid="job-detail-instances-empty" className="px-6 py-12">
          <Empty className="gap-2 p-8">
            <EmptyMedia variant="icon">
              <InboxIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>
                {t('monitoring.jobs.detail.instances.empty.title')}
              </EmptyTitle>
              <EmptyDescription>
                {t('monitoring.jobs.detail.instances.empty.description')}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </TableEmpty>
    )
  }

  return sortedItems.map((instance) => {
    const startTime =
      instance.runStatus === 'queued'
        ? null
        : formatGmt7Timestamp(instance.startedAt, locale)
    const durationDisplay =
      instance.runStatus === 'queued' || instance.durationSeconds === null
        ? fallback
        : instance.durationDisplay
    const triggeringUserDisplay = formatTriggeringUser(
      instance.triggerType,
      instance.triggeringUserName,
    )
    const isFallbackTriggerUser =
      triggeringUserDisplay === '-' || triggeringUserDisplay === '—'

    return (
      <TableRow
        key={instance.id}
        data-testid="job-detail-instances-row"
        className="hover:bg-transparent"
      >
        <TableCell
          truncate={false}
          className={`${COLUMN_CLASSES.instanceId} h-15 px-4 py-3 text-sm`}
        >
          <TruncatedCellWithTooltip text={instance.airflowRunId} />
        </TableCell>

        <TableCell className={`${COLUMN_CLASSES.status} h-15 px-4 py-3`}>
          <JobRunStatusBadge status={instance.runStatus} />
        </TableCell>

        <TableCell
          className={`${COLUMN_CLASSES.runningType} h-15 px-4 py-3 text-sm`}
        >
          {formatRunningType(instance.triggerType) === 'Scheduled'
            ? t('monitoring.instances.page.runningType.scheduled')
            : t('monitoring.instances.page.runningType.manual')}
        </TableCell>

        <TableCell
          truncate={false}
          className={`${COLUMN_CLASSES.triggeringUser} h-15 px-4 py-3 text-sm`}
        >
          {isFallbackTriggerUser ? (
            <span className="text-muted-foreground">
              {triggeringUserDisplay}
            </span>
          ) : (
            <TruncatedCellWithTooltip text={triggeringUserDisplay} />
          )}
        </TableCell>

        <TableCell
          truncate={false}
          className={`${COLUMN_CLASSES.startTime} h-15 px-4 py-3 text-sm`}
        >
          {startTime ? (
            <div className="flex flex-col">
              <span className="text-foreground text-sm leading-5">
                {startTime.dateText}
              </span>
              <span className="text-muted-foreground text-xs leading-4">
                {startTime.timeText}
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground">{fallback}</span>
          )}
        </TableCell>

        <TableCell
          align="right"
          className={`${COLUMN_CLASSES.duration} h-15 px-4 py-3 text-right text-sm tabular-nums`}
        >
          {durationDisplay}
        </TableCell>

        <TableCell
          className={`${COLUMN_CLASSES.jobVersion} h-15 px-4 py-3 text-sm`}
        >
          {instance.jobVersionDisplay}
        </TableCell>
      </TableRow>
    )
  })
}

export function JobDetailInstancesTable({
  items,
  sort,
  onSortChange,
  isLoading = false,
  error = null,
  onRetry,
  locale,
}: Readonly<JobDetailInstancesTableProps>) {
  const { t } = useTranslation()
  const fallback = t('monitoring.common.notAvailable')

  const sortedItems = useMemo(
    () => sortJobDetailInstances(items, sort),
    [items, sort],
  )

  return (
    <TooltipProvider>
      <div
        data-slot="job-detail-instances-table"
        data-testid="job-detail-instances-table"
        className="border-border bg-background overflow-hidden rounded-lg border"
      >
        <Table className="w-full min-w-262.75 table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead
                truncate={false}
                aria-sort={getAriaSort(sort, 'airflowRunId')}
                className={`${COLUMN_CLASSES.instanceId} h-9 px-4 py-2 whitespace-nowrap`}
              >
                <TableSortButton
                  direction={
                    sort?.field === 'airflowRunId' ? sort.direction : false
                  }
                  onClick={() => onSortChange('airflowRunId')}
                >
                  {t('monitoring.jobs.detail.instances.columns.instanceId')}
                </TableSortButton>
              </TableHead>

              <TableHead
                truncate={false}
                aria-sort={getAriaSort(sort, 'runStatus')}
                className={`${COLUMN_CLASSES.status} h-9 px-4 py-2 whitespace-nowrap`}
              >
                <TableSortButton
                  direction={
                    sort?.field === 'runStatus' ? sort.direction : false
                  }
                  onClick={() => onSortChange('runStatus')}
                >
                  {t('monitoring.jobs.detail.instances.columns.status')}
                </TableSortButton>
              </TableHead>

              <TableHead
                truncate={false}
                className={`${COLUMN_CLASSES.runningType} h-9 px-4 py-2 whitespace-nowrap`}
              >
                {t('monitoring.jobs.detail.instances.columns.runningType')}
              </TableHead>

              <TableHead
                truncate={false}
                className={`${COLUMN_CLASSES.triggeringUser} h-9 px-4 py-2 whitespace-nowrap`}
              >
                {t('monitoring.jobs.detail.instances.columns.triggeringUser')}
              </TableHead>

              <TableHead
                truncate={false}
                aria-sort={getAriaSort(sort, 'startedAt')}
                className={`${COLUMN_CLASSES.startTime} h-9 px-4 py-2 whitespace-nowrap`}
              >
                <TableSortButton
                  direction={
                    sort?.field === 'startedAt' ? sort.direction : false
                  }
                  onClick={() => onSortChange('startedAt')}
                >
                  {t('monitoring.jobs.detail.instances.columns.startTime')}
                </TableSortButton>
              </TableHead>

              <TableHead
                truncate={false}
                align="center"
                aria-sort={getAriaSort(sort, 'durationSeconds')}
                className={`${COLUMN_CLASSES.duration} h-9 px-4 py-2 text-center whitespace-nowrap`}
              >
                <TableSortButton
                  align="center"
                  direction={
                    sort?.field === 'durationSeconds' ? sort.direction : false
                  }
                  onClick={() => onSortChange('durationSeconds')}
                >
                  {t('monitoring.jobs.detail.instances.columns.duration')}
                </TableSortButton>
              </TableHead>

              <TableHead
                truncate={false}
                className={`${COLUMN_CLASSES.jobVersion} h-9 px-4 py-2 whitespace-nowrap`}
              >
                {t('monitoring.jobs.detail.instances.columns.jobVersion')}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            <InstancesTableBodyRows
              isLoading={isLoading}
              error={error}
              onRetry={onRetry}
              sortedItems={sortedItems}
              locale={locale}
              fallback={fallback}
            />
          </TableBody>
        </Table>
      </div>
    </TooltipProvider>
  )
}

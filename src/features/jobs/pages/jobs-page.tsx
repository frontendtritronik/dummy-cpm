import {
  CircleAlertIcon,
  FolderCodeIcon,
  FunnelIcon,
  RefreshCwIcon,
  SearchIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { AccessDeniedState } from '@/components/app-shell'
import {
  createListActionsColumn,
  FilterDialog,
  formatSortParamValue,
  ListPageLayout,
  ListTable,
  type ListTableColumnDef,
  parseSortParamValue,
} from '@/components/list-page'
import { Button, IconButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authSession, useAuthSession } from '@/features/auth'
import { JobRunStatusBadge } from '@/features/instances'
import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'
import {
  type ListSearchCommitReason,
  useListSearchInput,
} from '@/hooks/use-list-search-input'
import {
  createColumnHelper,
  DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
} from '@/lib/tanstack-table'
import { formatGmt7Timestamp } from '@/lib/format-gmt7-timestamp'
import { trimToUndefined } from '@/lib/utils'
import {
  isForbiddenApiError,
  isUnauthorizedApiError,
} from '@/lib/observability-problem'
import {
  countActiveJobFilters,
  normalizeSelectedScheduleStatuses,
  parseJobsSort,
  parseNextRunRangeValue,
  toJobsFilterFormValues,
  toJobsQueryParams,
} from '../api/jobs.adapter'
import {
  useMonitoringFilterApplyExecutor,
  useMonitoringJobsQuery,
} from '../api/jobs.queries'
import { JobScheduleStatusBadge } from '../components/job-schedule-status-badge'
import { JobTagsCell } from '../components/job-tags-cell'
import {
  JOB_SCHEDULE_STATUS_VALUES,
  JOB_SORTABLE_FIELDS,
  NONE_JOBS_SORT,
  type JobsSearchParams,
} from '../lib/jobs-search.schema'
import { resolveMonitoringFilterApplyErrors } from '../lib/jobs-error'
import type {
  JobsFilterFormValues,
  ObservabilityJob,
} from '../types/domain.type'

export interface JobsSearchNavigationOptions {
  replace?: boolean
}

export interface JobsPageProps {
  search: JobsSearchParams
  onSearchChange: (
    updater: (prev: JobsSearchParams) => JobsSearchParams,
    options?: JobsSearchNavigationOptions,
  ) => void
  onViewDetail?: (job: ObservabilityJob) => void
  onViewInstances: (job: ObservabilityJob) => void
  searchSyncKey?: string | number
}

const columnHelper = createColumnHelper<ObservabilityJob>()

function TimestampCell({
  isoValue,
  locale,
}: Readonly<{ isoValue: string | null; locale: string }>) {
  const { t } = useTranslation()
  const formatted = formatGmt7Timestamp(isoValue, locale)

  if (!formatted) {
    return (
      <span className="text-muted-foreground">
        {t('monitoring.common.notAvailable')}
      </span>
    )
  }

  return (
    <div className="flex flex-col">
      <span className="text-foreground text-sm leading-5">
        {formatted.dateText}
      </span>
      <span className="text-muted-foreground text-xs leading-4">
        {formatted.timeText}
      </span>
    </div>
  )
}

function ScheduleTypeCell({
  scheduleType,
}: Readonly<{ scheduleType: string | null }>) {
  const { t } = useTranslation()

  if (!scheduleType) {
    return (
      <span className="text-muted-foreground">
        {t('monitoring.common.notAvailable')}
      </span>
    )
  }

  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-foreground truncate text-sm leading-5">
        {t('monitoring.common.runPeriodically')}
      </span>
      <span className="text-muted-foreground truncate text-xs leading-4">
        {scheduleType}
      </span>
    </div>
  )
}

function JobNameCell({ name }: Readonly<{ name: string }>) {
  return (
    <span
      title={name}
      className="text-foreground block truncate text-sm leading-5 font-medium"
    >
      {name}
    </span>
  )
}

function NullableTextCell({ value }: Readonly<{ value: string | null }>) {
  const { t } = useTranslation()

  if (!value) {
    return (
      <span className="text-muted-foreground">
        {t('monitoring.common.notAvailable')}
      </span>
    )
  }

  return (
    <span
      title={value}
      className="text-foreground block truncate text-sm leading-5"
    >
      {value}
    </span>
  )
}

interface BuildJobsColumnsOptions {
  t: (key: string, options?: Record<string, unknown>) => string
  locale: string
  onViewDetail?: (job: ObservabilityJob) => void
  onViewInstances: (job: ObservabilityJob) => void
}

function buildJobsColumns({
  t,
  locale,
  onViewDetail,
  onViewInstances,
}: BuildJobsColumnsOptions): ListTableColumnDef<ObservabilityJob>[] {
  return [
    columnHelper.accessor('jobName', {
      id: 'jobName',
      header: t('monitoring.jobs.page.columns.name'),
      enableSorting: true,
      size: 305,
      meta: {
        width: 305,
        minWidth: 240,
        truncate: true,
      },
      cell: ({ getValue }) => <JobNameCell name={getValue()} />,
    }),
    columnHelper.accessor('lastRunStatus', {
      id: 'lastRunStatus',
      header: t('monitoring.jobs.page.columns.lastInstanceStatus'),
      enableSorting: false,
      size: 169,
      meta: { width: 169, minWidth: 150 },
      cell: ({ getValue }) => <JobRunStatusBadge status={getValue()} />,
    }),
    columnHelper.accessor('lastRunStartedAt', {
      id: 'lastRunStartedAt',
      header: t('monitoring.jobs.page.columns.lastInstanceRun'),
      enableSorting: true,
      size: 175,
      meta: { width: 175, minWidth: 160 },
      cell: ({ getValue }) => (
        <TimestampCell isoValue={getValue()} locale={locale} />
      ),
    }),
    columnHelper.accessor('scheduleStatus', {
      id: 'scheduleStatus',
      header: t('monitoring.jobs.page.columns.scheduleStatus'),
      enableSorting: false,
      size: 141,
      meta: { width: 141, minWidth: 130 },
      cell: ({ getValue }) => <JobScheduleStatusBadge status={getValue()} />,
    }),
    columnHelper.accessor('scheduleType', {
      id: 'scheduleType',
      header: t('monitoring.jobs.page.columns.scheduleType'),
      enableSorting: false,
      size: 205,
      meta: { width: 205, minWidth: 205 },
      cell: ({ getValue }) => <ScheduleTypeCell scheduleType={getValue()} />,
    }),
    columnHelper.accessor('nextRunAt', {
      id: 'nextRunAt',
      header: t('monitoring.jobs.page.columns.nextRun'),
      enableSorting: true,
      size: 168,
      meta: { width: 168, minWidth: 160 },
      cell: ({ getValue }) => (
        <TimestampCell isoValue={getValue()} locale={locale} />
      ),
    }),
    columnHelper.accessor('ownerName', {
      id: 'ownerName',
      header: t('monitoring.jobs.page.columns.owner'),
      enableSorting: false,
      size: 128,
      meta: {
        width: 128,
        minWidth: 120,
        truncate: true,
      },
      cell: ({ getValue }) => <NullableTextCell value={getValue()} />,
    }),
    columnHelper.accessor('lastModifiedBy', {
      id: 'lastModifiedBy',
      header: t('monitoring.jobs.page.columns.lastModifiedBy'),
      enableSorting: false,
      size: 143,
      meta: { width: 143, minWidth: 130, truncate: true },
      cell: ({ getValue }) => <NullableTextCell value={getValue()} />,
    }),
    columnHelper.accessor('tags', {
      id: 'tags',
      header: t('monitoring.jobs.page.columns.jobTag'),
      enableSorting: false,
      size: 110,
      meta: { width: 110, minWidth: 110 },
      cell: ({ getValue }) => <JobTagsCell tags={getValue()} />,
    }),
    createListActionsColumn<ObservabilityJob>({
      header: t('monitoring.jobs.page.columns.actions'),
      width: 82,
      menuClassName: 'w-48',
      getTriggerLabel: (job) =>
        t('monitoring.jobs.page.actions.triggerLabel', {
          name: job.jobName,
        }),
      items: [
        {
          id: 'view-detail',
          label: t('monitoring.jobs.page.actions.viewDetail'),
          description: onViewDetail
            ? undefined
            : t('monitoring.jobs.page.actions.viewDetailUnavailable'),
          disabled: !onViewDetail,
          onSelect: (job) => onViewDetail?.(job),
        },
        {
          id: 'view-instances',
          label: t('monitoring.jobs.page.actions.viewInstances'),
          onSelect: (job) => onViewInstances(job),
        },
      ],
    }),
  ]
}

export function JobsPage({
  search,
  onSearchChange,
  onViewDetail,
  onViewInstances,
  searchSyncKey,
}: Readonly<JobsPageProps>) {
  const { t, i18n } = useTranslation()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const queryParams = useMemo(() => toJobsQueryParams(search), [search])
  const applyContextKey = useMemo(
    () =>
      JSON.stringify({
        queryParams,
        searchSyncKey: searchSyncKey ?? null,
      }),
    [queryParams, searchSyncKey],
  )
  const jobsQuery = useMonitoringJobsQuery(queryParams)
  const { isApplying, executeApply, cancelPendingApply } =
    useMonitoringFilterApplyExecutor({ contextKey: applyContextKey })

  const [prevQueryData, setPrevQueryData] = useState(jobsQuery.data)
  const [lastLoadedRowCountState, setLastLoadedRowCountState] = useState<{
    sessionEpoch: number
    count: number
  } | null>(null)
  const [forbiddenApplyState, setForbiddenApplyState] = useState<{
    sessionEpoch: number
    contextKey: string
  } | null>(null)

  if (jobsQuery.data && jobsQuery.data !== prevQueryData) {
    setPrevQueryData(jobsQuery.data)
    setLastLoadedRowCountState({
      sessionEpoch,
      count: jobsQuery.data.items.length,
    })
  }

  const lastLoadedRowCount =
    lastLoadedRowCountState?.sessionEpoch === sessionEpoch
      ? lastLoadedRowCountState.count
      : null

  const isUnauthorized = isUnauthorizedApiError(jobsQuery.error)
  const isApplyForbidden =
    forbiddenApplyState?.sessionEpoch === sessionEpoch &&
    forbiddenApplyState.contextKey === applyContextKey
  const isForbidden = isForbiddenApiError(jobsQuery.error) || isApplyForbidden

  useEffect(() => {
    if (isUnauthorized) {
      authSession.expire()
    }
  }, [isUnauthorized])

  const serverTotalPages = jobsQuery.data?.pageMeta.totalPages
  useEffect(() => {
    if (
      isForbidden ||
      jobsQuery.isFetching ||
      jobsQuery.isPlaceholderData ||
      serverTotalPages === undefined
    ) {
      return
    }

    if (serverTotalPages > 0 && search.page > serverTotalPages) {
      onSearchChange(
        (prev) => ({
          ...prev,
          page: serverTotalPages,
        }),
        { replace: true },
      )
      return
    }

    if (serverTotalPages === 0 && search.page > 1) {
      onSearchChange(
        (prev) => ({
          ...prev,
          page: 1,
        }),
        { replace: true },
      )
    }
  }, [
    isForbidden,
    jobsQuery.isFetching,
    jobsQuery.isPlaceholderData,
    onSearchChange,
    search.page,
    serverTotalPages,
  ])

  const handleSearchCommit = useCallback(
    (nextQuery: string, reason: ListSearchCommitReason = 'debounce') => {
      const trimmed = nextQuery.trim()
      if (trimmed === (search.q ?? '')) {
        return
      }
      onSearchChange(
        (prev) => ({
          ...prev,
          q: trimmed || undefined,
          page: 1,
        }),
        reason === 'debounce' ? { replace: true } : undefined,
      )
    },
    [onSearchChange, search.q],
  )

  const searchInput = useListSearchInput({
    value: search.q ?? '',
    syncKey: searchSyncKey ?? JSON.stringify(search),
    onCommit: handleSearchCommit,
  })

  const filterFields = useMemo<
    readonly ListFilterFieldConfig<
      Extract<keyof JobsFilterFormValues, string>
    >[]
  >(
    () => [
      {
        key: 'ownerNameContains',
        label: t('monitoring.jobs.filter.ownerLabel'),
        type: 'text',
        placeholder: t('monitoring.jobs.filter.ownerPlaceholder'),
      },
      {
        key: 'scheduleStatus',
        label: t('monitoring.jobs.filter.scheduleStatusLabel'),
        type: 'multi-select',
        placeholder: t('monitoring.jobs.filter.scheduleStatusPlaceholder'),
        emptyText: t('monitoring.jobs.filter.scheduleStatusEmpty'),
        options: [
          {
            label: t('monitoring.jobs.page.scheduleStatus.active'),
            value: 'active',
          },
          {
            label: t('monitoring.jobs.page.scheduleStatus.paused'),
            value: 'paused',
          },
          {
            label: t('monitoring.jobs.page.scheduleStatus.stopped'),
            value: 'stopped',
          },
        ],
      },
      {
        key: 'nextRunRange',
        label: t('monitoring.jobs.filter.nextRunLabel'),
        type: 'date-time-range',
        placeholder: t('monitoring.jobs.filter.nextRunPlaceholder'),
        invalidRangeMessage: t(
          'monitoring.jobs.filter.validation.invalidDateRange',
        ),
      },
    ],
    [t],
  )

  const defaultFilterValues = useMemo<JobsFilterFormValues>(
    () => ({
      ownerNameContains: undefined,
      scheduleStatus: [...JOB_SCHEDULE_STATUS_VALUES],
      nextRunRange: undefined,
    }),
    [],
  )

  const appliedFilterValues = useMemo(
    () => toJobsFilterFormValues(search),
    [search],
  )

  const validateFilterDraft = useCallback(
    (draft: JobsFilterFormValues) => {
      if (!draft.scheduleStatus || draft.scheduleStatus.length === 0) {
        return {
          scheduleStatus: t(
            'monitoring.jobs.filter.validation.scheduleStatusRequired',
          ),
        }
      }
      return null
    },
    [t],
  )

  const latestContextKeyRef = useRef(applyContextKey)
  const latestSessionEpochRef = useRef(sessionEpoch)

  useEffect(() => {
    latestContextKeyRef.current = applyContextKey
    latestSessionEpochRef.current = sessionEpoch
  }, [applyContextKey, sessionEpoch])

  const handleApplyFilters = useCallback(
    async (nextDraft: JobsFilterFormValues) => {
      const submitContextKey = applyContextKey
      const submitSessionEpoch = sessionEpoch
      const normalizedOwner = trimToUndefined(nextDraft.ownerNameContains)
      const normalizedStatuses = normalizeSelectedScheduleStatuses(
        nextDraft.scheduleStatus,
      )
      const { nextRunAtStart, nextRunAtEnd } = parseNextRunRangeValue(
        nextDraft.nextRunRange,
      )
      const { sortField, sortDir } = parseJobsSort(search.sort)

      try {
        const outcome = await executeApply(
          {
            page: 1,
            pageSize: search.pageSize,
            q: trimToUndefined(search.q),
            ownerNameContains: normalizedOwner,
            scheduleStatus: normalizedStatuses,
            nextRunAtStart,
            nextRunAtEnd,
            sortField,
            sortDir,
          },
          submitContextKey,
        )

        if (
          outcome.status === 'aborted' ||
          latestContextKeyRef.current !== submitContextKey ||
          latestSessionEpochRef.current !== submitSessionEpoch
        ) {
          return false
        }

        onSearchChange((prev) => ({
          ...prev,
          page: 1,
          ownerNameContains: normalizedOwner,
          scheduleStatus: normalizedStatuses,
          nextRunAtStart,
          nextRunAtEnd,
        }))

        return true
      } catch (error) {
        if (
          latestContextKeyRef.current !== submitContextKey ||
          latestSessionEpochRef.current !== submitSessionEpoch
        ) {
          return false
        }
        if (isUnauthorizedApiError(error)) {
          authSession.expire()
        } else if (isForbiddenApiError(error)) {
          setForbiddenApplyState({
            sessionEpoch: submitSessionEpoch,
            contextKey: submitContextKey,
          })
          return false
        }
        throw error
      }
    },
    [
      applyContextKey,
      executeApply,
      onSearchChange,
      search.pageSize,
      search.q,
      search.sort,
      sessionEpoch,
    ],
  )

  const handleApplyError = useCallback(
    (error: unknown) => {
      const resolved = resolveMonitoringFilterApplyErrors(
        error,
        t('monitoring.jobs.filter.applyError'),
        (entry) => {
          if (
            entry.field === 'nextRunAtStart' ||
            entry.field === 'nextRunAtEnd'
          ) {
            return t('monitoring.jobs.filter.validation.invalidDateRange')
          }
          if (entry.field === 'scheduleStatus') {
            return t('monitoring.jobs.filter.validation.scheduleStatusRequired')
          }
          return undefined
        },
      )

      return {
        banner: resolved.bannerMessage,
        fieldErrors: resolved.fieldErrors,
      }
    },
    [t],
  )

  const filterController = useConfiguredFilters<JobsFilterFormValues>({
    fields: filterFields,
    appliedValues: appliedFilterValues,
    defaultValues: defaultFilterValues,
    validate: validateFilterDraft,
    onApply: handleApplyFilters,
    onApplyError: handleApplyError,
  })

  const {
    open: filterDialogOpen,
    isApplying: filterDialogApplying,
    cancel: cancelFilterDialog,
  } = filterController
  const prevContextForDialogRef = useRef({
    applyContextKey,
    sessionEpoch,
  })

  useEffect(() => {
    if (!filterDialogOpen) {
      cancelPendingApply()
    }
  }, [cancelPendingApply, filterDialogOpen])

  useEffect(() => {
    const prev = prevContextForDialogRef.current
    const contextChanged = prev.applyContextKey !== applyContextKey
    const sessionChanged = prev.sessionEpoch !== sessionEpoch
    if (!contextChanged && !sessionChanged) {
      return
    }
    prevContextForDialogRef.current = { applyContextKey, sessionEpoch }
    if (filterDialogOpen || filterDialogApplying) {
      cancelPendingApply()
      cancelFilterDialog()
    }
  }, [
    applyContextKey,
    cancelFilterDialog,
    cancelPendingApply,
    filterDialogApplying,
    filterDialogOpen,
    sessionEpoch,
  ])

  useEffect(() => {
    if (isApplyForbidden && filterDialogOpen) {
      cancelFilterDialog()
    }
  }, [cancelFilterDialog, filterDialogOpen, isApplyForbidden])

  const activeFilterCount = useMemo(
    () => countActiveJobFilters(search),
    [search],
  )
  const hasActiveSearchOrFilter = Boolean(search.q) || activeFilterCount > 0

  const handleResetAllFilters = useCallback(() => {
    searchInput.cancelPending()
    onSearchChange((prev) => ({
      ...prev,
      page: 1,
      q: undefined,
      ownerNameContains: undefined,
      scheduleStatus: undefined,
      nextRunAtStart: undefined,
      nextRunAtEnd: undefined,
    }))
  }, [onSearchChange, searchInput])

  const columns = useMemo<ListTableColumnDef<ObservabilityJob>[]>(
    () =>
      buildJobsColumns({
        t,
        locale: i18n.language,
        onViewDetail,
        onViewInstances,
      }),
    [i18n.language, onViewDetail, onViewInstances, t],
  )

  if (isForbidden) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }

  const items = jobsQuery.data?.items ?? []
  const totalCount = jobsQuery.data?.pageMeta.totalElements ?? 0
  const isInitialLoading = jobsQuery.isLoading && items.length === 0
  const skeletonRowCount = lastLoadedRowCount ?? search.pageSize
  const currentSortModel = parseSortParamValue(search.sort, JOB_SORTABLE_FIELDS)

  const emptyStateConfig = hasActiveSearchOrFilter
    ? {
        icon: <SearchIcon aria-hidden="true" />,
        title: t('monitoring.jobs.page.empty.filteredTitle'),
        description: t('monitoring.jobs.page.empty.filteredDescription'),
        action: (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleResetAllFilters}
          >
            {t('monitoring.jobs.page.empty.resetFilters')}
          </Button>
        ),
      }
    : {
        icon: <FolderCodeIcon aria-hidden="true" />,
        title: t('monitoring.jobs.page.empty.title'),
        description: t('monitoring.jobs.page.empty.description'),
      }

  return (
    <>
      <ListPageLayout
        title={
          <div className="flex items-center gap-1">
            <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
              {t('monitoring.jobs.page.title')}
            </h1>
            <IconButton
              type="button"
              variant="outline"
              size="icon-mini"
              aria-label={t('monitoring.jobs.page.refreshLabel')}
              disabled={isInitialLoading || jobsQuery.isFetching}
              onClick={() => void jobsQuery.refetch()}
              className="border-border bg-background size-6 rounded-lg"
            >
              <RefreshCwIcon aria-hidden="true" className="size-3.5" />
            </IconButton>
          </div>
        }
        search={
          <Input
            size="small"
            fullWidth={false}
            startIcon={
              <SearchIcon
                aria-hidden="true"
                className="text-muted-foreground size-4"
              />
            }
            clearable
            aria-label={t('monitoring.jobs.page.searchLabel')}
            placeholder={t('monitoring.jobs.page.searchPlaceholder')}
            value={searchInput.inputProps.value}
            onChange={searchInput.inputProps.onChange}
            onCompositionStart={searchInput.inputProps.onCompositionStart}
            onCompositionEnd={searchInput.inputProps.onCompositionEnd}
            onKeyDown={searchInput.inputProps.onKeyDown}
            onClear={searchInput.clear}
            className="bg-background w-full sm:w-60"
          />
        }
        filter={
          <Button
            type="button"
            variant="outline"
            size="small"
            disabled={isInitialLoading}
            startIcon={<FunnelIcon aria-hidden="true" className="size-4" />}
            onClick={filterController.openDialog}
            className="bg-background"
          >
            {activeFilterCount > 0
              ? t('monitoring.jobs.page.filterButtonActive', {
                  count: activeFilterCount,
                })
              : t('monitoring.jobs.page.filterButton')}
          </Button>
        }
      >
        <ListTable
          columns={columns}
          data={items}
          getRowId={(row) => row.jobId}
          page={search.page}
          pageSize={search.pageSize}
          totalCount={totalCount}
          pageSizeOptions={[...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS]}
          rowsPerPageLabel={t('monitoring.jobs.page.rowsPerPage')}
          previousPageLabel={t('monitoring.jobs.page.previousPage')}
          nextPageLabel={t('monitoring.jobs.page.nextPage')}
          pageLabel={(targetPage) =>
            t('monitoring.jobs.page.pageLabel', { page: targetPage })
          }
          onPaginationChange={({ page, pageSize }) => {
            onSearchChange((prev) => ({
              ...prev,
              page,
              pageSize,
            }))
          }}
          sort={currentSortModel}
          onSortChange={(nextSort) => {
            onSearchChange((prev) => ({
              ...prev,
              sort: formatSortParamValue(nextSort) ?? NONE_JOBS_SORT,
              page: 1,
            }))
          }}
          isLoading={jobsQuery.isLoading}
          isFetching={jobsQuery.isFetching}
          isPlaceholderData={jobsQuery.isPlaceholderData}
          skeletonRowCount={skeletonRowCount}
          error={isUnauthorized ? null : jobsQuery.error}
          errorDisplayVariant="empty"
          errorState={{
            icon: <CircleAlertIcon aria-hidden="true" />,
            title: t('monitoring.jobs.page.error.title'),
            description: t('monitoring.jobs.page.error.description'),
            actionLabel: t('monitoring.jobs.page.error.tryAgain'),
          }}
          onRetry={() => {
            void jobsQuery.refetch()
          }}
          emptyVariant="brand"
          emptyState={emptyStateConfig}
          enablePinning
          columnPinning={{ start: [], end: ['actions'] }}
          tableContainerClassName="bg-background"
        />
      </ListPageLayout>

      <FilterDialog
        fields={filterFields}
        controller={filterController}
        title={t('monitoring.jobs.filter.title')}
        description={t('monitoring.jobs.filter.description')}
        applyText={t('monitoring.jobs.filter.apply')}
        applyPendingText={
          isApplying ? t('monitoring.jobs.filter.applying') : undefined
        }
        resetText={t('monitoring.jobs.filter.reset')}
        disableApplyWhenClean
        disableApplyWhenInvalid
        confirmOnDirtyDismiss
        discardDialog={{
          title: t('monitoring.jobs.filter.discardTitle'),
          keepEditingText: t('monitoring.jobs.filter.keepEditing'),
          discardText: t('monitoring.jobs.filter.discard'),
        }}
      />
    </>
  )
}

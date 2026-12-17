import { useQueryClient } from '@tanstack/react-query'
import {
  CircleAlertIcon,
  FunnelIcon,
  InboxIcon,
  RefreshCwIcon,
  SearchIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { AccessDeniedState } from '@/components/app-shell'
import {
  FilterDialog,
  formatSortParamValue,
  ListPageLayout,
  ListTable,
  type ListTableColumnDef,
  parseSortParamValue,
} from '@/components/list-page'
import { Button, IconButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { authSession, useAuthSession } from '@/features/auth'
import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'
import {
  type ListSearchCommitReason,
  useListSearchInput,
} from '@/hooks/use-list-search-input'
import { trimToUndefined } from '@/lib/utils'
import {
  createColumnHelper,
  DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS,
} from '@/lib/tanstack-table'
import { formatGmt7Timestamp } from '@/lib/format-gmt7-timestamp'
import {
  isForbiddenApiError,
  isUnauthorizedApiError,
} from '@/lib/observability-problem'

import {
  countActiveInstanceFilters,
  normalizeSelectedRunStatuses,
  parseStartTimeRangeValue,
  toInstancesFilterFormValues,
  toInstancesQueryParams,
} from '../api/instances.adapter'
import {
  resetMonitoringInstancesPageCache,
  useMonitoringInstanceFilterApplyExecutor,
  useMonitoringInstancesQuery,
} from '../api/instances.queries'
import { JobRunStatusBadge } from '../components/job-run-status-badge'
import {
  INSTANCE_SORTABLE_FIELDS,
  JOB_RUN_STATUS_VALUES,
  type InstancesSearchParams,
} from '../lib/instances-search.schema'
import { resolveMonitoringFilterApplyErrors } from '../lib/instances-error'
import type {
  InstancesFilterFormValues,
  ObservabilityInstance,
} from '../types/domain.type'

export interface InstancesSearchNavigationOptions {
  replace?: boolean
}

export interface InstancesPageProps {
  search: InstancesSearchParams
  onSearchChange: (
    updater: (prev: InstancesSearchParams) => InstancesSearchParams,
    options?: InstancesSearchNavigationOptions,
  ) => void
  searchSyncKey?: string | number
}

const INITIAL_SKELETON_ROW_COUNT = 6

const columnHelper = createColumnHelper<ObservabilityInstance>()

function TruncatedTooltipText({
  text,
  maxWidthClass,
}: Readonly<{
  text: string
  maxWidthClass: string
}>) {
  return (
    <Tooltip>
      <TooltipTrigger
        className={`focus-visible:ring-ring block cursor-text truncate rounded-xs text-left outline-none focus-visible:ring-2 ${maxWidthClass}`}
      >
        {text}
      </TooltipTrigger>
      <TooltipContent className="max-w-md break-all">{text}</TooltipContent>
    </Tooltip>
  )
}

function StartTimeCell({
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

function RunningTypeCell({
  triggerType,
}: Readonly<{ triggerType: 'scheduled' | 'manual' }>) {
  const { t } = useTranslation()
  return (
    <span>
      {triggerType === 'scheduled'
        ? t('monitoring.instances.page.runningType.scheduled')
        : t('monitoring.instances.page.runningType.manual')}
    </span>
  )
}

function TriggeringUserCell({ display }: Readonly<{ display: string }>) {
  if (display === '-' || display === '—') {
    return <span className="text-muted-foreground">{display}</span>
  }
  return <TruncatedTooltipText text={display} maxWidthClass="max-w-[160px]" />
}

function DurationCell({ duration }: Readonly<{ duration: string }>) {
  return <span className="block text-right tabular-nums">{duration}</span>
}

function JobVersionCell({ version }: Readonly<{ version: string }>) {
  return <span>{version}</span>
}

function buildInstancesColumns({
  t,
  locale,
}: Readonly<{
  t: ReturnType<typeof useTranslation>['t']
  locale: string
}>): ListTableColumnDef<ObservabilityInstance>[] {
  return [
    columnHelper.accessor('airflowRunId', {
      id: 'airflowRunId',
      header: t('monitoring.instances.page.columns.instanceId'),
      enableSorting: true,
      cell: (info) => (
        <TruncatedTooltipText
          text={info.getValue()}
          maxWidthClass="max-w-[340px]"
        />
      ),
    }),
    columnHelper.accessor('runStatus', {
      id: 'runStatus',
      header: t('monitoring.instances.page.columns.status'),
      enableSorting: true,
      cell: (info) => <JobRunStatusBadge status={info.getValue()} />,
    }),
    columnHelper.accessor('jobName', {
      id: 'jobName',
      header: t('monitoring.instances.page.columns.jobName'),
      enableSorting: true,
      cell: (info) => (
        <TruncatedTooltipText
          text={info.getValue()}
          maxWidthClass="max-w-[300px]"
        />
      ),
    }),
    columnHelper.accessor('triggerType', {
      id: 'triggerType',
      header: t('monitoring.instances.page.columns.runningType'),
      enableSorting: false,
      cell: (info) => <RunningTypeCell triggerType={info.getValue()} />,
    }),
    columnHelper.accessor('triggeringUserDisplay', {
      id: 'triggeringUserName',
      header: t('monitoring.instances.page.columns.triggeringUser'),
      enableSorting: false,
      cell: (info) => <TriggeringUserCell display={info.getValue()} />,
    }),
    columnHelper.accessor('startedAt', {
      id: 'startedAt',
      header: t('monitoring.instances.page.columns.startTime'),
      enableSorting: true,
      cell: (info) => (
        <StartTimeCell isoValue={info.getValue()} locale={locale} />
      ),
    }),
    columnHelper.accessor('durationSeconds', {
      id: 'durationSeconds',
      header: t('monitoring.instances.page.columns.duration'),
      enableSorting: true,
      cell: (info) => (
        <DurationCell duration={info.row.original.durationDisplay} />
      ),
    }),
    columnHelper.accessor('jobVersionDisplay', {
      id: 'jobVersion',
      header: t('monitoring.instances.page.columns.jobVersion'),
      enableSorting: false,
      cell: (info) => <JobVersionCell version={info.getValue()} />,
    }),
  ]
}

export function InstancesPage({
  search,
  onSearchChange,
  searchSyncKey,
}: Readonly<InstancesPageProps>) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const queryParams = useMemo(() => toInstancesQueryParams(search), [search])

  const applyContextKey = useMemo(
    () =>
      JSON.stringify({
        queryParams,
        searchSyncKey: searchSyncKey ?? null,
      }),
    [queryParams, searchSyncKey],
  )

  const instancesQuery = useMonitoringInstancesQuery(queryParams)
  const { isApplying, executeApply, cancelPendingApply } =
    useMonitoringInstanceFilterApplyExecutor({ contextKey: applyContextKey })

  const [forbiddenApplyState, setForbiddenApplyState] = useState<{
    sessionEpoch: number
    contextKey: string
  } | null>(null)

  const isUnauthorized = isUnauthorizedApiError(instancesQuery.error)
  const isApplyForbidden =
    forbiddenApplyState?.sessionEpoch === sessionEpoch &&
    forbiddenApplyState.contextKey === applyContextKey
  const isForbidden =
    isForbiddenApiError(instancesQuery.error) || isApplyForbidden

  useEffect(() => {
    if (isUnauthorized) {
      authSession.expire()
    }
  }, [isUnauthorized])

  const serverTotalPages = instancesQuery.data?.pageMeta.totalPages
  useEffect(() => {
    if (
      isForbidden ||
      instancesQuery.isFetching ||
      instancesQuery.isPlaceholderData ||
      serverTotalPages === undefined
    ) {
      return
    }

    let targetPage: number | null = null
    if (serverTotalPages > 0 && search.page > serverTotalPages) {
      targetPage = serverTotalPages
    } else if (serverTotalPages === 0 && search.page > 1) {
      targetPage = 1
    }

    if (targetPage === null) {
      return
    }

    resetMonitoringInstancesPageCache(
      queryClient,
      toInstancesQueryParams({ ...search, page: targetPage }),
      sessionEpoch,
    )
    onSearchChange(
      (prev) => ({
        ...prev,
        page: targetPage,
      }),
      { replace: true },
    )
  }, [
    isForbidden,
    instancesQuery.isFetching,
    instancesQuery.isPlaceholderData,
    onSearchChange,
    queryClient,
    search,
    serverTotalPages,
    sessionEpoch,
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
      Extract<keyof InstancesFilterFormValues, string>
    >[]
  >(
    () => [
      {
        key: 'jobNameContains',
        label: t('monitoring.instances.filter.jobNameLabel'),
        type: 'text',
        placeholder: t('monitoring.instances.filter.jobNamePlaceholder'),
      },
      {
        key: 'runStatus',
        label: t('monitoring.instances.filter.statusLabel'),
        type: 'multi-select',
        placeholder: t('monitoring.instances.filter.statusPlaceholder'),
        emptyText: t('monitoring.instances.filter.statusEmpty'),
        options: [
          {
            label: t('monitoring.jobs.page.runStatus.queued'),
            value: 'queued',
          },
          {
            label: t('monitoring.jobs.page.runStatus.running'),
            value: 'running',
          },
          {
            label: t('monitoring.jobs.page.runStatus.failed'),
            value: 'failed',
          },
          {
            label: t('monitoring.jobs.page.runStatus.success'),
            value: 'success',
          },
        ],
      },
      {
        key: 'triggeringUserNameContains',
        label: t('monitoring.instances.filter.triggeringUserLabel'),
        type: 'text',
        placeholder: t('monitoring.instances.filter.triggeringUserPlaceholder'),
      },
      {
        key: 'startTimeRange',
        label: t('monitoring.instances.filter.startTimeLabel'),
        type: 'date-time-range',
        placeholder: t('monitoring.instances.filter.startTimePlaceholder'),
        invalidRangeMessage: t(
          'monitoring.instances.filter.validation.invalidDateRange',
        ),
      },
    ],
    [t],
  )

  const defaultFilterValues = useMemo<InstancesFilterFormValues>(
    () => ({
      jobNameContains: undefined,
      runStatus: [...JOB_RUN_STATUS_VALUES],
      triggeringUserNameContains: undefined,
      startTimeRange: undefined,
    }),
    [],
  )

  const appliedFilterValues = useMemo(
    () => toInstancesFilterFormValues(search),
    [search],
  )

  const validateFilterDraft = useCallback(
    (draft: InstancesFilterFormValues) => {
      if (!draft.runStatus || draft.runStatus.length === 0) {
        return {
          runStatus: t(
            'monitoring.instances.filter.validation.runStatusRequired',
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
    async (draft: InstancesFilterFormValues) => {
      const normalizedJobName = trimToUndefined(draft.jobNameContains)
      const normalizedTriggeringUser = trimToUndefined(
        draft.triggeringUserNameContains,
      )
      const normalizedStatuses = normalizeSelectedRunStatuses(draft.runStatus)
      const parsedRange = parseStartTimeRangeValue(draft.startTimeRange)

      const nextSearch: InstancesSearchParams = {
        page: 1,
        pageSize: search.pageSize,
        q: search.q,
        jobNameContains: normalizedJobName,
        runStatus: normalizedStatuses,
        triggeringUserNameContains: normalizedTriggeringUser,
        startedAtStart: parsedRange.startMs,
        startedAtEnd: parsedRange.endMs,
        sort: search.sort,
      }

      const nextQueryParams = toInstancesQueryParams(nextSearch)
      const submitContextKey = latestContextKeyRef.current
      const submitSessionEpoch = latestSessionEpochRef.current

      try {
        const result = await executeApply(nextQueryParams, submitContextKey)
        if (result.status === 'aborted') {
          return false
        }
        onSearchChange(() => nextSearch)
        toast.success(t('monitoring.instances.filter.toast.title'), {
          description: t('monitoring.instances.filter.toast.description'),
          position: 'top-center',
        })
        return true
      } catch (error) {
        if (
          submitContextKey !== latestContextKeyRef.current ||
          submitSessionEpoch !== authSession.getEpoch()
        ) {
          return false
        }
        if (isUnauthorizedApiError(error)) {
          authSession.expire()
          return false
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
    [executeApply, onSearchChange, search.pageSize, search.q, search.sort, t],
  )

  const handleApplyError = useCallback(
    (error: unknown) => {
      const resolved = resolveMonitoringFilterApplyErrors(
        error,
        t('monitoring.instances.filter.applyError'),
        (entry) => {
          if (
            entry.field === 'startedAtStart' ||
            entry.field === 'startedAtEnd'
          ) {
            return t('monitoring.instances.filter.validation.invalidDateRange')
          }
          if (entry.field === 'runStatus') {
            return t('monitoring.instances.filter.validation.runStatusRequired')
          }
          if (
            entry.field === 'jobNameContains' ||
            entry.field === 'triggeringUserNameContains'
          ) {
            return t('monitoring.instances.filter.validation.invalidField')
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

  const filterController = useConfiguredFilters<InstancesFilterFormValues>({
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
    searchSyncKey: searchSyncKey ?? null,
  })

  useEffect(() => {
    if (!filterDialogOpen) {
      cancelPendingApply()
    }
  }, [cancelPendingApply, filterDialogOpen])

  useEffect(() => {
    const prev = prevContextForDialogRef.current
    const currentSyncKey = searchSyncKey ?? null
    const contextChanged = prev.applyContextKey !== applyContextKey
    const sessionChanged = prev.sessionEpoch !== sessionEpoch
    const historyChanged = prev.searchSyncKey !== currentSyncKey
    if (!contextChanged && !sessionChanged && !historyChanged) {
      return
    }
    prevContextForDialogRef.current = {
      applyContextKey,
      sessionEpoch,
      searchSyncKey: currentSyncKey,
    }
    if (sessionChanged || historyChanged) {
      if (filterDialogOpen || filterDialogApplying) {
        cancelPendingApply()
        cancelFilterDialog()
      }
      return
    }
    if (contextChanged && filterDialogApplying) {
      cancelPendingApply()
    }
  }, [
    applyContextKey,
    cancelFilterDialog,
    cancelPendingApply,
    filterDialogApplying,
    filterDialogOpen,
    searchSyncKey,
    sessionEpoch,
  ])

  const activeFilterCount = countActiveInstanceFilters(search)
  const hasActiveSearchOrFilter =
    Boolean(search.q?.trim()) || activeFilterCount > 0

  const handleResetAllFilters = useCallback(() => {
    searchInput.resetDraft()
    onSearchChange((prev) => ({
      page: 1,
      pageSize: prev.pageSize,
      q: undefined,
      jobNameContains: undefined,
      runStatus: undefined,
      triggeringUserNameContains: undefined,
      startedAtStart: undefined,
      startedAtEnd: undefined,
      sort: prev.sort,
    }))
  }, [onSearchChange, searchInput])

  const columns = useMemo(
    () => buildInstancesColumns({ t, locale: i18n.language }),
    [i18n.language, t],
  )

  if (isForbidden) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }

  const items = instancesQuery.data?.items ?? []
  const totalCount = instancesQuery.data?.pageMeta.totalElements ?? 0
  const isInitialLoading = instancesQuery.isLoading && items.length === 0
  const isBusy = isInitialLoading || instancesQuery.isFetching || isUnauthorized
  const currentSortModel = parseSortParamValue(
    search.sort,
    INSTANCE_SORTABLE_FIELDS,
  )

  const emptyStateConfig = hasActiveSearchOrFilter
    ? {
        icon: <SearchIcon aria-hidden="true" />,
        title: t('monitoring.instances.page.empty.filteredTitle'),
        description: t('monitoring.instances.page.empty.filteredDescription'),
        action: (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleResetAllFilters}
          >
            {t('monitoring.instances.page.empty.resetFilters')}
          </Button>
        ),
      }
    : {
        icon: <InboxIcon aria-hidden="true" />,
        title: t('monitoring.instances.page.empty.title'),
        description: t('monitoring.instances.page.empty.description'),
      }

  const disablePagination =
    isBusy || Boolean(instancesQuery.error) || items.length === 0

  return (
    <TooltipProvider>
      <ListPageLayout
        title={
          <div className="flex items-center gap-1">
            <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
              {t('monitoring.instances.page.title')}
            </h1>
            <IconButton
              type="button"
              variant="outline"
              size="icon-mini"
              aria-label={t('monitoring.instances.page.refreshLabel')}
              disabled={isBusy}
              onClick={() => void instancesQuery.refetch()}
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
            aria-label={t('monitoring.instances.page.searchLabel')}
            placeholder={t('monitoring.instances.page.searchPlaceholder')}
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
            disabled={isBusy}
            startIcon={<FunnelIcon aria-hidden="true" className="size-4" />}
            onClick={filterController.openDialog}
            className="bg-background"
          >
            {activeFilterCount > 0
              ? t('monitoring.instances.page.filterButtonActive', {
                  count: activeFilterCount,
                })
              : t('monitoring.instances.page.filterButton')}
          </Button>
        }
      >
        <ListTable
          columns={columns}
          data={isUnauthorized ? [] : items}
          getRowId={(row) => row.id}
          page={search.page}
          pageSize={search.pageSize}
          totalCount={totalCount}
          pageSizeOptions={[...DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS]}
          rowsPerPageLabel={t('monitoring.instances.page.rowsPerPage')}
          previousPageLabel={t('monitoring.instances.page.previousPage')}
          nextPageLabel={t('monitoring.instances.page.nextPage')}
          pageLabel={(targetPage) =>
            t('monitoring.instances.page.pageLabel', { page: targetPage })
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
              sort: formatSortParamValue(nextSort),
              page: 1,
            }))
          }}
          isLoading={isInitialLoading || isUnauthorized}
          isFetching={instancesQuery.isFetching}
          isPlaceholderData={instancesQuery.isPlaceholderData}
          skeletonRowCount={INITIAL_SKELETON_ROW_COUNT}
          error={isUnauthorized ? null : instancesQuery.error}
          errorDisplayVariant="empty"
          errorState={{
            icon: <CircleAlertIcon aria-hidden="true" />,
            title: t('monitoring.instances.page.error.title'),
            description: t('monitoring.instances.page.error.description'),
            actionLabel: t('monitoring.instances.page.error.tryAgain'),
          }}
          onRetry={() => {
            void instancesQuery.refetch()
          }}
          emptyVariant="brand"
          emptyState={emptyStateConfig}
          disablePagination={disablePagination}
          tableContainerClassName="bg-background"
        />
      </ListPageLayout>

      <FilterDialog
        fields={filterFields}
        controller={filterController}
        title={t('monitoring.instances.filter.title')}
        description={t('monitoring.instances.filter.description')}
        applyText={t('monitoring.instances.filter.apply')}
        applyPendingText={
          isApplying ? t('monitoring.instances.filter.applying') : undefined
        }
        resetText={t('monitoring.instances.filter.reset')}
        disableApplyWhenClean
        disableApplyWhenInvalid
        confirmOnDirtyDismiss
        discardDialog={{
          title: t('monitoring.instances.filter.discardTitle'),
          keepEditingText: t('monitoring.instances.filter.keepEditing'),
          discardText: t('monitoring.instances.filter.discard'),
        }}
      />
    </TooltipProvider>
  )
}

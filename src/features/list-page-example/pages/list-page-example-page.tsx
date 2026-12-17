import {
  EyeIcon,
  FunnelIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
  UserXIcon,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import type { DateRange } from 'react-day-picker'

import {
  createListActionsColumn,
  FilterDialog,
  formatDateToIsoDate,
  formatSortParamValue,
  ListDateControl,
  ListPageLayout,
  ListTable,
  parseIsoDateToDate,
  parseSortParamValue,
} from '@/components/list-page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'
import {
  type ListSearchCommitReason,
  useListSearchInput,
} from '@/hooks/use-list-search-input'
import { createColumnHelper } from '@/lib/tanstack-table'

import {
  EXAMPLE_LOGIN_METHOD_OPTIONS,
  EXAMPLE_ROLE_OPTIONS,
  EXAMPLE_SORTABLE_FIELDS,
} from '../api/list-page-example.api'
import { useExampleUsersQuery } from '../api/list-page-example.queries'
import type {
  ExampleFilterValues,
  ExampleLoginMethod,
  ExampleSimulationMode,
  ExampleUserRecord,
  ExampleUserRole,
} from '../types/domain.type'

export interface ExampleRouteSearchState {
  page: number
  pageSize: number
  q?: string
  sort?: string
  roles?: ExampleUserRole[]
  loginMethods?: ExampleLoginMethod[]
  activeOnly?: boolean
  date?: string
  dateFrom?: string
  dateTo?: string
  simulation?: ExampleSimulationMode
}

export interface ListSearchNavigationOptions {
  replace?: boolean
}

export interface ListPageExamplePageProps {
  search: ExampleRouteSearchState
  onSearchChange: (
    updater: (prev: ExampleRouteSearchState) => ExampleRouteSearchState,
    options?: ListSearchNavigationOptions,
  ) => void
  /** Optional delay override used in deterministic tests. */
  queryDelayMs?: number
}

const columnHelper = createColumnHelper<ExampleUserRecord>()

const FILTER_FIELDS: readonly ListFilterFieldConfig<
  keyof ExampleFilterValues
>[] = [
  {
    key: 'roles',
    label: 'Role',
    type: 'multi-select',
    placeholder: 'Choose or search ...',
    showChips: true,
    options: EXAMPLE_ROLE_OPTIONS,
  },
  {
    key: 'loginMethods',
    label: 'Login Method',
    type: 'checkbox-group',
    options: EXAMPLE_LOGIN_METHOD_OPTIONS,
  },
  {
    key: 'activeOnly',
    label: 'Status',
    type: 'switch',
    switchLabel: 'Active users only',
  },
]

function formatLastLogin(isoValue: string | null): string {
  if (!isoValue) return 'Never'
  const date = new Date(isoValue)
  if (Number.isNaN(date.getTime())) return 'Never'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(date)
}

function renderExampleLoginCell({
  getValue,
}: {
  getValue: () => ExampleLoginMethod
}) {
  return (
    <Badge variant="outline" className="tracking-[0.0042em]">
      {getValue()}
    </Badge>
  )
}

function renderExampleStatusCell({
  getValue,
}: {
  getValue: () => ExampleUserRecord['status']
}) {
  const status = getValue()
  return (
    <Badge
      variant={status === 'ACTIVE' ? 'success' : 'outline'}
      className="tracking-[0.0042em]"
    >
      {status}
    </Badge>
  )
}

/**
 * Development-only reference implementation demonstrating the reusable list-page foundation.
 */
export function ListPageExamplePage({
  search,
  onSearchChange,
  queryDelayMs,
}: Readonly<ListPageExamplePageProps>) {
  const [datePickerMode, setDatePickerMode] = useState<'range' | 'single'>(
    search.date ? 'single' : 'range',
  )
  const [lastLocalAction, setLastLocalAction] = useState<string | null>(null)

  const simulation: ExampleSimulationMode = search.simulation ?? 'normal'

  const query = useExampleUsersQuery(
    {
      page: search.page,
      pageSize: search.pageSize,
      q: search.q,
      sort: search.sort,
      roles: search.roles,
      loginMethods: search.loginMethods,
      activeOnly: search.activeOnly,
      date: search.date,
      dateFrom: search.dateFrom,
      dateTo: search.dateTo,
      simulation,
    },
    queryDelayMs !== undefined ? { delayMs: queryDelayMs } : undefined,
  )

  const handleSearchCommit = useCallback(
    (nextQuery: string, reason: ListSearchCommitReason = 'debounce') => {
      const trimmed = nextQuery.trim()
      onSearchChange(
        (prev) => ({
          ...prev,
          q: trimmed || undefined,
          page: 1,
        }),
        reason === 'debounce' ? { replace: true } : undefined,
      )
    },
    [onSearchChange],
  )

  const searchSyncKey = useMemo(() => JSON.stringify(search), [search])

  const searchInput = useListSearchInput({
    value: search.q ?? '',
    syncKey: searchSyncKey,
    onCommit: handleSearchCommit,
  })

  const appliedFilters = useMemo<ExampleFilterValues>(
    () => ({
      roles: search.roles,
      loginMethods: search.loginMethods,
      activeOnly: search.activeOnly,
    }),
    [search.roles, search.loginMethods, search.activeOnly],
  )

  const handleApplyFilters = useCallback(
    (nextFilters: ExampleFilterValues) => {
      onSearchChange((prev) => ({
        ...prev,
        roles: nextFilters.roles,
        loginMethods: nextFilters.loginMethods,
        activeOnly: nextFilters.activeOnly,
        page: 1,
      }))
    },
    [onSearchChange],
  )

  const filterController = useConfiguredFilters<ExampleFilterValues>({
    fields: FILTER_FIELDS,
    appliedValues: appliedFilters,
    onApply: handleApplyFilters,
  })

  const sortModel = useMemo(
    () => parseSortParamValue(search.sort, EXAMPLE_SORTABLE_FIELDS),
    [search.sort],
  )

  const singleDateValue = useMemo(
    () => parseIsoDateToDate(search.date),
    [search.date],
  )

  const dateRangeValue = useMemo<DateRange | undefined>(() => {
    const from = parseIsoDateToDate(search.dateFrom)
    const to = parseIsoDateToDate(search.dateTo)
    if (!from && !to) return undefined
    return { from, to }
  }, [search.dateFrom, search.dateTo])

  const columns = useMemo(
    () => [
      columnHelper.accessor('fullName', {
        header: 'Full Name',
        enableSorting: true,
      }),
      columnHelper.accessor('username', {
        header: 'Username',
        enableSorting: true,
      }),
      columnHelper.accessor('role', {
        header: 'Role',
        enableSorting: true,
      }),
      columnHelper.accessor('loginMethod', {
        header: 'Login',
        enableSorting: false,
        cell: renderExampleLoginCell,
      }),
      columnHelper.accessor('email', {
        header: 'Email',
        enableSorting: false,
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        enableSorting: true,
        cell: renderExampleStatusCell,
      }),
      columnHelper.accessor('lastLoginAt', {
        header: 'Last Login',
        enableSorting: true,
        cell: ({ getValue }) => formatLastLogin(getValue()),
      }),
      createListActionsColumn<ExampleUserRecord>({
        getTriggerLabel: (record) => `Actions for ${record.fullName}`,
        items: [
          {
            id: 'view',
            label: 'View Detail',
            icon: <EyeIcon aria-hidden="true" />,
            onSelect: (record) =>
              setLastLocalAction(`View Detail: ${record.fullName}`),
          },
          {
            id: 'edit',
            label: 'Edit',
            icon: <PencilIcon aria-hidden="true" />,
            onSelect: (record) =>
              setLastLocalAction(`Edit: ${record.fullName}`),
          },
          {
            id: 'deactivate',
            label: 'Deactivate',
            icon: <UserXIcon aria-hidden="true" />,
            disabled: (record) => record.status === 'PENDING',
            onSelect: (record) =>
              setLastLocalAction(`Deactivate: ${record.fullName}`),
          },
          {
            id: 'delete',
            label: 'Delete',
            variant: 'destructive',
            separatorBefore: true,
            icon: <Trash2Icon aria-hidden="true" />,
            onSelect: (record) =>
              setLastLocalAction(`Delete: ${record.fullName}`),
          },
        ],
      }),
    ],
    [],
  )

  const handleSimulationChange = (nextMode: ExampleSimulationMode) => {
    onSearchChange((prev) => ({
      ...prev,
      simulation: nextMode === 'normal' ? undefined : nextMode,
      page: 1,
    }))
  }

  const handleToggleDateMode = (mode: 'range' | 'single') => {
    setDatePickerMode(mode)
    onSearchChange((prev) => ({
      ...prev,
      date: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      page: 1,
    }))
  }

  const data = query.data?.items ?? []
  const totalCount = query.data?.totalCount ?? 0
  const hasActiveCriteria =
    Boolean(search.q) ||
    (search.roles?.length ?? 0) > 0 ||
    (search.loginMethods?.length ?? 0) > 0 ||
    Boolean(search.activeOnly) ||
    Boolean(search.date) ||
    Boolean(search.dateFrom) ||
    Boolean(search.dateTo)

  const emptyStateConfig = useMemo(() => {
    const resetAction = (
      <Button
        type="button"
        variant="outline"
        size="small"
        onClick={() => {
          searchInput.cancelPending()
          onSearchChange(() => ({
            page: 1,
            pageSize: search.pageSize,
          }))
        }}
      >
        {simulation === 'empty' ? 'Back to normal view' : 'Clear all filters'}
      </Button>
    )

    if (simulation === 'empty') {
      return {
        title: 'No users to display',
        description:
          'Empty simulation mode is active. Return to normal view to display sample users.',
        action: resetAction,
      }
    }

    if (hasActiveCriteria) {
      return {
        title: 'No matching users',
        description:
          'Try adjusting or clearing your search, role filter, or date range.',
        action: resetAction,
      }
    }

    return {
      title: 'No users found',
      description: 'There are currently no user records to display.',
    }
  }, [
    simulation,
    hasActiveCriteria,
    searchInput,
    onSearchChange,
    search.pageSize,
  ])

  return (
    <div className="space-y-4">
      <ListPageLayout
        title="Users"
        description="Development-only mock list-page example (local synthetic data)."
        dateControl={
          datePickerMode === 'single' ? (
            <ListDateControl
              mode="single"
              ariaLabel="Filter by last login date"
              placeholder="Last login date"
              value={singleDateValue}
              onChange={(date) => {
                onSearchChange((prev) => ({
                  ...prev,
                  date: formatDateToIsoDate(date),
                  dateFrom: undefined,
                  dateTo: undefined,
                  page: 1,
                }))
              }}
            />
          ) : (
            <ListDateControl
              mode="range"
              ariaLabel="Filter by last login date range"
              placeholder="Last login range"
              value={dateRangeValue}
              onChange={(range) => {
                onSearchChange((prev) => ({
                  ...prev,
                  date: undefined,
                  dateFrom: formatDateToIsoDate(range?.from),
                  dateTo: formatDateToIsoDate(range?.to),
                  page: 1,
                }))
              }}
            />
          )
        }
        search={
          <Input
            size="small"
            fullWidth={false}
            placeholder="Search"
            aria-label="Search users"
            startIcon={<SearchIcon aria-hidden="true" />}
            clearable
            onClear={searchInput.clear}
            className="w-full sm:w-60"
            {...searchInput.inputProps}
          />
        }
        filter={
          <Button
            type="button"
            variant="outline"
            size="small"
            startIcon={<FunnelIcon aria-hidden="true" />}
            onClick={filterController.openDialog}
          >
            <span>Filter</span>
            {filterController.activeCount > 0 && (
              <Badge variant="primary" className="px-1.5 tracking-[0.0042em]">
                {filterController.activeCount}
              </Badge>
            )}
          </Button>
        }
        actions={
          <Button
            type="button"
            variant="primary"
            size="small"
            startIcon={<PlusIcon aria-hidden="true" />}
            onClick={() =>
              setLastLocalAction(
                'Primary action clicked: Add User (local demo)',
              )
            }
          >
            Add User
          </Button>
        }
        toolbarExtras={
          <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground font-medium">
                Dev Simulation:
              </span>
              {(['normal', 'slow', 'empty', 'error'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="mini"
                  variant={simulation === mode ? 'primary' : 'outline'}
                  onClick={() => handleSimulationChange(mode)}
                >
                  {mode}
                </Button>
              ))}
              <span className="text-border">|</span>
              <span className="text-muted-foreground font-medium">
                Date Control:
              </span>
              {(['range', 'single'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="mini"
                  variant={datePickerMode === mode ? 'secondary' : 'outline'}
                  onClick={() => handleToggleDateMode(mode)}
                >
                  {mode}
                </Button>
              ))}
              <Button
                type="button"
                size="mini"
                variant="tertiary"
                startIcon={<RefreshCwIcon aria-hidden="true" />}
                onClick={() => {
                  void query.refetch()
                }}
              >
                Refetch
              </Button>
            </div>

            {lastLocalAction && (
              <output
                aria-live="polite"
                className="block text-data-foreground font-medium"
              >
                {lastLocalAction}
              </output>
            )}
          </div>
        }
      >
        <ListTable
          columns={columns}
          data={data}
          getRowId={(row) => row.id}
          page={search.page}
          pageSize={search.pageSize}
          totalCount={totalCount}
          pageSizeOptions={[10, 25, 50]}
          onPaginationChange={({ page, pageSize }) => {
            onSearchChange((prev) => ({
              ...prev,
              page,
              pageSize,
            }))
          }}
          sort={sortModel}
          onSortChange={(nextSort) => {
            onSearchChange((prev) => ({
              ...prev,
              sort: formatSortParamValue(nextSort),
              page: 1,
            }))
          }}
          isLoading={query.isLoading}
          isFetching={query.isFetching}
          isPlaceholderData={query.isPlaceholderData}
          error={query.error}
          onRetry={() => {
            void query.refetch()
          }}
          onRowClick={(row) =>
            setLastLocalAction(`Row clicked: ${row.fullName}`)
          }
          emptyState={emptyStateConfig}
        />
      </ListPageLayout>

      <FilterDialog fields={FILTER_FIELDS} controller={filterController} />
    </div>
  )
}

import {
  AlertCircleIcon,
  EyeIcon,
  FunnelIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UsersIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  createListActionsColumn,
  FilterDialog,
  ListPageLayout,
  ListTable,
} from '@/components/list-page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCan } from '@/features/auth'
import {
  type ListFilterFieldConfig,
  useConfiguredFilters,
} from '@/hooks/use-configured-filters'
import {
  type ListSearchCommitReason,
  useListSearchInput,
} from '@/hooks/use-list-search-input'
import { formatTimestamp } from '@/lib/format-timestamp'
import { createColumnHelper } from '@/lib/tanstack-table'
import { useRoleFiltersQuery, useRolesListQuery } from '../api/roles.queries'
import { DeleteRoleDialog } from '../components/delete-role-dialog'
import { RoleDetailDrawer } from '../components/role-detail-drawer'
import { RoleStatusBadge } from '../components/role-status-badge'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import type { RoleSummary } from '../types/domain.type'

export interface RolesRouteSearchState {
  page: number
  pageSize: number
  q?: string
  status?: 'ACTIVE' | 'INACTIVE'
}

export interface RolesSearchNavigationOptions {
  replace?: boolean
}

export interface RolesPageProps {
  search: RolesRouteSearchState
  onSearchChange: (
    updater: (prev: RolesRouteSearchState) => RolesRouteSearchState,
    options?: RolesSearchNavigationOptions,
  ) => void
  onAddRole?: () => void
  onEditRole?: (role: RoleSummary) => void
}

interface RoleFilterValues {
  status?: string
  [key: string]: string | string[] | boolean | undefined
}

const columnHelper = createColumnHelper<RoleSummary>()

function RoleNameCell({ getValue }: Readonly<{ getValue: () => string }>) {
  return <span className="text-foreground font-medium">{getValue()}</span>
}

function RoleDescriptionCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  const { t } = useTranslation()
  const value = getValue()
  if (value) {
    return (
      <span className="text-muted-foreground block max-w-[18rem] truncate">
        {value}
      </span>
    )
  }
  return (
    <span className="text-muted-foreground">
      {t('roles.common.notAvailable')}
    </span>
  )
}

function RoleFeatureCountCell({
  getValue,
}: Readonly<{ getValue: () => number }>) {
  return (
    <Badge
      variant="outline"
      roundness="round"
      startIcon={<LockIcon aria-hidden="true" />}
      className="tracking-[0.0042em]"
    >
      {getValue()}
    </Badge>
  )
}

function RoleUserCountCell({ getValue }: Readonly<{ getValue: () => number }>) {
  return (
    <Badge
      variant="outline"
      roundness="round"
      startIcon={<UsersIcon aria-hidden="true" />}
      className="tracking-[0.0042em]"
    >
      {getValue()}
    </Badge>
  )
}

function RoleStatusCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  return <RoleStatusBadge status={getValue()} />
}

function RoleUpdatedAtCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  const { i18n } = useTranslation()
  return formatTimestamp(getValue(), 'table', i18n.language)
}

export function RolesPage({
  search,
  onSearchChange,
  onAddRole,
  onEditRole,
}: Readonly<RolesPageProps>) {
  const { t } = useTranslation()
  const canCreateRole = useCan('roles.create')
  const canUpdateRole = useCan('roles.update')
  const canDeleteRole = useCan('roles.delete')
  const [selectedRole, setSelectedRole] = useState<{
    id: string
    triggerLabel: string
  } | null>(null)
  const [roleToDelete, setRoleToDelete] = useState<Pick<
    RoleSummary,
    'id' | 'name'
  > | null>(null)

  const rolesQuery = useRolesListQuery({
    page: search.page,
    pageSize: search.pageSize,
    q: search.q,
    status: search.status,
  })
  const filtersQuery = useRoleFiltersQuery()

  const openRoleDetail = useCallback(
    (record: RoleSummary) => {
      setSelectedRole({
        id: record.id,
        triggerLabel: t('roles.page.actions.triggerLabel', {
          name: record.name,
        }),
      })
    },
    [t],
  )

  const closeRoleDetail = useCallback(() => {
    const triggerLabel = selectedRole?.triggerLabel
    setSelectedRole(null)
    if (!triggerLabel) return
    const escapedLabel = triggerLabel.replaceAll('"', String.raw`\"`)
    queueMicrotask(() => {
      const target = document.querySelector<HTMLElement>(
        `button[aria-label="${escapedLabel}"]`,
      )
      if (target?.isConnected) {
        target.focus()
      }
    })
  }, [selectedRole])

  const totalPages = rolesQuery.data?.pageMeta.totalPages
  useEffect(() => {
    if (
      !rolesQuery.isPlaceholderData &&
      typeof totalPages === 'number' &&
      totalPages > 0 &&
      search.page > totalPages
    ) {
      onSearchChange(
        (prev) => ({
          ...prev,
          page: totalPages,
        }),
        { replace: true },
      )
    }
  }, [onSearchChange, rolesQuery.isPlaceholderData, search.page, totalPages])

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

  const statusOptions = useMemo(
    () =>
      (filtersQuery.data?.statuses ?? []).map((status) => ({
        label: status,
        value: status,
      })),
    [filtersQuery.data],
  )

  const filterFields = useMemo<
    readonly ListFilterFieldConfig<Extract<keyof RoleFilterValues, string>>[]
  >(
    () => [
      {
        key: 'status',
        label: t('roles.page.filterStatusLabel'),
        type: 'select',
        searchable: false,
        allLabel: t('roles.page.filterAllStatus'),
        options: statusOptions,
      },
    ],
    [statusOptions, t],
  )

  const appliedFilters = useMemo<RoleFilterValues>(
    () => ({
      status: search.status,
    }),
    [search.status],
  )

  const handleApplyFilters = useCallback(
    (nextFilters: RoleFilterValues) => {
      const rawStatus =
        typeof nextFilters.status === 'string'
          ? nextFilters.status.trim().toUpperCase()
          : ''
      const nextStatus =
        rawStatus === 'ACTIVE' || rawStatus === 'INACTIVE'
          ? rawStatus
          : undefined

      onSearchChange((prev) => ({
        ...prev,
        status: nextStatus,
        page: 1,
      }))
    },
    [onSearchChange],
  )

  const filterController = useConfiguredFilters<RoleFilterValues>({
    fields: filterFields,
    appliedValues: appliedFilters,
    onApply: handleApplyFilters,
  })

  const columns = useMemo(
    () => [
      columnHelper.accessor('name', {
        header: t('roles.page.columns.roleName'),
        enableSorting: false,
        cell: RoleNameCell,
      }),
      columnHelper.accessor('description', {
        header: t('roles.page.columns.description'),
        enableSorting: false,
        cell: RoleDescriptionCell,
      }),
      columnHelper.accessor('featureCount', {
        header: t('roles.page.columns.featurePermissions'),
        enableSorting: false,
        cell: RoleFeatureCountCell,
      }),
      columnHelper.accessor('userCount', {
        header: t('roles.page.columns.assignedUsers'),
        enableSorting: false,
        cell: RoleUserCountCell,
      }),
      columnHelper.accessor('status', {
        header: t('roles.page.columns.status'),
        enableSorting: false,
        cell: RoleStatusCell,
      }),
      columnHelper.accessor('updatedAt', {
        header: t('roles.page.columns.lastModified'),
        enableSorting: false,
        cell: RoleUpdatedAtCell,
      }),
      createListActionsColumn<RoleSummary>({
        header: t('roles.page.columns.actions'),
        getTriggerLabel: (record) =>
          t('roles.page.actions.triggerLabel', { name: record.name }),
        items: [
          {
            id: 'view-detail',
            label: t('roles.page.actions.viewDetail'),
            icon: <EyeIcon aria-hidden="true" />,
            onSelect: (record) => openRoleDetail(record),
          },
          {
            id: 'edit',
            label: t('roles.page.actions.edit'),
            icon: <PencilIcon aria-hidden="true" />,
            hidden: !canUpdateRole || !onEditRole,
            onSelect: (record) => onEditRole?.(record),
          },
          {
            id: 'delete',
            label: t('roles.page.actions.delete'),
            icon: <Trash2Icon aria-hidden="true" />,
            variant: 'destructive',
            separatorBefore: true,
            hidden: !canDeleteRole,
            onSelect: (record) =>
              setRoleToDelete({ id: record.id, name: record.name }),
          },
        ],
      }),
    ],
    [canDeleteRole, canUpdateRole, onEditRole, openRoleDetail, t],
  )

  const items = rolesQuery.data?.items ?? []
  const totalCount = rolesQuery.data?.pageMeta.totalElements ?? 0
  const hasActiveCriteria = Boolean(search.q) || Boolean(search.status)
  const listErrorStatus = getApiErrorStatus(rolesQuery.error)
  const isListForbidden = listErrorStatus === 403 && !rolesQuery.isLoading

  const emptyStateConfig = useMemo(() => {
    if (hasActiveCriteria) {
      return {
        title: t('roles.page.empty.filteredTitle'),
        description: t('roles.page.empty.filteredDescription'),
        action: (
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
            {t('roles.page.empty.clearFilters')}
          </Button>
        ),
      }
    }

    return {
      title: t('roles.page.empty.title'),
      description: t('roles.page.empty.description'),
    }
  }, [hasActiveCriteria, onSearchChange, search.pageSize, searchInput, t])

  return (
    <div className="space-y-4">
      <ListPageLayout
        title={t('roles.page.title')}
        search={
          <Input
            size="small"
            fullWidth={false}
            placeholder={t('roles.page.searchPlaceholder')}
            aria-label={t('roles.page.searchLabel')}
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
            <span>{t('roles.page.filterButton')}</span>
            {filterController.activeCount > 0 && (
              <Badge variant="primary" className="px-1.5 tracking-[0.0042em]">
                {filterController.activeCount}
              </Badge>
            )}
          </Button>
        }
        actions={
          canCreateRole && onAddRole ? (
            <Button
              type="button"
              variant="primary"
              size="small"
              startIcon={<PlusIcon aria-hidden="true" />}
              onClick={onAddRole}
            >
              {t('roles.page.actions.addRole')}
            </Button>
          ) : undefined
        }
        toolbarExtras={
          filtersQuery.error ? (
            <div
              role="alert"
              className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <AlertCircleIcon
                  aria-hidden="true"
                  className="size-4 shrink-0"
                />
                <span>
                  {getApiErrorStatus(filtersQuery.error) === 403
                    ? t('roles.errors.forbiddenDescription')
                    : getSafeApiErrorMessage(
                        filtersQuery.error,
                        t('roles.page.filterDialogTitle'),
                      )}
                </span>
              </div>
              {getApiErrorStatus(filtersQuery.error) !== 403 && (
                <Button
                  type="button"
                  variant="outline"
                  size="mini"
                  onClick={() => {
                    void filtersQuery.refetch()
                  }}
                  startIcon={
                    <RefreshCwIcon aria-hidden="true" className="size-3" />
                  }
                >
                  {t('roles.common.retry')}
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {isListForbidden ? (
          <div
            role="alert"
            data-slot="roles-list-forbidden"
            className="border-error-border bg-error text-error-foreground flex flex-col items-center justify-center gap-2 rounded-lg border p-8 text-center"
          >
            <ShieldAlertIcon aria-hidden="true" className="size-8" />
            <p className="text-sm leading-5 font-semibold">
              {t('roles.errors.forbiddenTitle')}
            </p>
            <p className="text-xs leading-4 opacity-90">
              {t('roles.errors.forbiddenDescription')}
            </p>
          </div>
        ) : (
          <ListTable
            columns={columns}
            data={items}
            getRowId={(row) => row.id}
            page={search.page}
            pageSize={search.pageSize}
            totalCount={totalCount}
            pageSizeOptions={[10, 25, 50]}
            rowsPerPageLabel={t('roles.page.rowsPerPage')}
            onPaginationChange={({ page, pageSize }) => {
              onSearchChange((prev) => ({
                ...prev,
                page,
                pageSize,
              }))
            }}
            isLoading={rolesQuery.isLoading}
            isFetching={rolesQuery.isFetching}
            isPlaceholderData={rolesQuery.isPlaceholderData}
            error={
              rolesQuery.error
                ? getSafeApiErrorMessage(
                    rolesQuery.error,
                    t('roles.page.title'),
                  )
                : null
            }
            onRetry={() => {
              void rolesQuery.refetch()
            }}
            onRowClick={(row) => openRoleDetail(row)}
            emptyState={emptyStateConfig}
          />
        )}
      </ListPageLayout>

      <FilterDialog
        fields={filterFields}
        controller={filterController}
        title={t('roles.page.filterDialogTitle')}
        description={t('roles.page.filterDialogDescription')}
        applyText={t('roles.page.filterApply')}
        resetText={t('roles.page.filterReset')}
      />

      <RoleDetailDrawer
        roleId={selectedRole?.id ?? null}
        open={Boolean(selectedRole)}
        onOpenChange={(open) => {
          if (!open) {
            closeRoleDetail()
          }
        }}
        onReloadList={() => {
          closeRoleDetail()
          void rolesQuery.refetch()
        }}
      />

      <DeleteRoleDialog
        role={roleToDelete}
        open={Boolean(roleToDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setRoleToDelete(null)
          }
        }}
        onDeleted={(deletedId) => {
          if (selectedRole?.id === deletedId) {
            setSelectedRole(null)
          }
        }}
      />
    </div>
  )
}

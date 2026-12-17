import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircleIcon,
  EyeIcon,
  FunnelIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  createListActionsColumn,
  FilterDialog,
  formatSortParamValue,
  ListPageLayout,
  ListTable,
  parseSortParamValue,
} from '@/components/list-page'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuthProfile, useAuthSession, useCan } from '@/features/auth'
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
import {
  isOwnUserAccount,
  resolveUserStatusAction,
  toUserDetailModel,
} from '../api/users.adapter'
import { fetchUserDetail } from '../api/users.api'
import {
  useUserFiltersQuery,
  useUsersListQuery,
  usersKeys,
} from '../api/users.queries'
import {
  UserDeleteDialog,
  type UserDeleteDialogTarget,
} from '../components/user-delete-dialog'
import { UserDetailDrawer } from '../components/user-detail-drawer'
import { UserLoginBadge } from '../components/user-login-badge'
import {
  UserStatusDialog,
  type UserStatusDialogTarget,
} from '../components/user-status-dialog'
import { UserStatusBadge } from '../components/user-status-badge'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import {
  USER_SORTABLE_FIELDS,
  type UserSortableField,
  type UserSummary,
} from '../types/domain.type'

export interface UsersRouteSearchState {
  page: number
  pageSize: number
  q?: string
  role?: string
  status?: string
  sort?: string
}

export interface UsersSearchNavigationOptions {
  replace?: boolean
}

export interface UsersPageProps {
  search: UsersRouteSearchState
  onSearchChange: (
    updater: (prev: UsersRouteSearchState) => UsersRouteSearchState,
    options?: UsersSearchNavigationOptions,
  ) => void
  onAddUser?: () => void
  onEditUser?: (user: UserSummary) => void
  searchSyncKey?: string | number
}

interface UserFilterValues {
  role?: string
  status?: string
  [key: string]: string | string[] | boolean | undefined
}

const USER_PAGE_SIZE_OPTIONS = [10, 25, 50]
const columnHelper = createColumnHelper<UserSummary>()

function UserFullNameCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  const { t } = useTranslation()
  const value = getValue()
  if (value) {
    return <span className="text-foreground font-medium">{value}</span>
  }
  return (
    <span className="text-muted-foreground">
      {t('users.common.notAvailable')}
    </span>
  )
}

function UserNullableTextCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  const { t } = useTranslation()
  const value = getValue()
  if (value) {
    return <span className="text-foreground">{value}</span>
  }
  return (
    <span className="text-muted-foreground">
      {t('users.common.notAvailable')}
    </span>
  )
}

function UserLoginCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  return <UserLoginBadge loginMethod={getValue()} />
}

function UserStatusCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  return <UserStatusBadge status={getValue()} roundness="default" />
}

function UserLastLoginCell({
  getValue,
}: Readonly<{ getValue: () => string | null }>) {
  const { t, i18n } = useTranslation()
  return formatTimestamp(
    getValue(),
    'table',
    i18n.language,
    t('users.page.lastLoginNever'),
  )
}

export function UsersPage({
  search,
  onSearchChange,
  onAddUser,
  onEditUser,
  searchSyncKey,
}: Readonly<UsersPageProps>) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const canCreateUser = useCan('users.create')
  const canUpdateUser = useCan('users.update')
  const canDeleteUser = useCan('users.delete')
  const sessionUser = useAuthSession((state) => state.user)
  const isAuthenticated = useAuthSession((state) => state.isAuthenticated)
  const isSessionValidated = useAuthSession((state) => state.isSessionValidated)
  const isLoggingOut = useAuthSession((state) => state.isLoggingOut)
  const profileQuery = useAuthProfile({
    enabled: isAuthenticated && isSessionValidated && !isLoggingOut,
  })
  const currentIdentity = useMemo(
    () => ({
      id: profileQuery.data?.id ?? sessionUser?.id ?? null,
      username: profileQuery.data?.username ?? sessionUser?.username ?? null,
    }),
    [
      profileQuery.data?.id,
      profileQuery.data?.username,
      sessionUser?.id,
      sessionUser?.username,
    ],
  )
  const [selectedUser, setSelectedUser] = useState<{
    id: string
    fallbackRow: UserSummary
    triggerLabel: string
    focusTarget: HTMLElement | null
  } | null>(null)
  const [statusDialogTarget, setStatusDialogTarget] =
    useState<UserStatusDialogTarget | null>(null)
  const [deleteDialogTarget, setDeleteDialogTarget] =
    useState<UserDeleteDialogTarget | null>(null)

  const sortModel = useMemo(
    () => parseSortParamValue(search.sort, USER_SORTABLE_FIELDS),
    [search.sort],
  )

  const usersQuery = useUsersListQuery({
    page: search.page,
    pageSize: search.pageSize,
    q: search.q,
    role: search.role,
    status: search.status,
    sortField: sortModel?.field as UserSortableField | undefined,
    sortDir: sortModel?.direction,
  })
  const filtersQuery = useUserFiltersQuery()

  const openUserDetail = useCallback(
    (record: UserSummary) => {
      const activeElement =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      setSelectedUser({
        id: record.id,
        fallbackRow: record,
        triggerLabel: t('users.page.actions.triggerLabel', {
          name: record.username ?? record.email ?? record.id,
        }),
        focusTarget:
          activeElement && !activeElement.closest('[role="menu"]')
            ? activeElement
            : null,
      })
    },
    [t],
  )

  const closeUserDetail = useCallback(() => {
    const focusTarget = selectedUser?.focusTarget ?? null
    const triggerLabel = selectedUser?.triggerLabel
    setSelectedUser(null)
    queueMicrotask(() => {
      if (focusTarget?.isConnected) {
        focusTarget.focus()
        return
      }
      if (!triggerLabel) return
      const escapedLabel =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(triggerLabel)
          : triggerLabel.replaceAll('"', String.raw`\"`)
      const target = document.querySelector<HTMLElement>(
        `button[aria-label="${escapedLabel}"]`,
      )
      if (target?.isConnected) {
        target.focus()
      }
    })
  }, [selectedUser])

  const totalPages = usersQuery.data?.pageMeta.totalPages
  useEffect(() => {
    if (usersQuery.isPlaceholderData || typeof totalPages !== 'number') {
      return
    }
    if (totalPages > 0 && search.page > totalPages) {
      onSearchChange(
        (prev) => ({
          ...prev,
          page: totalPages,
        }),
        { replace: true },
      )
    } else if (totalPages === 0 && search.page > 1) {
      onSearchChange(
        (prev) => ({
          ...prev,
          page: 1,
        }),
        { replace: true },
      )
    }
  }, [onSearchChange, search.page, totalPages, usersQuery.isPlaceholderData])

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

  const [searchSyncNonce, setSearchSyncNonce] = useState(0)

  const searchInput = useListSearchInput({
    value: search.q ?? '',
    syncKey: `${searchSyncKey ?? 0}:${searchSyncNonce}`,
    onCommit: handleSearchCommit,
  })

  const roleOptions = useMemo(() => {
    const lookupRoles = filtersQuery.data?.roles ?? []
    const options = lookupRoles.map((role) => ({ label: role, value: role }))
    if (search.role && !lookupRoles.includes(search.role)) {
      options.push({ label: search.role, value: search.role })
    }
    return options
  }, [filtersQuery.data, search.role])

  const statusOptions = useMemo(() => {
    const lookupStatuses = filtersQuery.data?.statuses ?? []
    const options = lookupStatuses.map((status) => ({
      label: status,
      value: status,
    }))
    if (search.status && !lookupStatuses.includes(search.status)) {
      options.push({ label: search.status, value: search.status })
    }
    return options
  }, [filtersQuery.data, search.status])

  const filterFields = useMemo<
    readonly ListFilterFieldConfig<Extract<keyof UserFilterValues, string>>[]
  >(
    () => [
      {
        key: 'role',
        label: t('users.page.filterRoleLabel'),
        type: 'select',
        searchable: false,
        allLabel: t('users.page.filterAllRoles'),
        options: roleOptions,
      },
      {
        key: 'status',
        label: t('users.page.filterStatusLabel'),
        type: 'select',
        searchable: false,
        allLabel: t('users.page.filterAllStatus'),
        options: statusOptions,
      },
    ],
    [roleOptions, statusOptions, t],
  )

  const appliedFilters = useMemo<UserFilterValues>(
    () => ({
      role: search.role,
      status: search.status,
    }),
    [search.role, search.status],
  )

  const handleApplyFilters = useCallback(
    (nextFilters: UserFilterValues) => {
      const nextRole =
        typeof nextFilters.role === 'string' && nextFilters.role.trim()
          ? nextFilters.role.trim()
          : undefined
      const nextStatus =
        typeof nextFilters.status === 'string' && nextFilters.status.trim()
          ? nextFilters.status.trim().toUpperCase()
          : undefined

      onSearchChange((prev) => ({
        ...prev,
        role: nextRole,
        status: nextStatus,
        page: 1,
      }))
    },
    [onSearchChange],
  )

  const filterController = useConfiguredFilters<UserFilterValues>({
    fields: filterFields,
    appliedValues: appliedFilters,
    onApply: handleApplyFilters,
  })

  const columns = useMemo(
    () => [
      columnHelper.accessor('fullName', {
        header: t('users.page.columns.fullName'),
        enableSorting: true,
        cell: UserFullNameCell,
      }),
      columnHelper.accessor('username', {
        header: t('users.page.columns.username'),
        enableSorting: true,
        cell: UserNullableTextCell,
      }),
      columnHelper.accessor('role', {
        header: t('users.page.columns.role'),
        enableSorting: true,
        cell: UserNullableTextCell,
      }),
      columnHelper.accessor('loginMethod', {
        header: t('users.page.columns.login'),
        enableSorting: false,
        cell: UserLoginCell,
      }),
      columnHelper.accessor('email', {
        header: t('users.page.columns.email'),
        enableSorting: false,
        cell: UserNullableTextCell,
      }),
      columnHelper.accessor('status', {
        header: t('users.page.columns.status'),
        enableSorting: true,
        cell: UserStatusCell,
      }),
      columnHelper.accessor('lastLoggedIn', {
        header: t('users.page.columns.lastLogin'),
        enableSorting: true,
        cell: UserLastLoginCell,
      }),
      createListActionsColumn<UserSummary>({
        header: t('users.page.columns.actions'),
        getTriggerLabel: (record) =>
          t('users.page.actions.triggerLabel', {
            name: record.username ?? record.email ?? record.id,
          }),
        items: [
          {
            id: 'view-detail',
            label: t('users.page.actions.viewDetail'),
            icon: <EyeIcon aria-hidden="true" />,
            onSelect: (record) => openUserDetail(record),
          },
          {
            id: 'edit-user',
            label: t('users.page.actions.edit'),
            icon: <PencilIcon aria-hidden="true" />,
            hidden: !canUpdateUser || !onEditUser,
            onSelect: (record) => onEditUser?.(record),
          },
          {
            id: 'activate-user',
            label: t('users.page.actions.activate'),
            icon: <PowerIcon aria-hidden="true" />,
            hidden: (record) =>
              !canUpdateUser ||
              resolveUserStatusAction(
                record.status,
                isOwnUserAccount(record, currentIdentity),
              )?.action !== 'activate',
            onSelect: (record) =>
              setStatusDialogTarget({
                id: record.id,
                username: record.username,
                fullName: record.fullName,
                email: record.email,
                status: record.status,
              }),
          },
          {
            id: 'deactivate-user',
            label: t('users.page.actions.deactivate'),
            icon: <PowerIcon aria-hidden="true" />,
            hidden: (record) =>
              !canUpdateUser ||
              resolveUserStatusAction(
                record.status,
                isOwnUserAccount(record, currentIdentity),
              )?.action !== 'deactivate',
            onSelect: (record) =>
              setStatusDialogTarget({
                id: record.id,
                username: record.username,
                fullName: record.fullName,
                email: record.email,
                status: record.status,
              }),
          },
          {
            id: 'reactivate-user',
            label: t('users.page.actions.reactivate'),
            icon: <PowerIcon aria-hidden="true" />,
            hidden: (record) =>
              !canUpdateUser ||
              resolveUserStatusAction(
                record.status,
                isOwnUserAccount(record, currentIdentity),
              )?.action !== 'reactivate',
            onSelect: (record) =>
              setStatusDialogTarget({
                id: record.id,
                username: record.username,
                fullName: record.fullName,
                email: record.email,
                status: record.status,
              }),
          },
          {
            id: 'delete-user',
            label: t('users.page.actions.delete'),
            icon: <Trash2Icon aria-hidden="true" />,
            variant: 'destructive',
            separatorBefore: true,
            hidden: !canDeleteUser,
            onSelect: (record) =>
              setDeleteDialogTarget({
                id: record.id,
                username: record.username,
                fullName: record.fullName,
                email: record.email,
              }),
          },
        ],
      }),
    ],
    [
      canDeleteUser,
      canUpdateUser,
      currentIdentity,
      onEditUser,
      openUserDetail,
      t,
    ],
  )

  const items = useMemo(() => usersQuery.data?.items ?? [], [usersQuery.data])
  const totalCount = usersQuery.data?.pageMeta.totalElements ?? 0
  const hasActiveCriteria =
    Boolean(search.q) || Boolean(search.role) || Boolean(search.status)
  const listErrorStatus = getApiErrorStatus(usersQuery.error)
  const isListForbidden = listErrorStatus === 403 && !usersQuery.isLoading

  const safeListError = useMemo(() => {
    if (!usersQuery.error) return null
    return getSafeApiErrorMessage(
      usersQuery.error,
      t('users.errors.listLoadFailed'),
    )
  }, [t, usersQuery.error])

  const activeDrawerUser = useMemo(() => {
    if (!selectedUser) return null
    return (
      items.find((item) => item.id === selectedUser.id) ??
      selectedUser.fallbackRow
    )
  }, [items, selectedUser])

  const activeStatusUser = useMemo(() => {
    if (!statusDialogTarget) return null
    const matched = items.find((item) => item.id === statusDialogTarget.id)
    return matched
      ? {
          id: matched.id,
          username: matched.username,
          fullName: matched.fullName,
          email: matched.email,
          status: matched.status,
        }
      : statusDialogTarget
  }, [items, statusDialogTarget])

  const handleReloadUserStatus = useCallback(
    async (userId: string): Promise<string | null> => {
      await queryClient.invalidateQueries({
        queryKey: usersKeys.detail(userId),
        refetchType: 'none',
      })
      const detailDto = await queryClient.query({
        queryKey: usersKeys.detail(userId),
        queryFn: ({ signal }) => fetchUserDetail(userId, signal),
        staleTime: 0,
      })
      const latestStatus = toUserDetailModel(detailDto).status
      await queryClient.invalidateQueries({ queryKey: usersKeys.lists() })
      return latestStatus
    },
    [queryClient],
  )

  const emptyStateConfig = useMemo(() => {
    if (hasActiveCriteria) {
      return {
        title: t('users.page.empty.filteredTitle'),
        description: t('users.page.empty.filteredDescription'),
        action: (
          <Button
            type="button"
            variant="outline"
            size="small"
            onClick={() => {
              searchInput.cancelPending()
              setSearchSyncNonce((prev) => prev + 1)
              onSearchChange(() => ({
                page: 1,
                pageSize: search.pageSize,
              }))
            }}
          >
            {t('users.page.empty.clearFilters')}
          </Button>
        ),
      }
    }

    return {
      title: t('users.page.empty.title'),
      description: t('users.page.empty.description'),
    }
  }, [hasActiveCriteria, onSearchChange, search.pageSize, searchInput, t])

  return (
    <div className="space-y-4">
      <ListPageLayout
        title={t('users.page.title')}
        search={
          <Input
            size="small"
            fullWidth={false}
            placeholder={t('users.page.searchPlaceholder')}
            aria-label={t('users.page.searchLabel')}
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
            <span>{t('users.page.filterButton')}</span>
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
            disabled={!canCreateUser || !onAddUser}
            onClick={onAddUser}
            startIcon={<PlusIcon aria-hidden="true" />}
          >
            {t('users.page.addUserButton')}
          </Button>
        }
        toolbarExtras={
          filtersQuery.error ? (
            <div
              role="alert"
              data-slot="users-filters-error"
              className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <AlertCircleIcon
                  aria-hidden="true"
                  className="size-4 shrink-0"
                />
                <span>
                  {getApiErrorStatus(filtersQuery.error) === 403
                    ? t('users.errors.forbiddenDescription')
                    : getSafeApiErrorMessage(
                        filtersQuery.error,
                        t('users.errors.filtersLoadFailed'),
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
                  {t('users.common.retry')}
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {isListForbidden ? (
          <div
            role="alert"
            data-slot="users-list-forbidden"
            className="border-error-border bg-error text-error-foreground flex flex-col items-center justify-center gap-2 rounded-lg border p-8 text-center"
          >
            <ShieldAlertIcon aria-hidden="true" className="size-8" />
            <p className="text-sm leading-5 font-semibold">
              {t('users.errors.forbiddenTitle')}
            </p>
            <p className="text-xs leading-4 opacity-90">
              {t('users.errors.forbiddenDescription')}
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
            pageSizeOptions={USER_PAGE_SIZE_OPTIONS}
            rowsPerPageLabel={t('users.page.rowsPerPage')}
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
            isLoading={usersQuery.isLoading}
            isFetching={usersQuery.isFetching}
            isPlaceholderData={usersQuery.isPlaceholderData}
            error={safeListError}
            onRetry={() => {
              void usersQuery.refetch()
            }}
            onRowClick={(row) => openUserDetail(row)}
            emptyState={emptyStateConfig}
          />
        )}
      </ListPageLayout>

      <FilterDialog
        fields={filterFields}
        controller={filterController}
        title={t('users.page.filterDialogTitle')}
        description={t('users.page.filterDialogDescription')}
        applyText={t('users.page.filterApply')}
        resetText={t('users.page.filterReset')}
      />

      <UserDetailDrawer
        user={activeDrawerUser}
        open={Boolean(selectedUser)}
        canEdit={canUpdateUser}
        canDelete={canDeleteUser}
        suspendQueries={Boolean(
          deleteDialogTarget?.id && selectedUser?.id === deleteDialogTarget.id,
        )}
        onOpenChange={(open) => {
          if (!open) {
            closeUserDetail()
          }
        }}
        onEdit={(targetUser) => {
          onEditUser?.(targetUser)
        }}
        onDelete={(targetUser, roleId) => {
          setDeleteDialogTarget({
            id: targetUser.id,
            username: targetUser.username,
            fullName: targetUser.fullName,
            email: targetUser.email,
            roleId,
          })
        }}
      />

      <UserStatusDialog
        user={activeStatusUser}
        open={Boolean(activeStatusUser)}
        isOwnAccount={
          activeStatusUser
            ? isOwnUserAccount(activeStatusUser, currentIdentity)
            : false
        }
        onOpenChange={(open) => {
          if (!open) {
            setStatusDialogTarget(null)
          }
        }}
        onReloadStatus={handleReloadUserStatus}
      />

      <UserDeleteDialog
        user={deleteDialogTarget}
        open={Boolean(deleteDialogTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteDialogTarget(null)
          }
        }}
        onDeleted={(deletedId) => {
          if (selectedUser?.id === deletedId) {
            setSelectedUser(null)
          }
        }}
      />
    </div>
  )
}

import { AlertCircleIcon, RefreshCwIcon, UsersIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useRoleAssignedUsersQuery } from '../api/roles.queries'
import { getApiErrorStatus } from '@/lib/api-error'
import { nonEmptyString } from '@/lib/utils'
import type { PageMeta, RoleAssignedUser } from '../types/domain.type'
import { RoleStatusBadge } from './role-status-badge'

const ASSIGNED_USERS_PAGE_SIZE = 10

export interface RoleAssignedUsersSectionProps {
  roleId: string
}

function AssignedUsersErrorAlert({
  error,
  onRetry,
}: Readonly<{
  error: Error | null
  onRetry: () => void
}>) {
  const { t } = useTranslation()
  const isForbidden = getApiErrorStatus(error) === 403
  const title = isForbidden
    ? t('roles.errors.forbiddenTitle')
    : t('roles.drawer.users.errorTitle')
  const description = isForbidden
    ? t('roles.errors.forbiddenDescription')
    : (nonEmptyString(error?.message) ?? t('roles.drawer.users.errorTitle'))

  return (
    <div
      role="alert"
      className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
    >
      <div className="flex items-start gap-2">
        <AlertCircleIcon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
        <div className="space-y-0.5">
          <p className="font-semibold">{title}</p>
          <p className="text-xs opacity-90">{description}</p>
        </div>
      </div>
      {!isForbidden && (
        <Button
          type="button"
          variant="outline"
          size="small"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3.5" />}
        >
          {t('roles.common.retry')}
        </Button>
      )}
    </div>
  )
}

function AssignedUsersRefetchBanner({
  error,
  onRetry,
}: Readonly<{
  error: Error | null
  onRetry: () => void
}>) {
  const { t } = useTranslation()
  const isForbidden = getApiErrorStatus(error) === 403
  const message = isForbidden
    ? t('roles.errors.forbiddenDescription')
    : (nonEmptyString(error?.message) ?? t('roles.drawer.users.errorTitle'))

  return (
    <div
      role="alert"
      className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
    >
      <div className="flex items-center gap-2">
        <AlertCircleIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>{message}</span>
      </div>
      {!isForbidden && (
        <Button
          type="button"
          variant="outline"
          size="mini"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
        >
          {t('roles.common.retry')}
        </Button>
      )}
    </div>
  )
}

function AssignedUsersTableCard({
  items,
  currentPage,
  totalPages,
  totalElements,
  isFetching,
  onPageChange,
}: Readonly<{
  items: readonly RoleAssignedUser[]
  currentPage: number
  totalPages: number
  totalElements: number
  isFetching: boolean
  onPageChange: (nextPage: number) => void
}>) {
  const { t } = useTranslation()

  return (
    <div className="border-border overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('roles.drawer.users.columns.user')}</TableHead>
            <TableHead>{t('roles.drawer.users.columns.email')}</TableHead>
            <TableHead>{t('roles.drawer.users.columns.phone')}</TableHead>
            <TableHead>{t('roles.drawer.users.columns.status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="text-muted-foreground py-6 text-center text-sm"
              >
                {t('roles.drawer.users.emptyPageDescription')}
              </TableCell>
            </TableRow>
          ) : (
            items.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="space-y-0.5">
                    <p className="text-foreground font-medium">
                      {user.fullName ?? t('roles.common.notAvailable')}
                    </p>
                    {user.username && (
                      <p className="text-muted-foreground text-xs">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {user.email ?? t('roles.common.notAvailable')}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {user.phone ?? t('roles.common.notAvailable')}
                </TableCell>
                <TableCell>
                  <RoleStatusBadge status={user.status} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2.5 text-xs">
        <span className="text-muted-foreground">
          {t('roles.drawer.users.paginationSummary', {
            page: currentPage,
            totalPages,
            total: totalElements,
          })}
        </span>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="mini"
            disabled={currentPage <= 1 || totalPages === 0 || isFetching}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            {t('roles.drawer.users.previousPage')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="mini"
            disabled={
              totalPages === 0 || currentPage >= totalPages || isFetching
            }
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          >
            {t('roles.drawer.users.nextPage')}
          </Button>
        </div>
      </div>
    </div>
  )
}

function resolveClampedPage(
  page: number,
  pageMeta: PageMeta | undefined,
): number {
  if (!pageMeta) return page
  if (pageMeta.totalPages > 0 && page > pageMeta.totalPages) {
    return pageMeta.totalPages
  }
  if (pageMeta.totalPages === 0 && page > 1) {
    return 1
  }
  return page
}

function AssignedUsersEmptyState() {
  const { t } = useTranslation()

  return (
    <Empty className="border-border rounded-lg border py-6">
      <EmptyHeader>
        <EmptyMedia
          variant="icon"
          className="bg-muted text-muted-foreground size-9 rounded-full"
        >
          <UsersIcon aria-hidden="true" className="size-4" />
        </EmptyMedia>
        <EmptyTitle className="text-sm">
          {t('roles.drawer.users.emptyTitle')}
        </EmptyTitle>
        <EmptyDescription>
          {t('roles.drawer.users.emptyDescription')}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export function RoleAssignedUsersSection({
  roleId,
}: Readonly<RoleAssignedUsersSectionProps>) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)

  const query = useRoleAssignedUsersQuery({
    roleId,
    page,
    pageSize: ASSIGNED_USERS_PAGE_SIZE,
  })

  const items = query.data?.items ?? []
  const pageMeta = query.data?.pageMeta
  const currentPage = pageMeta?.page ?? page
  const totalPages = pageMeta?.totalPages ?? 0
  const totalElements = pageMeta?.totalElements ?? items.length

  // Correct out-of-range page against the latest authoritative (non-placeholder) metadata.
  if (query.isSuccess && !query.isFetching && !query.isPlaceholderData) {
    const clampedPage = resolveClampedPage(page, pageMeta)
    if (clampedPage !== page) {
      setPage(clampedPage)
    }
  }

  const hasInitialError =
    Boolean(query.error) && items.length === 0 && !query.isLoading
  const hasRefetchError = Boolean(query.error) && items.length > 0
  const isRoleEmpty =
    items.length === 0 && totalElements === 0 && totalPages === 0

  const handleRetry = () => {
    void query.refetch()
  }

  let sectionBody: ReactNode
  if (query.isLoading && items.length === 0) {
    sectionBody = (
      <div className="space-y-2.5 py-2" aria-busy="true">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    )
  } else if (hasInitialError) {
    sectionBody = (
      <AssignedUsersErrorAlert error={query.error} onRetry={handleRetry} />
    )
  } else {
    sectionBody = (
      <>
        {hasRefetchError && (
          <AssignedUsersRefetchBanner
            error={query.error}
            onRetry={handleRetry}
          />
        )}
        {isRoleEmpty ? (
          <AssignedUsersEmptyState />
        ) : (
          <AssignedUsersTableCard
            items={items}
            currentPage={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            isFetching={query.isFetching}
            onPageChange={setPage}
          />
        )}
      </>
    )
  }

  return (
    <AccordionItem
      value="users"
      className="border-border bg-card overflow-hidden rounded-xl border"
    >
      <AccordionTrigger
        className="data-panel-open:border-border data-hover:rounded-none rounded-none px-5 py-3.5 text-sm font-semibold enabled:hover:rounded-none data-panel-open:border-b"
        startIcon={
          <UsersIcon aria-hidden="true" className="text-primary size-4" />
        }
      >
        <span className="inline-flex items-center gap-2.5">
          <span>{t('roles.drawer.sections.assignedUsers')}</span>
          {query.data && !query.error && (
            <Badge
              variant="outline"
              roundness="round"
              className="font-normal tracking-[0.0042em]"
            >
              {totalElements}
            </Badge>
          )}
        </span>
      </AccordionTrigger>
      <AccordionContent className="space-y-3 p-5">
        {sectionBody}
      </AccordionContent>
    </AccordionItem>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircleIcon,
  FileQuestionIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { getApiErrorStatus } from '@/lib/api-error'
import {
  parsePositiveRoleId,
  stripIndonesianCountryCodePrefix,
} from '../api/users.adapter'
import {
  findUserSummaryInListCache,
  useUpdateUserMutation,
  useUserDetailQuery,
  useUserRoleAccessQuery,
  useUserSummaryLookupQuery,
} from '../api/users.queries'
import { UserForm } from '../components/user-form'
import { getUserApiErrorMessage } from '../lib/user-error'
import type {
  UserDetail,
  UserFormValues,
  UserRoleAccess,
  UserSummary,
} from '../types/domain.type'

export interface UserEditPageProps {
  userId: string
  onBackToList: () => void
}

function tryParseCanonicalRoleId(
  rawRoleId: string | null | undefined,
): string | null {
  if (!rawRoleId) return null
  try {
    return String(parsePositiveRoleId(rawRoleId))
  } catch {
    return null
  }
}

function UserEditLoadingState({ title }: Readonly<{ title: string }>) {
  return (
    <section className="space-y-4">
      <output
        data-slot="user-edit-loading"
        className="border-border bg-card flex items-center justify-center gap-3 rounded-lg border p-12 text-sm"
      >
        <Spinner className="size-4" />
        <span className="text-muted-foreground">{title}</span>
      </output>
    </section>
  )
}

function UserEditNotFoundState({
  title,
  description,
  backLabel,
  onBackToList,
}: Readonly<{
  title: string
  description: string
  backLabel: string
  onBackToList: () => void
}>) {
  return (
    <section className="space-y-4">
      <div
        data-slot="user-edit-not-found"
        className="border-border bg-card flex flex-col items-center justify-center gap-3 rounded-lg border p-12 text-center"
      >
        <FileQuestionIcon
          aria-hidden="true"
          className="text-muted-foreground size-8"
        />
        <div className="space-y-1">
          <h1 className="text-foreground text-base font-semibold">{title}</h1>
          <p className="text-muted-foreground text-xs">{description}</p>
        </div>
        <Button type="button" variant="outline" onClick={onBackToList}>
          {backLabel}
        </Button>
      </div>
    </section>
  )
}

interface LatchedEditPrefill {
  userId: string
  defaultValues: UserFormValues
  initialRoleId: string
  initialRoleName?: string
}

function createPrefillLatch() {
  let snapshot: LatchedEditPrefill | null = null
  const listeners = new Set<() => void>()

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot() {
      return snapshot
    },
    latch(next: LatchedEditPrefill) {
      if (snapshot?.userId === next.userId) {
        return
      }
      snapshot = next
      for (const listener of listeners) {
        listener()
      }
    },
  }
}

function UserEditForbiddenState({
  title,
  description,
  backLabel,
  onBackToList,
}: Readonly<{
  title: string
  description: string
  backLabel: string
  onBackToList: () => void
}>) {
  return (
    <section className="space-y-4">
      <div
        role="alert"
        data-slot="user-edit-forbidden"
        className="border-error-border bg-error text-error-foreground flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center"
      >
        <ShieldAlertIcon aria-hidden="true" className="size-8" />
        <p className="text-sm leading-5 font-semibold">{title}</p>
        <p className="text-xs leading-4 opacity-90">{description}</p>
        <Button type="button" variant="outline" onClick={onBackToList}>
          {backLabel}
        </Button>
      </div>
    </section>
  )
}

function UserEditErrorState({
  title,
  description,
  backLabel,
  retryLabel,
  onBackToList,
  onRetry,
}: Readonly<{
  title: string
  description: string
  backLabel: string
  retryLabel: string
  onBackToList: () => void
  onRetry: () => void
}>) {
  return (
    <section className="space-y-4">
      <div
        role="alert"
        data-slot="user-edit-error"
        className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm"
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
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onBackToList}>
            {backLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            startIcon={
              <RefreshCwIcon aria-hidden="true" className="size-3.5" />
            }
          >
            {retryLabel}
          </Button>
        </div>
      </div>
    </section>
  )
}

function resolveBlockingErrorStatus(
  detailError: unknown,
  roleAccessError: unknown,
  summaryError: unknown,
): 'not-found' | 'forbidden' | null {
  const detailStatus = getApiErrorStatus(detailError)
  const roleAccessStatus = getApiErrorStatus(roleAccessError)
  if (detailStatus === 404 || roleAccessStatus === 404) {
    return 'not-found'
  }
  const summaryStatus = getApiErrorStatus(summaryError)
  if (
    detailStatus === 403 ||
    roleAccessStatus === 403 ||
    summaryStatus === 403
  ) {
    return 'forbidden'
  }
  return null
}

function isSummaryLookupPending(
  hasCachedSummary: boolean,
  hasDetailData: boolean,
  summaryLookupQuery: {
    isLoading: boolean
    isFetching: boolean
    data?: unknown
    error: unknown
  },
): boolean {
  if (hasCachedSummary || !hasDetailData) {
    return false
  }
  return (
    summaryLookupQuery.isLoading ||
    summaryLookupQuery.isFetching ||
    (!summaryLookupQuery.data && !summaryLookupQuery.error)
  )
}

function buildLatchedEditPrefill(
  userId: string,
  detail: UserDetail | undefined,
  roleAccess: UserRoleAccess | undefined,
  summary: UserSummary | null,
): LatchedEditPrefill | null {
  if (!detail || !roleAccess || !summary) {
    return null
  }
  const initialRoleId = tryParseCanonicalRoleId(roleAccess.roleId)
  if (!initialRoleId) {
    return null
  }
  const loginMethod =
    summary.loginMethod === 'LOCAL' || summary.loginMethod === 'LDAP'
      ? summary.loginMethod
      : ''

  return {
    userId,
    initialRoleId,
    initialRoleName: roleAccess.roleName ?? summary.role ?? undefined,
    defaultValues: {
      username: detail.username ?? summary.username ?? '',
      loginMethod,
      roleId: initialRoleId,
      fullName: detail.fullName ?? summary.fullName ?? '',
      email: detail.email ?? summary.email ?? '',
      phone: stripIndonesianCountryCodePrefix(detail.phone ?? summary.phone),
      organization: summary.organization ?? '',
      department: summary.department ?? '',
      position: summary.position ?? '',
    },
  }
}

function isQueryInitialOrStaleFetching(query: {
  isLoading: boolean
  isFetching: boolean
  isStale: boolean
}): boolean {
  return query.isLoading || (query.isFetching && query.isStale)
}

function resolveReadyEditPrefill(params: {
  userId: string
  hasLatchedPrefill: boolean
  blockingStatus: 'not-found' | 'forbidden' | null
  isWaitingForInitialData: boolean
  activeError: unknown
  detail: UserDetail | undefined
  roleAccess: UserRoleAccess | undefined
  summary: UserSummary | null
}): LatchedEditPrefill | null {
  if (
    !params.userId ||
    params.hasLatchedPrefill ||
    params.blockingStatus !== null ||
    params.isWaitingForInitialData ||
    params.activeError
  ) {
    return null
  }
  return buildLatchedEditPrefill(
    params.userId,
    params.detail,
    params.roleAccess,
    params.summary,
  )
}

function refetchFailedEditQueries(params: {
  detailQuery: {
    error: unknown
    data: UserDetail | undefined
    refetch: () => Promise<unknown>
  }
  roleAccessQuery: {
    error: unknown
    data: UserRoleAccess | undefined
    refetch: () => Promise<unknown>
  }
  summaryLookupQuery: { error: unknown; refetch: () => Promise<unknown> }
  hasCachedSummary: boolean
  resolvedSummary: UserSummary | null
}): void {
  if (params.detailQuery.error || !params.detailQuery.data) {
    void params.detailQuery.refetch()
  }
  if (
    params.roleAccessQuery.error ||
    !params.roleAccessQuery.data ||
    !tryParseCanonicalRoleId(params.roleAccessQuery.data.roleId)
  ) {
    void params.roleAccessQuery.refetch()
  }
  if (
    !params.hasCachedSummary &&
    (params.summaryLookupQuery.error || !params.resolvedSummary)
  ) {
    void params.summaryLookupQuery.refetch()
  }
}

export function UserEditPage({
  userId,
  onBackToList,
}: Readonly<UserEditPageProps>) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const normalizedUserId = userId.trim()
  const [prefillLatch] = useState(createPrefillLatch)
  const latchedPrefill = useSyncExternalStore(
    prefillLatch.subscribe,
    prefillLatch.getSnapshot,
    prefillLatch.getSnapshot,
  )
  const activeLatchedPrefill =
    latchedPrefill?.userId === normalizedUserId ? latchedPrefill : null
  const hasLatchedPrefill = activeLatchedPrefill !== null

  const detailQuery = useUserDetailQuery(normalizedUserId || null, {
    enabled: !hasLatchedPrefill,
  })
  const roleAccessQuery = useUserRoleAccessQuery(normalizedUserId || null, {
    enabled: !hasLatchedPrefill,
  })
  const cachedSummary =
    normalizedUserId && !hasLatchedPrefill
      ? findUserSummaryInListCache(queryClient, normalizedUserId)
      : null
  const summaryLookupQuery = useUserSummaryLookupQuery(
    normalizedUserId || null,
    detailQuery.data?.username,
    {
      enabled:
        !hasLatchedPrefill &&
        Boolean(normalizedUserId) &&
        !cachedSummary &&
        Boolean(detailQuery.data),
    },
  )
  const updateUserMutation = useUpdateUserMutation()

  const resolvedSummary = cachedSummary ?? summaryLookupQuery.data ?? null
  const blockingStatus = hasLatchedPrefill
    ? null
    : resolveBlockingErrorStatus(
        detailQuery.error,
        roleAccessQuery.error,
        summaryLookupQuery.error,
      )
  const isWaitingForInitialData =
    !hasLatchedPrefill &&
    (isQueryInitialOrStaleFetching(detailQuery) ||
      isQueryInitialOrStaleFetching(roleAccessQuery) ||
      isSummaryLookupPending(
        Boolean(cachedSummary),
        Boolean(detailQuery.data),
        summaryLookupQuery,
      ))
  const summaryError = cachedSummary ? null : summaryLookupQuery.error
  const activeError = detailQuery.error ?? roleAccessQuery.error ?? summaryError

  const readyPrefill = resolveReadyEditPrefill({
    userId: normalizedUserId,
    hasLatchedPrefill,
    blockingStatus,
    isWaitingForInitialData,
    activeError,
    detail: detailQuery.data,
    roleAccess: roleAccessQuery.data,
    summary: resolvedSummary,
  })
  const effectivePrefill = activeLatchedPrefill ?? readyPrefill

  useEffect(() => {
    if (readyPrefill) {
      prefillLatch.latch(readyPrefill)
    }
  }, [prefillLatch, readyPrefill])

  if (!normalizedUserId || blockingStatus === 'not-found') {
    return (
      <UserEditNotFoundState
        title={t('users.edit.notFoundTitle')}
        description={t('users.edit.notFoundDescription')}
        backLabel={t('users.edit.backToUsers')}
        onBackToList={onBackToList}
      />
    )
  }

  if (blockingStatus === 'forbidden') {
    return (
      <UserEditForbiddenState
        title={t('users.errors.forbiddenTitle')}
        description={t('users.errors.forbiddenDescription')}
        backLabel={t('users.edit.backToUsers')}
        onBackToList={onBackToList}
      />
    )
  }

  if (isWaitingForInitialData) {
    return <UserEditLoadingState title={t('users.edit.loadingTitle')} />
  }

  if (!effectivePrefill) {
    const errorDescription = activeError
      ? getUserApiErrorMessage(activeError, t('users.edit.loadErrorTitle'))
      : t('users.edit.incompleteErrorDescription')

    return (
      <UserEditErrorState
        title={t('users.edit.loadErrorTitle')}
        description={errorDescription}
        backLabel={t('users.edit.backToUsers')}
        retryLabel={t('users.common.retry')}
        onBackToList={onBackToList}
        onRetry={() => {
          refetchFailedEditQueries({
            detailQuery,
            roleAccessQuery,
            summaryLookupQuery,
            hasCachedSummary: Boolean(cachedSummary),
            resolvedSummary,
          })
        }}
      />
    )
  }

  const handleSubmit = async (values: UserFormValues) => {
    await updateUserMutation.mutateAsync({
      userId: normalizedUserId,
      roleId: values.roleId,
      previousRoleId: effectivePrefill.initialRoleId,
      email: values.email,
      phone: values.phone,
      organization: values.organization,
      department: values.department,
      position: values.position,
    })
    toast.success(t('users.form.toasts.updated'))
    onBackToList()
  }

  return (
    <UserForm
      key={normalizedUserId}
      mode="edit"
      defaultValues={effectivePrefill.defaultValues}
      initialRoleName={effectivePrefill.initialRoleName}
      isInitialDataReady={true}
      edgeToEdge
      isSubmitting={updateUserMutation.isPending}
      onSubmit={handleSubmit}
      onCancel={onBackToList}
    />
  )
}

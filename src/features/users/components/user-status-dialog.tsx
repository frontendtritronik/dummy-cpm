import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  formatUserTargetDisplay,
  resolveUserStatusAction,
} from '../api/users.adapter'
import { useToggleUserStatusMutation } from '../api/users.queries'
import {
  getUserApiErrorMessage,
  isTimeoutUserApiError,
  isUnauthorizedUserApiError,
} from '../lib/user-error'
import type { ToggleUserStatusResult } from '../types/domain.type'

export interface UserStatusDialogTarget {
  id: string
  username: string | null
  fullName: string | null
  email?: string | null
  status: string | null
}

export interface UserStatusDialogProps {
  user: UserStatusDialogTarget | null
  open: boolean
  isOwnAccount?: boolean
  onOpenChange: (open: boolean) => void
  onReloadStatus?: (userId: string) => Promise<string | null | void>
  onSuccess?: (result: ToggleUserStatusResult) => void
}

function normalizeStatusCode(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toUpperCase()
  return trimmed.length > 0 ? trimmed : null
}

type TimeoutState = 'none' | 'reloading' | 'reloaded' | 'reload-failed'
type VerifyState = 'none' | 'verifying' | 'verify-failed'
type PreConfirmResult = 'proceed' | 'changed' | 'failed' | 'unauthorized'

function UserStatusDialogBody({
  user,
  isOwnAccount = false,
  onBusyChange,
  onOpenChange,
  onReloadStatus,
  onSuccess,
}: Readonly<{
  user: UserStatusDialogTarget
  isOwnAccount?: boolean
  onBusyChange: (busy: boolean) => void
  onOpenChange: (open: boolean) => void
  onReloadStatus?: (userId: string) => Promise<string | null | void>
  onSuccess?: (result: ToggleUserStatusResult) => void
}>) {
  const { t } = useTranslation()
  const toggleMutation = useToggleUserStatusMutation()
  const submitLockRef = useRef(false)
  const [baselineStatus] = useState<string | null>(() =>
    normalizeStatusCode(user.status),
  )
  const [reloadedStatus, setReloadedStatus] = useState<{
    propStatus: string | null
    value: string | null
  } | null>(null)
  const [timeoutState, setTimeoutState] = useState<TimeoutState>('none')
  const [verifyState, setVerifyState] = useState<VerifyState>('none')

  const propStatus = normalizeStatusCode(user.status)
  const liveStatus =
    reloadedStatus?.propStatus === propStatus
      ? reloadedStatus.value
      : propStatus

  const actionMeta = resolveUserStatusAction(liveStatus, isOwnAccount)
  const hasStatusChanged = liveStatus !== baselineStatus
  const targetDisplay = formatUserTargetDisplay(user)
  const isCheckingStatus = verifyState === 'verifying'
  const isReloading = timeoutState === 'reloading'
  const isBusy = toggleMutation.isPending || isCheckingStatus || isReloading
  const isConfirmDisabled =
    isBusy ||
    timeoutState === 'reload-failed' ||
    verifyState === 'verify-failed' ||
    !actionMeta

  useEffect(() => {
    onBusyChange(isBusy)
  }, [isBusy, onBusyChange])

  useEffect(
    () => () => {
      onBusyChange(false)
    },
    [onBusyChange],
  )

  const dialogKey = actionMeta?.action ?? 'deactivate'
  const titleText = t(`users.statusDialog.${dialogKey}.title`)
  const line1Text = t(`users.statusDialog.${dialogKey}.line1`)
  const line2Text = t(`users.statusDialog.${dialogKey}.line2`)
  const confirmLabel = t(`users.statusDialog.${dialogKey}.confirm`)
  const pendingLabel = t(`users.statusDialog.${dialogKey}.pending`)
  const confirmVariant =
    actionMeta?.action === 'activate' || actionMeta?.action === 'reactivate'
      ? 'primary'
      : 'destructive'

  const verifyLatestStatusBeforeConfirm =
    async (): Promise<PreConfirmResult> => {
      if (!onReloadStatus || !actionMeta) {
        return 'proceed'
      }

      setVerifyState('verifying')
      try {
        const nextStatus = await onReloadStatus(user.id)
        if (nextStatus === undefined) {
          setVerifyState('none')
          return 'proceed'
        }

        const normalizedNext = normalizeStatusCode(nextStatus)
        setReloadedStatus({
          propStatus,
          value: normalizedNext,
        })
        setVerifyState('none')

        const nextActionMeta = resolveUserStatusAction(
          normalizedNext,
          isOwnAccount,
        )
        if (nextActionMeta?.action !== actionMeta.action) {
          setTimeoutState('none')
          return 'changed'
        }
        return 'proceed'
      } catch (verifyError) {
        if (isUnauthorizedUserApiError(verifyError)) {
          setVerifyState('none')
          return 'unauthorized'
        }
        setVerifyState('verify-failed')
        return 'failed'
      }
    }

  const performStatusReload = async () => {
    setVerifyState('none')
    setTimeoutState('reloading')
    try {
      const nextStatus = await onReloadStatus?.(user.id)
      if (typeof nextStatus === 'string' || nextStatus === null) {
        setReloadedStatus({
          propStatus,
          value: normalizeStatusCode(nextStatus),
        })
      }
      setTimeoutState('reloaded')
    } catch (reloadError) {
      if (isUnauthorizedUserApiError(reloadError)) {
        return
      }
      setTimeoutState('reload-failed')
    }
  }

  const handleRetryVerify = async () => {
    if (submitLockRef.current || isBusy) {
      return
    }
    submitLockRef.current = true
    try {
      await verifyLatestStatusBeforeConfirm()
    } finally {
      submitLockRef.current = false
    }
  }

  const handleConfirm = async () => {
    if (submitLockRef.current || isConfirmDisabled || !actionMeta) {
      return
    }

    submitLockRef.current = true
    try {
      const checkResult = await verifyLatestStatusBeforeConfirm()
      if (checkResult !== 'proceed') {
        return
      }

      const result = await toggleMutation.mutateAsync(user.id)
      onOpenChange(false)
      toast.success(
        result.emailSent
          ? result.message
          : t(`users.statusDialog.${actionMeta.action}.successToast`),
      )
      onSuccess?.(result)
    } catch (error) {
      if (isUnauthorizedUserApiError(error)) {
        return
      }
      if (isTimeoutUserApiError(error)) {
        await performStatusReload()
        return
      }
      toast.error(
        getUserApiErrorMessage(
          error,
          t(`users.statusDialog.${actionMeta.action}.errorFallback`),
        ),
      )
    } finally {
      submitLockRef.current = false
    }
  }

  return (
    <DialogContent size="default" className="gap-4 p-6">
      <DialogHeader showCloseButton={false} className="p-0">
        <DialogTitle>{titleText}</DialogTitle>
        <DialogDescription className="space-y-1.5">
          <span className="block">{line1Text}</span>
          {targetDisplay && (
            <span
              data-slot="user-status-dialog-target"
              className="text-foreground block font-medium"
            >
              {targetDisplay}
            </span>
          )}
          <span className="block">{line2Text}</span>
        </DialogDescription>
      </DialogHeader>

      {hasStatusChanged && (
        <output
          data-slot="user-status-changed-notice"
          className="border-warning-border bg-warning text-warning-foreground block rounded-lg border px-3 py-2 text-xs leading-4"
        >
          {actionMeta
            ? t('users.statusDialog.statusChangedNotice', {
                status: liveStatus ?? t('users.common.notAvailable'),
                action: confirmLabel,
              })
            : t('users.statusDialog.unknownStatusNotice', {
                status: liveStatus ?? t('users.common.notAvailable'),
              })}
        </output>
      )}

      {verifyState === 'verifying' && (
        <output
          data-slot="user-status-verifying"
          className="text-muted-foreground flex items-center gap-2 text-xs leading-4"
        >
          <Spinner className="size-3.5" />
          <span>{t('users.statusDialog.verifyingStatus')}</span>
        </output>
      )}

      {verifyState === 'verify-failed' && (
        <div
          role="alert"
          data-slot="user-status-verify-failed"
          className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs leading-4"
        >
          <div className="flex items-start gap-2">
            <AlertCircleIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{t('users.statusDialog.verifyStatusFailed')}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="mini"
            onClick={() => {
              void handleRetryVerify()
            }}
            startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
          >
            {t('users.common.retry')}
          </Button>
        </div>
      )}

      {timeoutState === 'reloading' && (
        <output
          data-slot="user-status-timeout-reloading"
          className="text-muted-foreground flex items-center gap-2 text-xs leading-4"
        >
          <Spinner className="size-3.5" />
          <span>{t('users.statusDialog.reloadingStatus')}</span>
        </output>
      )}

      {timeoutState === 'reloaded' && !hasStatusChanged && actionMeta && (
        <output
          data-slot="user-status-timeout-reloaded"
          className="border-warning-border bg-warning text-warning-foreground block rounded-lg border px-3 py-2 text-xs leading-4"
        >
          {t('users.statusDialog.timeoutReloadNotice')}
        </output>
      )}

      {timeoutState === 'reload-failed' && (
        <div
          role="alert"
          data-slot="user-status-timeout-reload-failed"
          className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs leading-4"
        >
          <div className="flex items-start gap-2">
            <AlertCircleIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{t('users.statusDialog.timeoutReloadFailed')}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="mini"
            onClick={() => {
              void performStatusReload()
            }}
            startIcon={<RefreshCwIcon aria-hidden="true" className="size-3" />}
          >
            {t('users.statusDialog.reloadStatus')}
          </Button>
        </div>
      )}

      <DialogFooter layout="responsive" className="p-0">
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => onOpenChange(false)}
        >
          {t('users.statusDialog.cancel')}
        </Button>
        <Button
          type="button"
          variant={confirmVariant}
          loading={toggleMutation.isPending || isCheckingStatus}
          disabled={isConfirmDisabled}
          onClick={() => {
            void handleConfirm()
          }}
        >
          {toggleMutation.isPending || isCheckingStatus
            ? pendingLabel
            : confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function UserStatusDialog({
  user,
  open,
  isOwnAccount = false,
  onOpenChange,
  onReloadStatus,
  onSuccess,
}: Readonly<UserStatusDialogProps>) {
  const isBusyRef = useRef(false)
  const handleBusyChange = useCallback((busy: boolean) => {
    isBusyRef.current = busy
  }, [])

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isBusyRef.current) return
        onOpenChange(nextOpen)
      }}
    >
      {open && user ? (
        <UserStatusDialogBody
          key={user.id}
          user={user}
          isOwnAccount={isOwnAccount}
          onBusyChange={handleBusyChange}
          onOpenChange={onOpenChange}
          onReloadStatus={onReloadStatus}
          onSuccess={onSuccess}
        />
      ) : null}
    </Dialog>
  )
}

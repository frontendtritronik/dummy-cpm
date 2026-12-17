import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { formatUserTargetDisplay } from '../api/users.adapter'
import { useDeleteUserMutation } from '../api/users.queries'
import {
  getUserApiErrorMessage,
  isUnauthorizedUserApiError,
} from '../lib/user-error'

export interface UserDeleteDialogTarget {
  id: string
  username: string | null
  fullName: string | null
  email?: string | null
  roleId?: string | null
}

export interface UserDeleteDialogProps {
  user: UserDeleteDialogTarget | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: (deletedUserId: string) => void
}

export function UserDeleteDialog({
  user,
  open,
  onOpenChange,
  onDeleted,
}: Readonly<UserDeleteDialogProps>) {
  const { t } = useTranslation()
  const deleteMutation = useDeleteUserMutation()
  const deleteLockRef = useRef(false)
  const isDeleting = deleteMutation.isPending
  const targetDisplay = formatUserTargetDisplay(user)

  const handleConfirm = async () => {
    if (!user || isDeleting || deleteLockRef.current) {
      return
    }

    deleteLockRef.current = true
    try {
      await deleteMutation.mutateAsync({
        userId: user.id,
        roleId: user.roleId,
      })
      onOpenChange(false)
      toast.success(t('users.deleteDialog.successToast'))
      onDeleted?.(user.id)
    } catch (error) {
      if (isUnauthorizedUserApiError(error)) {
        return
      }
      toast.error(
        getUserApiErrorMessage(error, t('users.deleteDialog.errorFallback')),
      )
    } finally {
      deleteLockRef.current = false
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isDeleting) return
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent size="small" className="gap-4 p-6">
        <DialogHeader showCloseButton={false} className="p-0">
          <DialogTitle>{t('users.deleteDialog.title')}</DialogTitle>
          <DialogDescription className="space-y-1.5">
            <span className="block">{t('users.deleteDialog.line1')}</span>
            {targetDisplay && (
              <span
                data-slot="user-delete-dialog-target"
                className="text-foreground block font-medium"
              >
                {targetDisplay}
              </span>
            )}
            <span className="block">{t('users.deleteDialog.line2')}</span>
          </DialogDescription>
        </DialogHeader>

        <DialogFooter layout="responsive" className="p-0">
          <Button
            type="button"
            variant="outline"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
          >
            {t('users.deleteDialog.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={isDeleting}
            disabled={isDeleting}
            onClick={() => {
              void handleConfirm()
            }}
          >
            {isDeleting
              ? t('users.deleteDialog.pending')
              : t('users.deleteDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

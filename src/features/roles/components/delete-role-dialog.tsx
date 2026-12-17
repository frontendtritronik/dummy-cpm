import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useDeleteRoleMutation } from '../api/roles.queries'
import { getRoleApiErrorMessage } from '../lib/role-error'
import type { RoleSummary } from '../types/domain.type'

export interface DeleteRoleDialogProps {
  role: Pick<RoleSummary, 'id' | 'name'> | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: (roleId: string) => void
}

export function DeleteRoleDialog({
  role,
  open,
  onOpenChange,
  onDeleted,
}: Readonly<DeleteRoleDialogProps>) {
  const { t } = useTranslation()
  const deleteRoleMutation = useDeleteRoleMutation()
  const isDeleting = deleteRoleMutation.isPending

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isDeleting) return
    onOpenChange(nextOpen)
  }

  const handleConfirmDelete = async () => {
    if (!role || isDeleting) return
    try {
      await deleteRoleMutation.mutateAsync(role.id)
      toast.success(t('roles.form.toasts.deleted'))
      onOpenChange(false)
      onDeleted?.(role.id)
    } catch (error) {
      toast.error(
        getRoleApiErrorMessage(
          error,
          t('roles.form.toasts.deleteErrorFallback'),
        ),
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="small" className="gap-4 p-6">
        <DialogHeader showCloseButton={false} className="p-0">
          <DialogTitle>{t('roles.deleteDialog.title')}</DialogTitle>
          <DialogDescription>
            <span className="block">{t('roles.deleteDialog.line1')}</span>
            <span className="block">{t('roles.deleteDialog.line2')}</span>
          </DialogDescription>
        </DialogHeader>

        <DialogFooter layout="responsive" className="p-0">
          <Button
            type="button"
            variant="outline"
            disabled={isDeleting}
            onClick={() => handleOpenChange(false)}
          >
            {t('roles.deleteDialog.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={isDeleting}
            disabled={isDeleting || !role}
            onClick={() => {
              void handleConfirmDelete()
            }}
          >
            {isDeleting
              ? t('roles.deleteDialog.deleting')
              : t('roles.deleteDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

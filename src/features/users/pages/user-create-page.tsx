import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useCreateUserMutation } from '../api/users.queries'
import { UserForm } from '../components/user-form'
import type { UserFormValues, UserLoginMethod } from '../types/domain.type'

export interface UserCreatePageProps {
  onBackToList: () => void
}

const DEFAULT_USER_FORM_VALUES: UserFormValues = {
  username: '',
  loginMethod: '',
  roleId: '',
  fullName: '',
  email: '',
  phone: '',
  organization: '',
  department: '',
  position: '',
}

export function UserCreatePage({
  onBackToList,
}: Readonly<UserCreatePageProps>) {
  const { t } = useTranslation()
  const createUserMutation = useCreateUserMutation()

  const handleSubmit = async (values: UserFormValues) => {
    await createUserMutation.mutateAsync({
      ...values,
      loginMethod: values.loginMethod as UserLoginMethod,
    })
    toast.success(t('users.form.toasts.added'))
    onBackToList()
  }

  return (
    <UserForm
      mode="add"
      defaultValues={DEFAULT_USER_FORM_VALUES}
      edgeToEdge
      isSubmitting={createUserMutation.isPending}
      onSubmit={handleSubmit}
      onCancel={onBackToList}
    />
  )
}

import { useId, useMemo, useRef, useState } from 'react'
import { Controller, type FieldErrors, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  extractUserFieldErrors,
  getUserApiErrorMessage,
  isUnauthorizedUserApiError,
} from '../lib/user-error'
import {
  createUserFormResolver,
  USER_FORM_FIELDS,
  type UserFormFieldName,
} from '../lib/user-form.schema'
import { USER_LOGIN_METHODS, type UserFormValues } from '../types/domain.type'
import { cn } from '@/lib/utils'
import { RoleCombobox } from './role-combobox'

export interface UserFormProps {
  mode: 'add' | 'edit'
  defaultValues: UserFormValues
  initialRoleName?: string
  disableUsername?: boolean
  isInitialDataReady?: boolean
  edgeToEdge?: boolean
  isSubmitting?: boolean
  onSubmit: (values: UserFormValues) => Promise<void>
  onCancel: () => void
}

const STICKY_FOOTER_CLEARANCE_PX = 88
const SCROLL_EDGE_PADDING_PX = 16

function findScrollableAncestor(element: HTMLElement): HTMLElement | null {
  let parent = element.parentElement
  while (parent) {
    const { overflowY } = getComputedStyle(parent)
    const canScroll = overflowY === 'auto' || overflowY === 'scroll'
    if (canScroll && parent.scrollHeight > parent.clientHeight) {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

function focusAndScrollElement(element: HTMLElement | null) {
  if (!element) return
  element.focus({ preventScroll: true })

  const rect = element.getBoundingClientRect()
  const scrollContainer = findScrollableAncestor(element)
  if (scrollContainer) {
    const bounds = scrollContainer.getBoundingClientRect()
    const minTop = bounds.top + SCROLL_EDGE_PADDING_PX
    const maxBottom = bounds.bottom - STICKY_FOOTER_CLEARANCE_PX
    if (rect.top < minTop) {
      scrollContainer.scrollBy({
        top: rect.top - minTop,
        behavior: 'smooth',
      })
    } else if (rect.bottom > maxBottom) {
      scrollContainer.scrollBy({
        top: rect.bottom - maxBottom,
        behavior: 'smooth',
      })
    }
    return
  }

  const hasLayoutGeometry = rect.width > 0 || rect.height > 0
  const isVisibleInWindow =
    hasLayoutGeometry &&
    rect.top >= SCROLL_EDGE_PADDING_PX &&
    rect.bottom <= window.innerHeight - STICKY_FOOTER_CLEARANCE_PX

  if (!isVisibleInWindow && typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}

function getFirstInvalidField(
  errors: FieldErrors<UserFormValues>,
): UserFormFieldName | null {
  for (const fieldName of USER_FORM_FIELDS) {
    if (errors[fieldName]) {
      return fieldName
    }
  }
  return null
}

function getFirstOrderedErrorField(
  fields: readonly { field: UserFormFieldName }[],
): UserFormFieldName | null {
  for (const fieldName of USER_FORM_FIELDS) {
    if (fields.some((item) => item.field === fieldName)) {
      return fieldName
    }
  }
  return null
}

export function UserForm({
  mode,
  defaultValues,
  initialRoleName,
  disableUsername = false,
  isInitialDataReady = true,
  edgeToEdge = false,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: Readonly<UserFormProps>) {
  const { t } = useTranslation()
  const formId = useId()
  const [isRoleLookupForbidden, setIsRoleLookupForbidden] = useState(false)
  const submitLockRef = useRef(false)
  const isEditMode = mode === 'edit'

  const fieldIds: Record<UserFormFieldName, string> = {
    username: `${formId}-username`,
    loginMethod: `${formId}-login-method`,
    roleId: `${formId}-role`,
    fullName: `${formId}-full-name`,
    email: `${formId}-email`,
    phone: `${formId}-phone`,
    organization: `${formId}-organization`,
    department: `${formId}-department`,
    position: `${formId}-position`,
  }

  const errorIds: Record<UserFormFieldName, string> = {
    username: `${formId}-username-error`,
    loginMethod: `${formId}-login-method-error`,
    roleId: `${formId}-role-error`,
    fullName: `${formId}-full-name-error`,
    email: `${formId}-email-error`,
    phone: `${formId}-phone-error`,
    organization: `${formId}-organization-error`,
    department: `${formId}-department-error`,
    position: `${formId}-position-error`,
  }

  const usernameRef = useRef<HTMLInputElement | null>(null)
  const loginMethodRef = useRef<HTMLButtonElement | null>(null)
  const roleRef = useRef<HTMLButtonElement | null>(null)
  const fullNameRef = useRef<HTMLInputElement | null>(null)
  const emailRef = useRef<HTMLInputElement | null>(null)
  const phoneRef = useRef<HTMLInputElement | null>(null)
  const organizationRef = useRef<HTMLInputElement | null>(null)
  const departmentRef = useRef<HTMLInputElement | null>(null)
  const positionRef = useRef<HTMLInputElement | null>(null)

  const focusFieldByName = (fieldName: UserFormFieldName | null) => {
    switch (fieldName) {
      case 'username':
        focusAndScrollElement(usernameRef.current)
        break
      case 'loginMethod':
        focusAndScrollElement(loginMethodRef.current)
        break
      case 'roleId':
        focusAndScrollElement(roleRef.current)
        break
      case 'fullName':
        focusAndScrollElement(fullNameRef.current)
        break
      case 'email':
        focusAndScrollElement(emailRef.current)
        break
      case 'phone':
        focusAndScrollElement(phoneRef.current)
        break
      case 'organization':
        focusAndScrollElement(organizationRef.current)
        break
      case 'department':
        focusAndScrollElement(departmentRef.current)
        break
      case 'position':
        focusAndScrollElement(positionRef.current)
        break
      default:
        break
    }
  }

  const resolver = useMemo(
    () =>
      createUserFormResolver(
        {
          usernameRequired: t('users.form.validation.usernameRequired'),
          usernameInvalid: t('users.form.validation.usernameInvalid'),
          loginMethodRequired: t('users.form.validation.loginMethodRequired'),
          roleRequired: t('users.form.validation.roleRequired'),
          roleInvalid: t('users.form.validation.roleInvalid'),
          fullNameRequired: t('users.form.validation.fullNameRequired'),
          fullNameInvalid: t('users.form.validation.fullNameInvalid'),
          emailRequired: t('users.form.validation.emailRequired'),
          emailInvalid: t('users.form.validation.emailInvalid'),
          phoneRequired: t('users.form.validation.phoneRequired'),
          phoneInvalid: t('users.form.validation.phoneInvalid'),
          organizationRequired: t('users.form.validation.organizationRequired'),
          organizationInvalid: t('users.form.validation.organizationInvalid'),
          departmentRequired: t('users.form.validation.departmentRequired'),
          departmentInvalid: t('users.form.validation.departmentInvalid'),
          positionRequired: t('users.form.validation.positionRequired'),
          positionInvalid: t('users.form.validation.positionInvalid'),
        },
        mode,
      ),
    [mode, t],
  )

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<UserFormValues>({
    defaultValues,
    resolver,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  })

  const isSaveDisabled =
    isSubmitting || isRoleLookupForbidden || !isInitialDataReady

  const handleValidSubmit = async (values: UserFormValues) => {
    if (submitLockRef.current || isSaveDisabled) {
      return
    }

    submitLockRef.current = true
    try {
      await onSubmit(values)
    } catch (error) {
      if (isUnauthorizedUserApiError(error)) {
        return
      }

      const mappedFieldErrors = extractUserFieldErrors(error)
      if (mappedFieldErrors.length > 0) {
        for (const item of mappedFieldErrors) {
          setError(item.field, {
            type: 'server',
            message: item.message,
          })
        }
        focusFieldByName(getFirstOrderedErrorField(mappedFieldErrors))
        return
      }

      toast.error(
        getUserApiErrorMessage(error, t('users.form.toasts.saveErrorFallback')),
      )
    } finally {
      submitLockRef.current = false
    }
  }

  const handleInvalidSubmit = (fieldErrors: FieldErrors<UserFormValues>) => {
    focusFieldByName(getFirstInvalidField(fieldErrors))
  }

  const pageTitle =
    mode === 'edit' ? t('users.form.editTitle') : t('users.form.addTitle')

  return (
    <section
      className={cn(
        'flex flex-col',
        edgeToEdge ? '-m-6 min-h-[calc(100%+3rem)]' : 'w-full gap-6',
      )}
    >
      <header className={edgeToEdge ? 'px-6 pt-6' : undefined}>
        <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
          {pageTitle}
        </h1>
      </header>

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(handleValidSubmit, handleInvalidSubmit)(event)
        }}
        className="flex flex-1 flex-col"
      >
        <div
          className={cn(
            'bg-card flex flex-1 flex-col gap-6',
            edgeToEdge ? 'p-6 pb-8' : 'pb-6',
          )}
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[320px_1fr]">
            <div>
              <h2 className="text-muted-foreground text-base leading-6 font-normal">
                {t('users.form.sections.accountPermissions')}
              </h2>
            </div>

            <FieldGroup className="gap-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Field data-invalid={Boolean(errors.username) || undefined}>
                  <FieldLabel htmlFor={fieldIds.username} required>
                    {t('users.form.fields.username')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="username"
                    render={({ field }) => (
                      <Input
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          usernameRef.current = element
                        }}
                        onChange={(event) => {
                          if (errors.username?.type === 'server') {
                            clearErrors('username')
                          }
                          field.onChange(event)
                        }}
                        id={fieldIds.username}
                        size="default"
                        className="scroll-mb-24"
                        placeholder={t('users.form.fields.usernamePlaceholder')}
                        disabled={isSubmitting || disableUsername || isEditMode}
                        aria-invalid={Boolean(errors.username) || undefined}
                        aria-describedby={
                          errors.username ? errorIds.username : undefined
                        }
                      />
                    )}
                  />
                  <FieldError
                    id={errorIds.username}
                    errors={errors.username ? [errors.username] : undefined}
                  />
                </Field>

                <Field data-invalid={Boolean(errors.loginMethod) || undefined}>
                  <FieldLabel htmlFor={fieldIds.loginMethod} required>
                    {t('users.form.fields.loginMethod')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="loginMethod"
                    render={({ field }) => (
                      <Select
                        disabled={isSubmitting || isEditMode}
                        value={field.value || null}
                        onValueChange={(nextValue) => {
                          if (errors.loginMethod?.type === 'server') {
                            clearErrors('loginMethod')
                          }
                          field.onChange(nextValue ?? '')
                        }}
                      >
                        <SelectTrigger
                          ref={(element) => {
                            loginMethodRef.current = element
                          }}
                          id={fieldIds.loginMethod}
                          size="default"
                          className="w-full scroll-mb-24"
                          disabled={isSubmitting || isEditMode}
                          onBlur={field.onBlur}
                          aria-invalid={
                            Boolean(errors.loginMethod) || undefined
                          }
                          aria-describedby={
                            errors.loginMethod
                              ? errorIds.loginMethod
                              : undefined
                          }
                        >
                          <SelectValue
                            placeholder={t(
                              'users.form.fields.loginMethodPlaceholder',
                            )}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {USER_LOGIN_METHODS.map((method) => (
                            <SelectItem key={method} value={method}>
                              {method}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError
                    id={errorIds.loginMethod}
                    errors={
                      errors.loginMethod ? [errors.loginMethod] : undefined
                    }
                  />
                </Field>
              </div>

              <Field data-invalid={Boolean(errors.roleId) || undefined}>
                <FieldLabel htmlFor={fieldIds.roleId} required>
                  {t('users.form.fields.role')}
                </FieldLabel>
                <Controller
                  control={control}
                  name="roleId"
                  render={({ field }) => (
                    <RoleCombobox
                      id={fieldIds.roleId}
                      onTriggerRef={(element) => {
                        roleRef.current = element
                      }}
                      value={field.value}
                      initialRoleName={initialRoleName}
                      onChange={(nextRoleId) => {
                        if (errors.roleId?.type === 'server') {
                          clearErrors('roleId')
                        }
                        field.onChange(nextRoleId)
                      }}
                      onBlur={field.onBlur}
                      disabled={isSubmitting}
                      invalid={Boolean(errors.roleId)}
                      ariaDescribedBy={
                        errors.roleId ? errorIds.roleId : undefined
                      }
                      onForbiddenChange={setIsRoleLookupForbidden}
                    />
                  )}
                />
                <FieldError
                  id={errorIds.roleId}
                  errors={errors.roleId ? [errors.roleId] : undefined}
                />
              </Field>
            </FieldGroup>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[320px_1fr]">
            <div>
              <h2 className="text-muted-foreground text-base leading-6 font-normal">
                {t('users.form.sections.contactInfo')}
              </h2>
            </div>

            <FieldGroup className="gap-6">
              <Field data-invalid={Boolean(errors.fullName) || undefined}>
                <FieldLabel htmlFor={fieldIds.fullName} required>
                  {t('users.form.fields.fullName')}
                </FieldLabel>
                <Controller
                  control={control}
                  name="fullName"
                  render={({ field }) => (
                    <Input
                      {...field}
                      ref={(element) => {
                        field.ref(element)
                        fullNameRef.current = element
                      }}
                      onChange={(event) => {
                        if (errors.fullName?.type === 'server') {
                          clearErrors('fullName')
                        }
                        field.onChange(event)
                      }}
                      id={fieldIds.fullName}
                      size="default"
                      className="scroll-mb-24"
                      placeholder={t('users.form.fields.fullNamePlaceholder')}
                      disabled={isSubmitting || isEditMode}
                      aria-invalid={Boolean(errors.fullName) || undefined}
                      aria-describedby={
                        errors.fullName ? errorIds.fullName : undefined
                      }
                    />
                  )}
                />
                <FieldError
                  id={errorIds.fullName}
                  errors={errors.fullName ? [errors.fullName] : undefined}
                />
              </Field>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Field data-invalid={Boolean(errors.email) || undefined}>
                  <FieldLabel htmlFor={fieldIds.email} required>
                    {t('users.form.fields.email')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="email"
                    render={({ field }) => (
                      <Input
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          emailRef.current = element
                        }}
                        onChange={(event) => {
                          if (errors.email?.type === 'server') {
                            clearErrors('email')
                          }
                          field.onChange(event)
                        }}
                        id={fieldIds.email}
                        type="email"
                        size="default"
                        className="scroll-mb-24"
                        placeholder={t('users.form.fields.emailPlaceholder')}
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.email) || undefined}
                        aria-describedby={
                          errors.email ? errorIds.email : undefined
                        }
                      />
                    )}
                  />
                  <FieldError
                    id={errorIds.email}
                    errors={errors.email ? [errors.email] : undefined}
                  />
                </Field>

                <Field data-invalid={Boolean(errors.phone) || undefined}>
                  <FieldLabel htmlFor={fieldIds.phone} required>
                    {t('users.form.fields.phone')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="phone"
                    render={({ field }) => (
                      <Input
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          phoneRef.current = element
                        }}
                        onChange={(event) => {
                          if (errors.phone?.type === 'server') {
                            clearErrors('phone')
                          }
                          field.onChange(event)
                        }}
                        id={fieldIds.phone}
                        type="tel"
                        inputMode="tel"
                        prefix={t('users.form.fields.phonePrefix')}
                        size="default"
                        className="scroll-mb-24"
                        placeholder={t('users.form.fields.phonePlaceholder')}
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.phone) || undefined}
                        aria-describedby={
                          errors.phone ? errorIds.phone : undefined
                        }
                      />
                    )}
                  />
                  <FieldError
                    id={errorIds.phone}
                    errors={errors.phone ? [errors.phone] : undefined}
                  />
                </Field>
              </div>
            </FieldGroup>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[320px_1fr]">
            <div>
              <h2 className="text-muted-foreground text-base leading-6 font-normal">
                {t('users.form.sections.workDetails')}
              </h2>
            </div>

            <FieldGroup className="gap-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Field data-invalid={Boolean(errors.organization) || undefined}>
                  <FieldLabel htmlFor={fieldIds.organization} required>
                    {t('users.form.fields.organization')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="organization"
                    render={({ field }) => (
                      <Input
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          organizationRef.current = element
                        }}
                        onChange={(event) => {
                          if (errors.organization?.type === 'server') {
                            clearErrors('organization')
                          }
                          field.onChange(event)
                        }}
                        id={fieldIds.organization}
                        size="default"
                        className="scroll-mb-24"
                        placeholder={t(
                          'users.form.fields.organizationPlaceholder',
                        )}
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.organization) || undefined}
                        aria-describedby={
                          errors.organization
                            ? errorIds.organization
                            : undefined
                        }
                      />
                    )}
                  />
                  <FieldError
                    id={errorIds.organization}
                    errors={
                      errors.organization ? [errors.organization] : undefined
                    }
                  />
                </Field>

                <Field data-invalid={Boolean(errors.department) || undefined}>
                  <FieldLabel htmlFor={fieldIds.department} required>
                    {t('users.form.fields.department')}
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="department"
                    render={({ field }) => (
                      <Input
                        {...field}
                        ref={(element) => {
                          field.ref(element)
                          departmentRef.current = element
                        }}
                        onChange={(event) => {
                          if (errors.department?.type === 'server') {
                            clearErrors('department')
                          }
                          field.onChange(event)
                        }}
                        id={fieldIds.department}
                        size="default"
                        className="scroll-mb-24"
                        placeholder={t(
                          'users.form.fields.departmentPlaceholder',
                        )}
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.department) || undefined}
                        aria-describedby={
                          errors.department ? errorIds.department : undefined
                        }
                      />
                    )}
                  />
                  <FieldError
                    id={errorIds.department}
                    errors={errors.department ? [errors.department] : undefined}
                  />
                </Field>
              </div>

              <Field data-invalid={Boolean(errors.position) || undefined}>
                <FieldLabel htmlFor={fieldIds.position} required>
                  {t('users.form.fields.position')}
                </FieldLabel>
                <Controller
                  control={control}
                  name="position"
                  render={({ field }) => (
                    <Input
                      {...field}
                      ref={(element) => {
                        field.ref(element)
                        positionRef.current = element
                      }}
                      onChange={(event) => {
                        if (errors.position?.type === 'server') {
                          clearErrors('position')
                        }
                        field.onChange(event)
                      }}
                      id={fieldIds.position}
                      size="default"
                      className="scroll-mb-24"
                      placeholder={t('users.form.fields.positionPlaceholder')}
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.position) || undefined}
                      aria-describedby={
                        errors.position ? errorIds.position : undefined
                      }
                    />
                  )}
                />
                <FieldError
                  id={errorIds.position}
                  errors={errors.position ? [errors.position] : undefined}
                />
              </Field>
            </FieldGroup>
          </div>
        </div>

        <footer
          className={cn(
            'border-border bg-background sticky z-10 border-t p-4',
            edgeToEdge ? '-bottom-6' : 'bottom-0',
          )}
        >
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="default"
              disabled={isSubmitting}
              onClick={onCancel}
            >
              {t('users.form.buttons.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="default"
              loading={isSubmitting}
              disabled={isSaveDisabled}
            >
              {isSubmitting
                ? t('users.form.buttons.saving')
                : t('users.form.buttons.save')}
            </Button>
          </div>
        </footer>
      </form>
    </section>
  )
}

import { useId, useMemo, useRef } from 'react'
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
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  getRoleApiErrorMessage,
  isDuplicateRoleNameError,
} from '../lib/role-error'
import { createRoleFormResolver } from '../lib/role-form.schema'
import type { RoleFeatureCategory, RoleFormValues } from '../types/domain.type'
import { AccessPrivilegesPicker } from './access-privileges-picker'

export interface RoleFormProps {
  mode: 'add' | 'edit'
  defaultValues: RoleFormValues
  categories: readonly RoleFeatureCategory[]
  isCatalogLoading?: boolean
  catalogError?: Error | null
  onRetryCatalog?: () => void
  isSubmitting?: boolean
  onSubmit: (values: RoleFormValues) => Promise<void>
  onCancel: () => void
}

function focusAndScrollElement(element: HTMLElement | null) {
  if (!element) return
  element.focus({ preventScroll: true })
  if (typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function getFirstInvalidField(
  errors: FieldErrors<RoleFormValues>,
): keyof RoleFormValues | null {
  if (errors.name) return 'name'
  if (errors.description) return 'description'
  if (errors.featuresId) return 'featuresId'
  return null
}

export function RoleForm({
  mode,
  defaultValues,
  categories,
  isCatalogLoading = false,
  catalogError = null,
  onRetryCatalog,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: Readonly<RoleFormProps>) {
  const { t } = useTranslation()
  const formId = useId()
  const nameId = `${formId}-name`
  const nameErrorId = `${formId}-name-error`
  const descriptionId = `${formId}-description`
  const descriptionErrorId = `${formId}-description-error`
  const permissionsErrorId = `${formId}-permissions-error`

  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null)
  const accessSelectAllRef = useRef<HTMLSpanElement | null>(null)

  const resolver = useMemo(
    () =>
      createRoleFormResolver({
        nameRequired: t('roles.form.validation.nameRequired'),
        nameInvalid: t('roles.form.validation.nameInvalid'),
        descriptionRequired: t('roles.form.validation.descriptionRequired'),
        descriptionInvalid: t('roles.form.validation.descriptionInvalid'),
        permissionsRequired: t('roles.form.validation.permissionsRequired'),
      }),
    [t],
  )

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RoleFormValues>({
    defaultValues,
    resolver,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  })

  const isCatalogReady =
    !isCatalogLoading &&
    !catalogError &&
    categories.some((category) => category.features.length > 0)
  const isSaveDisabled = isSubmitting || !isCatalogReady

  const handleValidSubmit = async (values: RoleFormValues) => {
    if (isSubmitting || !isCatalogReady) return

    try {
      await onSubmit(values)
    } catch (error) {
      if (isDuplicateRoleNameError(error)) {
        setError('name', {
          type: 'server',
          message: getRoleApiErrorMessage(
            error,
            t('roles.form.validation.duplicateName'),
          ),
        })
        focusAndScrollElement(nameInputRef.current)
        return
      }

      toast.error(
        getRoleApiErrorMessage(error, t('roles.form.toasts.saveErrorFallback')),
      )
    }
  }

  const handleInvalidSubmit = (fieldErrors: FieldErrors<RoleFormValues>) => {
    const firstField = getFirstInvalidField(fieldErrors)
    if (firstField === 'name') {
      focusAndScrollElement(nameInputRef.current)
      return
    }
    if (firstField === 'description') {
      focusAndScrollElement(descriptionRef.current)
      return
    }
    if (firstField === 'featuresId') {
      focusAndScrollElement(accessSelectAllRef.current)
    }
  }

  const pageTitle =
    mode === 'edit' ? t('roles.form.editTitle') : t('roles.form.addTitle')

  return (
    <section className="flex w-full flex-col gap-6">
      <header>
        <h1 className="text-foreground text-2xl leading-8 font-bold tracking-tight">
          {pageTitle}
        </h1>
      </header>

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(handleValidSubmit, handleInvalidSubmit)(event)
        }}
        className="flex flex-col gap-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[320px_1fr]">
          <div>
            <h2 className="text-muted-foreground text-base font-normal">
              {t('roles.form.generalInfo')}
            </h2>
          </div>

          <FieldGroup className="gap-6">
            <Field data-invalid={Boolean(errors.name) || undefined}>
              <FieldLabel htmlFor={nameId} required>
                {t('roles.form.fields.roleName')}
              </FieldLabel>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Input
                    {...field}
                    ref={(element) => {
                      field.ref(element)
                      nameInputRef.current = element
                    }}
                    onChange={(event) => {
                      if (errors.name?.type === 'server') {
                        clearErrors('name')
                      }
                      field.onChange(event)
                    }}
                    id={nameId}
                    placeholder={t('roles.form.fields.roleNamePlaceholder')}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.name) || undefined}
                    aria-describedby={errors.name ? nameErrorId : undefined}
                  />
                )}
              />
              <FieldError
                id={nameErrorId}
                errors={errors.name ? [errors.name] : undefined}
              />
            </Field>

            <Field data-invalid={Boolean(errors.description) || undefined}>
              <FieldLabel htmlFor={descriptionId} required>
                {t('roles.form.fields.description')}
              </FieldLabel>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <Textarea
                    {...field}
                    ref={(element) => {
                      field.ref(element)
                      descriptionRef.current = element
                    }}
                    id={descriptionId}
                    rows={3}
                    placeholder={t('roles.form.fields.descriptionPlaceholder')}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.description) || undefined}
                    aria-describedby={
                      errors.description ? descriptionErrorId : undefined
                    }
                  />
                )}
              />
              <FieldError
                id={descriptionErrorId}
                errors={errors.description ? [errors.description] : undefined}
              />
            </Field>
          </FieldGroup>
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[320px_1fr]">
          <div>
            <h2 className="text-muted-foreground text-base font-normal">
              {t('roles.form.accessPrivileges')}
            </h2>
          </div>

          <Field data-invalid={Boolean(errors.featuresId) || undefined}>
            <Controller
              control={control}
              name="featuresId"
              render={({ field }) => (
                <AccessPrivilegesPicker
                  categories={categories}
                  selectedIds={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  isLoading={isCatalogLoading}
                  error={catalogError}
                  onRetry={onRetryCatalog}
                  hasError={Boolean(errors.featuresId)}
                  errorMessageId={permissionsErrorId}
                  selectAllRef={accessSelectAllRef}
                />
              )}
            />
            <FieldError
              id={permissionsErrorId}
              errors={errors.featuresId ? [errors.featuresId] : undefined}
            />
          </Field>
        </div>

        <footer className="border-border flex items-center justify-end gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            {t('roles.form.buttons.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            disabled={isSaveDisabled}
          >
            {isSubmitting
              ? t('roles.form.buttons.saving')
              : t('roles.form.buttons.save')}
          </Button>
        </footer>
      </form>
    </section>
  )
}

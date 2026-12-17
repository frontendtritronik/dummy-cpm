import { CircleAlertIcon, XIcon } from 'lucide-react'
import type { ComponentProps, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertActions,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import type { JobConfigurationFieldKey } from '../lib/jobs-error'
import type {
  JobConfigurationFormValues,
  ObservabilityJobDetail,
} from '../types/domain.type'

export type JobConfigurationBannerState =
  | {
      kind: 'generic'
      message: string
    }
  | {
      kind: 'forbidden_edit'
      message: string
    }
  | {
      kind: 'not_found'
      message: string
    }
  | {
      kind: 'conflict'
      message: string
    }

export interface JobConfigurationPanelProps {
  canUpdateJob: boolean
  isEditLocked: boolean
  draft: JobConfigurationFormValues
  draftTagInput: string
  fieldErrors: Partial<Record<JobConfigurationFieldKey, string>>
  isDirty: boolean
  isSaving: boolean
  banner: JobConfigurationBannerState | null
  conflictReviewOpen: boolean
  conflictReviewDetail: ObservabilityJobDetail | null
  isLoadingConflictReview: boolean
  conflictReviewError: boolean
  jobNameInputRef: RefObject<HTMLInputElement | null>
  descriptionInputRef: RefObject<HTMLTextAreaElement | null>
  tagsInputRef: RefObject<HTMLInputElement | null>
  onJobNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onDraftTagInputChange: (value: string) => void
  onAddTag: () => void
  onRemoveTag: (tag: string) => void
  onSave: () => void
  onReviewLatestValues: () => void
  onContinueEditingAfterConflict: () => void
  onBackToJobList: () => void
}

function JobConfigurationBanner({
  banner,
  isLoadingConflictReview,
  isSaving,
  onReviewLatestValues,
  onBackToJobList,
}: Readonly<{
  banner: JobConfigurationBannerState | null
  isLoadingConflictReview: boolean
  isSaving: boolean
  onReviewLatestValues: () => void
  onBackToJobList: () => void
}>) {
  const { t } = useTranslation()
  if (!banner) return null

  let actions = null
  if (banner.kind === 'conflict') {
    actions = (
      <AlertActions>
        <AlertAction
          onClick={onReviewLatestValues}
          disabled={isLoadingConflictReview || isSaving}
        >
          {t(
            'monitoring.jobs.detail.configuration.saveErrors.reviewLatestValues',
          )}
        </AlertAction>
      </AlertActions>
    )
  } else if (banner.kind === 'not_found') {
    actions = (
      <AlertActions>
        <AlertAction onClick={onBackToJobList}>
          {t('monitoring.jobs.detail.state.backToJobList')}
        </AlertAction>
      </AlertActions>
    )
  }

  return (
    <Alert
      variant={banner.kind === 'conflict' ? 'warning' : 'error'}
      data-testid="job-configuration-save-banner"
    >
      <AlertIcon>
        <CircleAlertIcon aria-hidden="true" />
      </AlertIcon>
      <AlertDescription>{banner.message}</AlertDescription>
      {actions}
    </Alert>
  )
}

function ConflictReviewBody({
  conflictReviewDetail,
  isLoadingConflictReview,
  conflictReviewError,
  notAvailable,
  onContinueEditingAfterConflict,
}: Readonly<{
  conflictReviewDetail: ObservabilityJobDetail | null
  isLoadingConflictReview: boolean
  conflictReviewError: boolean
  notAvailable: string
  onContinueEditingAfterConflict: () => void
}>) {
  const { t } = useTranslation()

  if (isLoadingConflictReview) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Spinner className="size-4" />
        <span>{t('monitoring.jobs.detail.configuration.saving')}</span>
      </div>
    )
  }

  if (conflictReviewError) {
    return (
      <p className="text-destructive-text text-sm">
        {t('monitoring.jobs.detail.configuration.saveErrors.reviewFailed')}
      </p>
    )
  }

  if (!conflictReviewDetail) return null

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div>
        <span className="text-muted-foreground font-medium">
          {`${t('monitoring.jobs.detail.configuration.conflictReview.jobNameLabel')}: `}
        </span>
        <span className="text-foreground">{conflictReviewDetail.jobName}</span>
      </div>
      <div>
        <span className="text-muted-foreground font-medium">
          {`${t('monitoring.jobs.detail.configuration.conflictReview.descriptionLabel')}: `}
        </span>
        <span className="text-foreground whitespace-pre-wrap">
          {conflictReviewDetail.description ?? notAvailable}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground font-medium">
          {`${t('monitoring.jobs.detail.configuration.conflictReview.tagsLabel')}: `}
        </span>
        {conflictReviewDetail.tags.length > 0 ? (
          conflictReviewDetail.tags.map((tag) => (
            <Badge key={tag} variant="outline" roundness="default">
              {tag}
            </Badge>
          ))
        ) : (
          <span className="text-muted-foreground">{notAvailable}</span>
        )}
      </div>
      <div className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="small"
          onClick={onContinueEditingAfterConflict}
        >
          {t(
            'monitoring.jobs.detail.configuration.conflictReview.continueEditing',
          )}
        </Button>
      </div>
    </div>
  )
}

function ConflictReviewPanel({
  conflictReviewOpen,
  conflictReviewDetail,
  isLoadingConflictReview,
  conflictReviewError,
  notAvailable,
  onContinueEditingAfterConflict,
}: Readonly<{
  conflictReviewOpen: boolean
  conflictReviewDetail: ObservabilityJobDetail | null
  isLoadingConflictReview: boolean
  conflictReviewError: boolean
  notAvailable: string
  onContinueEditingAfterConflict: () => void
}>) {
  const { t } = useTranslation()
  if (!conflictReviewOpen) return null

  return (
    <div
      data-testid="job-configuration-conflict-review"
      className="border-border bg-background flex flex-col gap-3 rounded-lg border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AlertTitle>
          {t('monitoring.jobs.detail.configuration.conflictReview.title')}
        </AlertTitle>
        {conflictReviewDetail ? (
          <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
            <span>
              {t(
                'monitoring.jobs.detail.configuration.conflictReview.revisionLabel',
                { revision: conflictReviewDetail.metadataRevision },
              )}
            </span>
            {conflictReviewDetail.lastModifiedBy ? (
              <span>
                {t(
                  'monitoring.jobs.detail.configuration.conflictReview.lastModifiedByLabel',
                  { actor: conflictReviewDetail.lastModifiedBy },
                )}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConflictReviewBody
        conflictReviewDetail={conflictReviewDetail}
        isLoadingConflictReview={isLoadingConflictReview}
        conflictReviewError={conflictReviewError}
        notAvailable={notAvailable}
        onContinueEditingAfterConflict={onContinueEditingAfterConflict}
      />
    </div>
  )
}

function JobTagsField({
  canUpdateJob,
  isSaving,
  isEditLocked,
  tags,
  draftTagInput,
  tagsError,
  tagsInputRef,
  notAvailable,
  onDraftTagInputChange,
  onAddTag,
  onRemoveTag,
}: Readonly<{
  canUpdateJob: boolean
  isSaving: boolean
  isEditLocked: boolean
  tags: readonly string[]
  draftTagInput: string
  tagsError?: string
  tagsInputRef: RefObject<HTMLInputElement | null>
  notAvailable: string
  onDraftTagInputChange: (value: string) => void
  onAddTag: () => void
  onRemoveTag: (tag: string) => void
}>) {
  const { t } = useTranslation()

  if (!canUpdateJob) {
    return (
      <Field data-invalid={Boolean(tagsError) || undefined}>
        <FieldLabel>
          {t('monitoring.jobs.detail.configuration.tagsLabel')}
        </FieldLabel>
        {tags.length > 0 ? (
          <div
            data-testid="job-configuration-tags-list"
            className="flex flex-wrap gap-2"
          >
            {tags.map((tag) => (
              <Badge key={tag} variant="outline" roundness="default">
                {tag}
              </Badge>
            ))}
          </div>
        ) : (
          <span
            data-testid="job-configuration-tags-empty"
            className="text-muted-foreground text-sm"
          >
            {notAvailable}
          </span>
        )}
      </Field>
    )
  }

  const locked = isSaving || isEditLocked

  return (
    <Field data-invalid={Boolean(tagsError) || undefined}>
      <FieldLabel htmlFor="job-config-tags">
        {t('monitoring.jobs.detail.configuration.tagsLabel')}
      </FieldLabel>

      <InputGroup
        size="default"
        className={cn(
          'py-0 has-[[data-align=inline-end]_button]:pr-0.5',
          !locked &&
            'has-disabled:bg-input has-disabled:pointer-events-auto has-disabled:cursor-auto has-disabled:opacity-100',
        )}
      >
        <InputGroupInput
          id="job-config-tags"
          ref={tagsInputRef}
          value={draftTagInput}
          onChange={(event) => onDraftTagInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.stopPropagation()
              onAddTag()
            }
          }}
          placeholder={t(
            'monitoring.jobs.detail.configuration.tagsPlaceholder',
          )}
          disabled={locked}
          aria-invalid={Boolean(tagsError) || undefined}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            variant="secondary"
            size="default"
            onClick={onAddTag}
            disabled={locked || draftTagInput.trim().length === 0}
            className="h-9 gap-2 rounded-lg px-3 py-1.5 text-base leading-6 font-medium shadow-none"
          >
            {t('monitoring.jobs.detail.configuration.addTag')}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      {tagsError ? <FieldError>{tagsError}</FieldError> : null}

      {tags.length > 0 ? (
        <div
          data-testid="job-configuration-tags-list"
          className="flex flex-wrap gap-2"
        >
          {tags.map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              roundness="default"
              className="gap-1.5 pr-1"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(tag)}
                disabled={locked}
                aria-label={t(
                  'monitoring.jobs.detail.configuration.removeTagAriaLabel',
                  { tag },
                )}
                className="text-muted-foreground hover:text-secondary-foreground focus-visible:outline-ring-primary inline-flex size-4 cursor-pointer items-center justify-center rounded-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid disabled:pointer-events-none disabled:opacity-50"
              >
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
    </Field>
  )
}

export function JobConfigurationPanel({
  canUpdateJob,
  isEditLocked,
  draft,
  draftTagInput,
  fieldErrors,
  isDirty,
  isSaving,
  banner,
  conflictReviewOpen,
  conflictReviewDetail,
  isLoadingConflictReview,
  conflictReviewError,
  jobNameInputRef,
  descriptionInputRef,
  tagsInputRef,
  onJobNameChange,
  onDescriptionChange,
  onDraftTagInputChange,
  onAddTag,
  onRemoveTag,
  onSave,
  onReviewLatestValues,
  onContinueEditingAfterConflict,
  onBackToJobList,
}: Readonly<JobConfigurationPanelProps>) {
  const { t } = useTranslation()
  const notAvailable = t('monitoring.common.notAvailable')
  const fieldsDisabled = !canUpdateJob || isSaving || isEditLocked

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = (
    event,
  ) => {
    event.preventDefault()
    if (!canUpdateJob || isSaving || isEditLocked || !isDirty) {
      return
    }
    onSave()
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      data-slot="job-configuration-form"
      data-testid="job-configuration-form"
      className="flex flex-1 flex-col justify-between"
    >
      <div className="p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Left column title */}
          <div className="w-full shrink-0 lg:w-90">
            <h2 className="text-muted-foreground text-base leading-6 font-medium">
              {t('monitoring.jobs.detail.configuration.sectionTitle')}
            </h2>
          </div>

          {/* Right column fields & save alerts */}
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <JobConfigurationBanner
              banner={banner}
              isLoadingConflictReview={isLoadingConflictReview}
              isSaving={isSaving}
              onReviewLatestValues={onReviewLatestValues}
              onBackToJobList={onBackToJobList}
            />

            <ConflictReviewPanel
              conflictReviewOpen={conflictReviewOpen}
              conflictReviewDetail={conflictReviewDetail}
              isLoadingConflictReview={isLoadingConflictReview}
              conflictReviewError={conflictReviewError}
              notAvailable={notAvailable}
              onContinueEditingAfterConflict={onContinueEditingAfterConflict}
            />

            {/* Job Name */}
            <Field data-invalid={Boolean(fieldErrors.jobName) || undefined}>
              <FieldLabel htmlFor="job-config-name">
                {t('monitoring.jobs.detail.configuration.jobNameLabel')}
                {canUpdateJob ? (
                  <span
                    aria-hidden="true"
                    className="text-destructive-text ml-0.5"
                  >
                    *
                  </span>
                ) : null}
              </FieldLabel>
              <Input
                id="job-config-name"
                ref={jobNameInputRef}
                size="default"
                fullWidth
                value={draft.jobName}
                onChange={(event) => onJobNameChange(event.target.value)}
                placeholder={t(
                  'monitoring.jobs.detail.configuration.jobNamePlaceholder',
                )}
                disabled={fieldsDisabled}
                aria-required={canUpdateJob ? true : undefined}
                aria-invalid={Boolean(fieldErrors.jobName) || undefined}
              />
              {fieldErrors.jobName ? (
                <FieldError>{fieldErrors.jobName}</FieldError>
              ) : null}
            </Field>

            {/* Job Description */}
            <Field data-invalid={Boolean(fieldErrors.description) || undefined}>
              <FieldLabel htmlFor="job-config-description">
                {t('monitoring.jobs.detail.configuration.descriptionLabel')}
              </FieldLabel>
              <Textarea
                id="job-config-description"
                ref={descriptionInputRef}
                fullWidth
                rows={5}
                className="h-38 min-h-38"
                resize={canUpdateJob ? 'vertical' : 'none'}
                value={draft.description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                placeholder={
                  canUpdateJob
                    ? t(
                        'monitoring.jobs.detail.configuration.descriptionPlaceholder',
                      )
                    : notAvailable
                }
                disabled={fieldsDisabled}
                aria-invalid={Boolean(fieldErrors.description) || undefined}
              />
              {fieldErrors.description ? (
                <FieldError>{fieldErrors.description}</FieldError>
              ) : null}
            </Field>

            {/* Tags */}
            <JobTagsField
              canUpdateJob={canUpdateJob}
              isSaving={isSaving}
              isEditLocked={isEditLocked}
              tags={draft.tags}
              draftTagInput={draftTagInput}
              tagsError={fieldErrors.tags}
              tagsInputRef={tagsInputRef}
              notAvailable={notAvailable}
              onDraftTagInputChange={onDraftTagInputChange}
              onAddTag={onAddTag}
              onRemoveTag={onRemoveTag}
            />
          </div>
        </div>
      </div>

      {/* Section Footer — Operator only */}
      {canUpdateJob ? (
        <div
          data-testid="job-configuration-footer"
          className="border-border bg-background sticky bottom-0 flex items-center justify-end border-t p-4"
        >
          <Button
            type="submit"
            variant="primary"
            disabled={!isDirty || isSaving || isEditLocked}
            loading={isSaving}
            loadingPosition="left"
            loadingIcon={<Spinner className="text-primary-foreground size-4" />}
          >
            {isSaving
              ? t('monitoring.jobs.detail.configuration.saving')
              : t('monitoring.jobs.detail.configuration.save')}
          </Button>
        </div>
      ) : null}
    </form>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { CircleAlertIcon, FileSearchIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AccessDeniedState } from '@/components/app-shell'
import { Alert, AlertDescription, AlertIcon } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Tabs,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { authSession, useAuthSession, useCan } from '@/features/auth'
import {
  type JobDetailInstanceSort,
  type JobDetailInstanceSortableField,
  JobDetailInstancesTable,
  useMonitoringJobInstancesDetailQuery,
} from '@/features/instances'
import {
  isForbiddenApiError,
  isNotFoundApiError,
  isUnauthorizedApiError,
} from '@/lib/observability-problem'
import {
  toJobConfigurationBaseline,
  toObservabilityJobDetailModel,
} from '../api/job-detail.adapter'
import { fetchMonitoringJobDetail } from '../api/job-detail.api'
import {
  invalidateMonitoringJobsListsForEpoch,
  syncMonitoringJobDetailCache,
  useMonitoringJobDetailQuery,
  useUpdateMonitoringJobMutation,
} from '../api/job-detail.queries'
import {
  type JobConfigurationBannerState,
  JobConfigurationPanel,
} from '../components/job-configuration-panel'
import { JobSummaryHeader } from '../components/job-summary-header'
import {
  areTagArraysEqual,
  buildPatchJobMetadataPayload,
  isJobConfigurationDirty,
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_NAME_MAX_LENGTH,
  JOB_TAG_MAX_LENGTH,
  type JobConfigurationValidationErrorCode,
  normalizeDraftDescription,
  reconcileConflictConfiguration,
  tryAddJobTag,
  validateJobConfigurationForSave,
} from '../lib/job-configuration-form.schema'
import { isValidJobUuid } from '../lib/job-detail-search.schema'
import {
  type JobConfigurationFieldKey,
  type MonitoringJobSaveErrorResolution,
  resolveMonitoringJobSaveError,
} from '../lib/jobs-error'
import type { ObservabilityFieldErrorDTO } from '../types/api.type'
import type {
  JobConfigurationFormValues,
  ObservabilityJobDetail,
} from '../types/domain.type'

export interface JobDetailPageProps {
  jobId: string
  onBackToJobList: () => void
}

type JobDetailTabValue = 'instances' | 'configuration'

interface BaselineSnapshot {
  values: JobConfigurationFormValues
  revision: string
}

const DEFAULT_INSTANCES_SORT: JobDetailInstanceSort = {
  field: 'startedAt',
  direction: 'desc',
}

const EMPTY_FORM_VALUES: JobConfigurationFormValues = {
  jobName: '',
  description: '',
  tags: [],
}

const CLIENT_JOB_NAME_ERROR_KEYS = {
  jobNameRequired:
    'monitoring.jobs.detail.configuration.validation.jobNameRequired',
  jobNameTooLong:
    'monitoring.jobs.detail.configuration.validation.jobNameTooLong',
} as const

const CLIENT_TAGS_ERROR_KEYS = {
  draftTagPending:
    'monitoring.jobs.detail.configuration.validation.draftTagPending',
  tagsTooMany: 'monitoring.jobs.detail.configuration.validation.tagsTooMany',
  tagTooLong: 'monitoring.jobs.detail.configuration.validation.tagTooLong',
} as const

const SERVER_VALIDATION_ERROR_KEYS: Record<
  JobConfigurationFieldKey,
  Partial<Record<string, string>>
> = {
  jobName: {
    REQUIRED: 'monitoring.jobs.detail.configuration.validation.jobNameRequired',
    TOO_LONG: 'monitoring.jobs.detail.configuration.validation.jobNameTooLong',
  },
  description: {
    TOO_LONG:
      'monitoring.jobs.detail.configuration.validation.descriptionTooLong',
  },
  tags: {
    TOO_MANY_ITEMS:
      'monitoring.jobs.detail.configuration.validation.tagsTooMany',
    TOO_LONG: 'monitoring.jobs.detail.configuration.validation.tagTooLong',
    DUPLICATE: 'monitoring.jobs.detail.configuration.validation.tagDuplicate',
  },
}

function mapClientValidationErrors(
  clientErrors: JobConfigurationValidationErrorCode,
  t: (key: string) => string,
): Partial<Record<JobConfigurationFieldKey, string>> {
  const mapped: Partial<Record<JobConfigurationFieldKey, string>> = {}
  if (clientErrors.jobName) {
    mapped.jobName = t(CLIENT_JOB_NAME_ERROR_KEYS[clientErrors.jobName])
  }
  if (clientErrors.description === 'descriptionTooLong') {
    mapped.description = t(
      'monitoring.jobs.detail.configuration.validation.descriptionTooLong',
    )
  }
  if (clientErrors.tags) {
    mapped.tags = t(CLIENT_TAGS_ERROR_KEYS[clientErrors.tags])
  }
  return mapped
}

function mapServerFieldValidationMessage(
  fieldKey: JobConfigurationFieldKey,
  entry: ObservabilityFieldErrorDTO,
  t: (key: string) => string,
): string | undefined {
  const code = entry.code.trim().toUpperCase()
  const key = SERVER_VALIDATION_ERROR_KEYS[fieldKey][code]
  return key ? t(key) : undefined
}

function findFirstInvalidFieldKey(
  errors: Partial<Record<JobConfigurationFieldKey, string>>,
): JobConfigurationFieldKey | null {
  for (const key of ['jobName', 'description', 'tags'] as const) {
    if (errors[key]) return key
  }
  return null
}

function resolveSaveErrorResolution(
  error: unknown,
  t: (key: string) => string,
): MonitoringJobSaveErrorResolution {
  return resolveMonitoringJobSaveError(
    error,
    {
      generic: t('monitoring.jobs.detail.configuration.saveErrors.generic'),
      forbiddenEdit: t(
        'monitoring.jobs.detail.configuration.saveErrors.forbiddenEdit',
      ),
      notFound: t('monitoring.jobs.detail.configuration.saveErrors.notFound'),
      conflict: t('monitoring.jobs.detail.configuration.saveErrors.conflict'),
    },
    (fieldKey, entry) => mapServerFieldValidationMessage(fieldKey, entry, t),
  )
}

function JobDetailNotFoundState({
  onBackToJobList,
}: Readonly<{ onBackToJobList: () => void }>) {
  const { t } = useTranslation()
  return (
    <div className="bg-background absolute inset-0 overflow-y-auto">
      <div
        data-testid="job-detail-not-found"
        className="bg-background flex min-h-full flex-col items-center justify-center px-6 py-12"
      >
        <Empty className="gap-2 p-8">
          <EmptyMedia variant="icon">
            <FileSearchIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>
              {t('monitoring.jobs.detail.state.notFoundTitle')}
            </EmptyTitle>
            <EmptyDescription>
              {t('monitoring.jobs.detail.state.notFoundDescription')}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="primary" onClick={onBackToJobList}>
              {t('monitoring.jobs.detail.state.backToJobList')}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  )
}

function JobDetailErrorState({ onRetry }: Readonly<{ onRetry: () => void }>) {
  const { t } = useTranslation()
  return (
    <div className="bg-background absolute inset-0 overflow-y-auto">
      <div
        data-testid="job-detail-error"
        className="bg-background flex min-h-full flex-col items-center justify-center px-6 py-12"
      >
        <Empty className="gap-2 p-8">
          <EmptyMedia variant="icon">
            <CircleAlertIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>
              {t('monitoring.jobs.detail.state.errorTitle')}
            </EmptyTitle>
            <EmptyDescription>
              {t('monitoring.jobs.detail.state.errorDescription')}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="primary" onClick={onRetry}>
              {t('monitoring.jobs.detail.state.tryAgain')}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  )
}

function resolveJobDetailBlockedState({
  canReadMonitoring,
  isValidUuid,
  isReadForbidden,
  error,
  instancesError,
  hasData,
  onBackToJobList,
  onRetry,
}: {
  canReadMonitoring: boolean
  isValidUuid: boolean
  isReadForbidden: boolean
  error: Error | null
  instancesError: Error | null
  hasData: boolean
  onBackToJobList: () => void
  onRetry: () => void
}) {
  if (!canReadMonitoring) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }
  // AC-02: invalid UUID shows 404 UI immediately without firing detail request
  if (!isValidUuid) {
    return <JobDetailNotFoundState onBackToJobList={onBackToJobList} />
  }
  // AC-03: 403 on any GET read (detail, instances, conflict review) must hide prior job data
  const readForbidden =
    isReadForbidden ||
    isForbiddenApiError(error) ||
    isForbiddenApiError(instancesError)
  if (readForbidden) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }
  if (error && isNotFoundApiError(error) && !hasData) {
    return <JobDetailNotFoundState onBackToJobList={onBackToJobList} />
  }
  if (error && !hasData) {
    return <JobDetailErrorState onRetry={onRetry} />
  }
  return null
}

export function JobDetailPage({
  jobId,
  onBackToJobList,
}: Readonly<JobDetailPageProps>) {
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const contextKey = `${String(sessionEpoch)}::${jobId}`

  return (
    <JobDetailContent
      key={contextKey}
      jobId={jobId}
      sessionEpoch={sessionEpoch}
      onBackToJobList={onBackToJobList}
    />
  )
}

function JobDetailContent({
  jobId,
  sessionEpoch,
  onBackToJobList,
}: Readonly<{
  jobId: string
  sessionEpoch: number
  onBackToJobList: () => void
}>) {
  const queryClient = useQueryClient()
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? i18n.language ?? 'en'
  const canReadMonitoring = useCan('monitoring.read')
  const canUpdateJob = useCan('monitoring.jobs.update')
  const isValidUuid = useMemo(() => isValidJobUuid(jobId), [jobId])

  const [activeTab, setActiveTab] = useState<JobDetailTabValue>('instances')
  const [instancesSort, setInstancesSort] =
    useState<JobDetailInstanceSort | null>(DEFAULT_INSTANCES_SORT)

  // Operator draft overrides — null until user mutates fields or resolves a 409 conflict
  const [draftSnapshot, setDraftSnapshot] = useState<BaselineSnapshot | null>(
    null,
  )
  const [draftOverrides, setDraftOverrides] =
    useState<JobConfigurationFormValues | null>(null)
  const [draftTagInput, setDraftTagInput] = useState<string>('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<JobConfigurationFieldKey, string>>
  >({})
  const [jobNameErrorCode, setJobNameErrorCode] = useState<
    'jobNameRequired' | 'jobNameTooLong' | 'server' | null
  >(null)
  const [saveBanner, setSaveBanner] =
    useState<JobConfigurationBannerState | null>(null)
  const [isEditLocked, setIsEditLocked] = useState<boolean>(false)
  const [pendingTabTarget, setPendingTabTarget] =
    useState<JobDetailTabValue | null>(null)

  // Conflict review state (409)
  const [conflictReviewOpen, setConflictReviewOpen] = useState<boolean>(false)
  const [conflictReviewDetail, setConflictReviewDetail] =
    useState<ObservabilityJobDetail | null>(null)
  const [isLoadingConflictReview, setIsLoadingConflictReview] =
    useState<boolean>(false)
  const [conflictReviewError, setConflictReviewError] = useState<boolean>(false)
  const [isSaveWorkflowPending, setIsSaveWorkflowPending] =
    useState<boolean>(false)
  const [isReadForbidden, setIsReadForbidden] = useState<boolean>(false)

  // Refs for focus management & synchronous guards
  const jobNameInputRef = useRef<HTMLInputElement | null>(null)
  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null)
  const tagsInputRef = useRef<HTMLInputElement | null>(null)
  const keepEditingButtonRef = useRef<HTMLButtonElement | null>(null)
  const saveInFlightRef = useRef<boolean>(false)
  const bypassNavigationBlockRef = useRef<boolean>(false)
  const commitUnknownPendingRef = useRef<boolean>(false)
  const pendingFocusFieldRef = useRef<JobConfigurationFieldKey | null>(null)

  const detailQuery = useMonitoringJobDetailQuery(jobId, {
    enabled: canReadMonitoring && isValidUuid,
  })
  const instancesQuery = useMonitoringJobInstancesDetailQuery(jobId, {
    enabled: canReadMonitoring && isValidUuid && activeTab === 'instances',
  })
  const updateMutation = useUpdateMonitoringJobMutation()

  const serverBaseline = useMemo<BaselineSnapshot>(() => {
    if (!detailQuery.data) {
      return { values: EMPTY_FORM_VALUES, revision: '' }
    }
    return {
      values: toJobConfigurationBaseline(detailQuery.data),
      revision: detailQuery.data.metadataRevision,
    }
  }, [detailQuery.data])

  const activeBaseline = draftSnapshot ?? serverBaseline
  const draft = draftOverrides ?? activeBaseline.values

  const isSaving = updateMutation.isPending || isSaveWorkflowPending
  const isDirty = useMemo(() => {
    if (!canUpdateJob || !detailQuery.data) {
      return false
    }
    return isJobConfigurationDirty(draft, draftTagInput, activeBaseline.values)
  }, [
    activeBaseline.values,
    canUpdateJob,
    detailQuery.data,
    draft,
    draftTagInput,
  ])

  const hasReadAccessForbidden =
    isReadForbidden ||
    isForbiddenApiError(detailQuery.error) ||
    isForbiddenApiError(instancesQuery.error)

  const shouldProtectNavigation =
    canReadMonitoring &&
    !hasReadAccessForbidden &&
    canUpdateJob &&
    (isDirty || isSaving)

  const shouldBlockNavigation = useCallback(() => {
    if (bypassNavigationBlockRef.current) return false
    if (!authSession.getToken() || hasReadAccessForbidden) return false
    return saveInFlightRef.current || isSaving || (canUpdateJob && isDirty)
  }, [canUpdateJob, hasReadAccessForbidden, isDirty, isSaving])

  const blocker = useBlocker({
    shouldBlockFn: shouldBlockNavigation,
    enableBeforeUnload: false,
    disabled: !shouldProtectNavigation,
    withResolver: true,
  })

  // Hold in-app route navigation silently while Save request is in flight (AC-14)
  useEffect(() => {
    if (blocker.status === 'blocked' && (isSaving || saveInFlightRef.current)) {
      blocker.reset()
    }
  }, [blocker, isSaving])

  // Guard native document unload/refresh when dirty or Save is in flight (AC-13)
  useEffect(() => {
    if (!shouldProtectNavigation) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [shouldProtectNavigation])

  const discardDialogOpen =
    pendingTabTarget !== null || (blocker.status === 'blocked' && !isSaving)

  // Move initial focus to safe secondary "Keep editing" action when Discard dialog opens (AC-12)
  useEffect(() => {
    if (!discardDialogOpen) return
    keepEditingButtonRef.current?.focus()
  }, [discardDialogOpen])

  const focusFieldElement = useCallback(
    (target: JobConfigurationFieldKey): boolean => {
      const element = {
        jobName: jobNameInputRef.current,
        description: descriptionInputRef.current,
        tags: tagsInputRef.current,
      }[target]
      if (!element || element.disabled) return false
      element.focus()
      return true
    },
    [],
  )

  // Apply deferred field focus once Save settles and inputs are re-enabled (AC-11, AC-16)
  useEffect(() => {
    const target = pendingFocusFieldRef.current
    if (!target || isSaving) return
    if (focusFieldElement(target)) {
      pendingFocusFieldRef.current = null
    }
  }, [canUpdateJob, fieldErrors, focusFieldElement, isEditLocked, isSaving])

  const focusFirstInvalidField = useCallback(
    (errors: Partial<Record<JobConfigurationFieldKey, string>>) => {
      const target = findFirstInvalidFieldKey(errors)
      if (!target) return
      pendingFocusFieldRef.current = target
      if (focusFieldElement(target)) {
        pendingFocusFieldRef.current = null
      }
    },
    [focusFieldElement],
  )

  const handleSortChange = useCallback(
    (field: JobDetailInstanceSortableField) => {
      setInstancesSort((prev) => {
        if (prev?.field !== field) {
          return { field, direction: 'asc' }
        }
        if (prev.direction === 'asc') {
          return { field, direction: 'desc' }
        }
        return null
      })
    },
    [],
  )

  const handleTabChange = useCallback(
    (nextValue: string) => {
      const nextTab = nextValue as JobDetailTabValue
      if (nextTab === activeTab) return
      if (detailQuery.isLoading || !detailQuery.data) return
      if (isSaving || saveInFlightRef.current) return
      if (activeTab === 'configuration' && canUpdateJob && isDirty) {
        setPendingTabTarget(nextTab)
        return
      }
      setActiveTab(nextTab)
    },
    [
      activeTab,
      canUpdateJob,
      detailQuery.data,
      detailQuery.isLoading,
      isDirty,
      isSaving,
    ],
  )

  const clearDraftToServer = useCallback(() => {
    setDraftSnapshot(null)
    setDraftOverrides(null)
    setDraftTagInput('')
    setFieldErrors({})
    setJobNameErrorCode(null)
    setSaveBanner(null)
    setConflictReviewOpen(false)
    setConflictReviewDetail(null)
    setConflictReviewError(false)
    commitUnknownPendingRef.current = false
  }, [])

  const handleKeepEditing = useCallback(() => {
    setPendingTabTarget(null)
    if (blocker.status === 'blocked') {
      blocker.reset()
    }
  }, [blocker])

  const handleDiscardChanges = useCallback(() => {
    const nextTab = pendingTabTarget
    setPendingTabTarget(null)
    clearDraftToServer()
    if (nextTab) {
      setActiveTab(nextTab)
      return
    }
    if (blocker.status === 'blocked') {
      bypassNavigationBlockRef.current = true
      blocker.proceed()
    }
  }, [blocker, clearDraftToServer, pendingTabTarget])

  const handleDiscardDialogOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        handleKeepEditing()
      }
    },
    [handleKeepEditing],
  )

  const ensureDirtySnapshot = useCallback((): BaselineSnapshot => {
    if (draftSnapshot) return draftSnapshot
    setDraftSnapshot(serverBaseline)
    return serverBaseline
  }, [draftSnapshot, serverBaseline])

  const updateDraftFields = useCallback(
    (
      updater: (
        current: JobConfigurationFormValues,
      ) => JobConfigurationFormValues,
    ) => {
      const base = ensureDirtySnapshot().values
      setDraftOverrides((prev) => updater(prev ?? base))
    },
    [ensureDirtySnapshot],
  )

  const handleJobNameChange = useCallback(
    (value: string) => {
      updateDraftFields((current) => ({ ...current, jobName: value }))
      setFieldErrors((prev) => {
        if (!prev.jobName) return prev
        if (jobNameErrorCode === 'jobNameRequired' && value.trim().length > 0) {
          setJobNameErrorCode(null)
          return { ...prev, jobName: undefined }
        }
        if (
          jobNameErrorCode === 'jobNameTooLong' &&
          value.trim().length <= JOB_NAME_MAX_LENGTH
        ) {
          setJobNameErrorCode(null)
          return { ...prev, jobName: undefined }
        }
        if (jobNameErrorCode === 'server' && value.trim().length > 0) {
          setJobNameErrorCode(null)
          return { ...prev, jobName: undefined }
        }
        return prev
      })
    },
    [jobNameErrorCode, updateDraftFields],
  )

  const handleDescriptionChange = useCallback(
    (value: string) => {
      updateDraftFields((current) => ({ ...current, description: value }))
      setFieldErrors((prev) => {
        if (!prev.description) return prev
        if (value.length <= JOB_DESCRIPTION_MAX_LENGTH) {
          return { ...prev, description: undefined }
        }
        return prev
      })
    },
    [updateDraftFields],
  )

  const handleDraftTagInputChange = useCallback(
    (value: string) => {
      if (value.trim().length > 0) {
        ensureDirtySnapshot()
      }
      setDraftTagInput(value)
      setFieldErrors((prev) => {
        if (!prev.tags) return prev
        if (value.trim().length <= JOB_TAG_MAX_LENGTH) {
          return { ...prev, tags: undefined }
        }
        return prev
      })
    },
    [ensureDirtySnapshot],
  )

  const handleAddTag = useCallback(() => {
    const outcome = tryAddJobTag(draft.tags, draftTagInput)
    if (outcome.status === 'empty' || outcome.status === 'duplicate') {
      setDraftTagInput('')
      setFieldErrors((prev) =>
        prev.tags ? { ...prev, tags: undefined } : prev,
      )
      return
    }
    if (outcome.status === 'too_long') {
      setFieldErrors((prev) => ({
        ...prev,
        tags: t('monitoring.jobs.detail.configuration.validation.tagTooLong'),
      }))
      tagsInputRef.current?.focus()
      return
    }
    if (outcome.status === 'too_many') {
      setFieldErrors((prev) => ({
        ...prev,
        tags: t('monitoring.jobs.detail.configuration.validation.tagsTooMany'),
      }))
      tagsInputRef.current?.focus()
      return
    }
    updateDraftFields((current) => ({ ...current, tags: outcome.nextTags }))
    setDraftTagInput('')
    setFieldErrors((prev) => (prev.tags ? { ...prev, tags: undefined } : prev))
  }, [draft.tags, draftTagInput, t, updateDraftFields])

  const handleRemoveTag = useCallback(
    (tagToRemove: string) => {
      updateDraftFields((current) => ({
        ...current,
        tags: current.tags.filter((tag) => tag !== tagToRemove),
      }))
      setFieldErrors((prev) =>
        prev.tags ? { ...prev, tags: undefined } : prev,
      )
    },
    [updateDraftFields],
  )

  const completeSaveAndRedirect = useCallback(() => {
    bypassNavigationBlockRef.current = true
    toast.success(t('monitoring.jobs.detail.configuration.toast.title'), {
      description: t('monitoring.jobs.detail.configuration.toast.description'),
      position: 'top-center',
    })
    onBackToJobList()
  }, [onBackToJobList, t])

  const verifyCommitUnknownWithServer = useCallback(
    async (
      currentDraft: JobConfigurationFormValues,
      expectedRevision: string,
    ): Promise<
      | { status: 'handled' }
      | {
          status: 'unchanged'
          baseline: JobConfigurationFormValues
          revision: string
        }
      | { status: 'refetch_failed'; fallbackBannerMessage: string }
    > => {
      const refreshed = await detailQuery.refetch()
      if (authSession.getEpoch() !== sessionEpoch) {
        return { status: 'handled' }
      }

      if (refreshed.isError || !refreshed.data) {
        if (isUnauthorizedApiError(refreshed.error)) {
          return { status: 'handled' }
        }
        if (isForbiddenApiError(refreshed.error)) {
          commitUnknownPendingRef.current = false
          setIsEditLocked(true)
          setSaveBanner({
            kind: 'forbidden_edit',
            message: t(
              'monitoring.jobs.detail.configuration.saveErrors.forbiddenEdit',
            ),
          })
          return { status: 'handled' }
        }
        if (isNotFoundApiError(refreshed.error)) {
          commitUnknownPendingRef.current = false
          setIsEditLocked(true)
          setSaveBanner({
            kind: 'not_found',
            message: t(
              'monitoring.jobs.detail.configuration.saveErrors.notFound',
            ),
          })
          return { status: 'handled' }
        }
        commitUnknownPendingRef.current = true
        return {
          status: 'refetch_failed',
          fallbackBannerMessage: t(
            'monitoring.jobs.detail.configuration.saveErrors.generic',
          ),
        }
      }

      commitUnknownPendingRef.current = false
      const refreshedBaseline = toJobConfigurationBaseline(refreshed.data)
      const alreadyCommitted =
        refreshedBaseline.jobName === currentDraft.jobName.trim() &&
        refreshedBaseline.description ===
          normalizeDraftDescription(currentDraft.description) &&
        areTagArraysEqual(refreshedBaseline.tags, currentDraft.tags)

      if (alreadyCommitted) {
        clearDraftToServer()
        await invalidateMonitoringJobsListsForEpoch(queryClient, sessionEpoch)
        if (authSession.getEpoch() !== sessionEpoch) {
          return { status: 'handled' }
        }
        completeSaveAndRedirect()
        return { status: 'handled' }
      }

      if (refreshed.data.metadataRevision !== expectedRevision) {
        setSaveBanner({
          kind: 'conflict',
          message: t(
            'monitoring.jobs.detail.configuration.saveErrors.conflict',
          ),
        })
        setConflictReviewDetail(refreshed.data)
        return { status: 'handled' }
      }

      return {
        status: 'unchanged',
        baseline: refreshedBaseline,
        revision: refreshed.data.metadataRevision,
      }
    },
    [
      clearDraftToServer,
      completeSaveAndRedirect,
      detailQuery,
      queryClient,
      sessionEpoch,
      t,
    ],
  )

  const applyHandledSaveError = useCallback(
    (resolved: MonitoringJobSaveErrorResolution): boolean => {
      if (resolved.kind === 'unauthorized') {
        return true
      }
      if (resolved.kind === 'validation') {
        setFieldErrors(resolved.fieldErrors)
        setJobNameErrorCode(resolved.fieldErrors.jobName ? 'server' : null)
        focusFirstInvalidField(resolved.fieldErrors)
        return true
      }
      if (resolved.kind === 'forbidden') {
        setIsEditLocked(true)
        setSaveBanner({
          kind: 'forbidden_edit',
          message: resolved.bannerMessage,
        })
        return true
      }
      if (resolved.kind === 'not_found') {
        setIsEditLocked(true)
        setSaveBanner({ kind: 'not_found', message: resolved.bannerMessage })
        return true
      }
      if (resolved.kind === 'conflict') {
        setSaveBanner({ kind: 'conflict', message: resolved.bannerMessage })
        return true
      }
      return false
    },
    [focusFirstInvalidField],
  )

  const handleSaveFailure = useCallback(
    async (error: unknown) => {
      if (authSession.getEpoch() !== sessionEpoch) return
      if (isUnauthorizedApiError(error)) return

      const resolved = resolveSaveErrorResolution(error, t)
      if (resolved.kind !== 'generic') {
        applyHandledSaveError(resolved)
        return
      }

      if (resolved.isCommitOutcomeUnknown) {
        const verification = await verifyCommitUnknownWithServer(
          draft,
          activeBaseline.revision,
        )
        if (verification.status === 'handled') return
        if (verification.status === 'unchanged') {
          setSaveBanner({
            kind: 'generic',
            message: t(
              'monitoring.jobs.detail.configuration.saveErrors.commitUnknown',
            ),
          })
          return
        }
      }

      setSaveBanner({
        kind: 'generic',
        message: resolved.bannerMessage,
      })
    },
    [
      activeBaseline.revision,
      applyHandledSaveError,
      draft,
      sessionEpoch,
      t,
      verifyCommitUnknownWithServer,
    ],
  )

  const resolveEffectiveBaselineForSave = useCallback(async (): Promise<{
    baseline: JobConfigurationFormValues
    revision: string
  } | null> => {
    if (!commitUnknownPendingRef.current) {
      return {
        baseline: activeBaseline.values,
        revision: activeBaseline.revision,
      }
    }
    const verification = await verifyCommitUnknownWithServer(
      draft,
      activeBaseline.revision,
    )
    if (verification.status === 'handled') return null
    if (verification.status === 'refetch_failed') {
      setSaveBanner({
        kind: 'generic',
        message: verification.fallbackBannerMessage,
      })
      return null
    }
    return {
      baseline: verification.baseline,
      revision: verification.revision,
    }
  }, [
    activeBaseline.revision,
    activeBaseline.values,
    draft,
    verifyCommitUnknownWithServer,
  ])

  const canAttemptSave =
    !isSaving &&
    !isEditLocked &&
    canUpdateJob &&
    Boolean(activeBaseline.revision)

  const handleSave = useCallback(async () => {
    if (saveInFlightRef.current || !canAttemptSave) return

    const clientErrors = validateJobConfigurationForSave(draft, draftTagInput)
    const mappedClientErrors = mapClientValidationErrors(clientErrors, t)
    if (Object.keys(mappedClientErrors).length > 0) {
      setFieldErrors(mappedClientErrors)
      setJobNameErrorCode(clientErrors.jobName ?? null)
      focusFirstInvalidField(mappedClientErrors)
      return
    }

    saveInFlightRef.current = true
    setIsSaveWorkflowPending(true)
    setSaveBanner(null)
    setFieldErrors({})
    setJobNameErrorCode(null)

    try {
      // AC-16: after unknown commit outcome, refresh detail before retrying PATCH
      const effective = await resolveEffectiveBaselineForSave()
      if (!effective) return

      const payload = buildPatchJobMetadataPayload(
        draft,
        effective.baseline,
        effective.revision,
      )
      await updateMutation.mutateAsync({ jobId, payload, sessionEpoch })
      if (authSession.getEpoch() !== sessionEpoch) return

      clearDraftToServer()
      completeSaveAndRedirect()
    } catch (error) {
      await handleSaveFailure(error)
    } finally {
      saveInFlightRef.current = false
      setIsSaveWorkflowPending(false)
    }
  }, [
    canAttemptSave,
    clearDraftToServer,
    completeSaveAndRedirect,
    draft,
    draftTagInput,
    focusFirstInvalidField,
    handleSaveFailure,
    jobId,
    resolveEffectiveBaselineForSave,
    sessionEpoch,
    t,
    updateMutation,
  ])

  const handleReviewLatestValues = useCallback(async () => {
    setConflictReviewOpen(true)
    setConflictReviewError(false)
    setIsLoadingConflictReview(true)

    try {
      const response = await fetchMonitoringJobDetail(jobId)
      if (authSession.getEpoch() !== sessionEpoch) return
      syncMonitoringJobDetailCache(queryClient, jobId, response, sessionEpoch)
      setConflictReviewDetail(toObservabilityJobDetailModel(response.data))
    } catch (error) {
      if (authSession.getEpoch() !== sessionEpoch) return
      if (isForbiddenApiError(error)) {
        clearDraftToServer()
        setIsReadForbidden(true)
        return
      }
      setConflictReviewError(true)
    } finally {
      setIsLoadingConflictReview(false)
    }
  }, [clearDraftToServer, jobId, queryClient, sessionEpoch])

  const handleContinueEditingAfterConflict = useCallback(() => {
    if (!conflictReviewDetail) return
    const reconciled = reconcileConflictConfiguration(
      draft,
      activeBaseline.values,
      conflictReviewDetail,
    )
    setDraftOverrides(reconciled.nextDraft)
    setDraftSnapshot({
      values: reconciled.nextBaseline,
      revision: reconciled.nextRevision,
    })
    setConflictReviewOpen(false)
    setConflictReviewDetail(null)
    setConflictReviewError(false)
    setSaveBanner(null)
  }, [activeBaseline.values, conflictReviewDetail, draft])

  const blockedStateView = resolveJobDetailBlockedState({
    canReadMonitoring,
    isValidUuid,
    isReadForbidden,
    error: detailQuery.error,
    instancesError: instancesQuery.error,
    hasData: Boolean(detailQuery.data),
    onBackToJobList,
    onRetry: () => void detailQuery.refetch(),
  })
  if (blockedStateView) {
    return blockedStateView
  }

  const isDetailSkeleton = detailQuery.isLoading || !detailQuery.data
  const showDirtyRefetchWarning =
    isDirty &&
    detailQuery.isRefetchError &&
    !isUnauthorizedApiError(detailQuery.error) &&
    !isForbiddenApiError(detailQuery.error)

  return (
    <>
      <div className="bg-background absolute inset-0 overflow-y-auto">
        <div
          data-testid="job-detail-page"
          className="bg-background flex min-h-full flex-col"
        >
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            variant="line"
            size="regular"
            className="flex flex-1 flex-col gap-0"
          >
            <div className="border-border bg-background flex flex-col gap-4 border-b px-6 pt-6">
              <JobSummaryHeader
                job={detailQuery.data}
                isLoading={isDetailSkeleton}
                locale={locale}
              />

              <TabsList className="relative -mb-px border-b-0">
                <TabsTrigger
                  value="instances"
                  className="aria-selected:border-transparent data-[state=active]:border-transparent data-selected:border-transparent data-active:border-transparent"
                >
                  {t('monitoring.jobs.detail.tabs.last10Instances')}
                </TabsTrigger>
                <TabsTrigger
                  value="configuration"
                  className="aria-selected:border-transparent data-[state=active]:border-transparent data-selected:border-transparent data-active:border-transparent"
                >
                  {t('monitoring.jobs.detail.tabs.configuration')}
                </TabsTrigger>
                <TabsIndicator className="left-(--active-tab-left) w-(--active-tab-width) duration-200 ease-out" />
              </TabsList>
            </div>

            <TabsContent
              value="instances"
              className="bg-card animate-in fade-in-0 mt-0 flex-1 p-6 duration-150"
            >
              {showDirtyRefetchWarning ? (
                <Alert
                  variant="warning"
                  data-testid="job-detail-dirty-refetch-warning"
                  className="mb-4"
                >
                  <AlertIcon>
                    <CircleAlertIcon aria-hidden="true" />
                  </AlertIcon>
                  <AlertDescription>
                    {t('monitoring.jobs.detail.instances.dirtyRefetchError')}
                  </AlertDescription>
                </Alert>
              ) : null}

              <JobDetailInstancesTable
                items={instancesQuery.data?.items ?? []}
                sort={instancesSort}
                onSortChange={handleSortChange}
                isLoading={isDetailSkeleton || instancesQuery.isLoading}
                error={instancesQuery.error}
                onRetry={() => void instancesQuery.refetch()}
                locale={locale}
              />
            </TabsContent>

            <TabsContent
              value="configuration"
              className="bg-card animate-in fade-in-0 mt-0 flex flex-1 flex-col duration-150"
            >
              {showDirtyRefetchWarning ? (
                <div className="px-6 pt-6">
                  <Alert
                    variant="warning"
                    data-testid="job-detail-dirty-refetch-warning"
                  >
                    <AlertIcon>
                      <CircleAlertIcon aria-hidden="true" />
                    </AlertIcon>
                    <AlertDescription>
                      {t('monitoring.jobs.detail.instances.dirtyRefetchError')}
                    </AlertDescription>
                  </Alert>
                </div>
              ) : null}

              <JobConfigurationPanel
                canUpdateJob={canUpdateJob}
                isEditLocked={isEditLocked}
                draft={draft}
                draftTagInput={draftTagInput}
                fieldErrors={fieldErrors}
                isDirty={isDirty}
                isSaving={isSaving}
                banner={saveBanner}
                conflictReviewOpen={conflictReviewOpen}
                conflictReviewDetail={conflictReviewDetail}
                isLoadingConflictReview={isLoadingConflictReview}
                conflictReviewError={conflictReviewError}
                jobNameInputRef={jobNameInputRef}
                descriptionInputRef={descriptionInputRef}
                tagsInputRef={tagsInputRef}
                onJobNameChange={handleJobNameChange}
                onDescriptionChange={handleDescriptionChange}
                onDraftTagInputChange={handleDraftTagInputChange}
                onAddTag={handleAddTag}
                onRemoveTag={handleRemoveTag}
                onSave={() => void handleSave()}
                onReviewLatestValues={() => void handleReviewLatestValues()}
                onContinueEditingAfterConflict={
                  handleContinueEditingAfterConflict
                }
                onBackToJobList={onBackToJobList}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog
        open={discardDialogOpen}
        onOpenChange={handleDiscardDialogOpenChange}
      >
        <DialogContent size="small" role="alertdialog">
          <DialogHeader border={false} showCloseButton={false}>
            <DialogTitle>
              {t('monitoring.jobs.detail.configuration.discardDialog.title')}
            </DialogTitle>
          </DialogHeader>
          <DialogFooter border={false} layout="responsive" className="gap-3">
            <Button
              ref={keepEditingButtonRef}
              type="button"
              variant="outline"
              size="default"
              onClick={handleKeepEditing}
            >
              {t(
                'monitoring.jobs.detail.configuration.discardDialog.keepEditing',
              )}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="default"
              onClick={handleDiscardChanges}
            >
              {t('monitoring.jobs.detail.configuration.discardDialog.discard')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

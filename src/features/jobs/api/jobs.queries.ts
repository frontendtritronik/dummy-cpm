import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { authSession, useAuthSession } from '@/features/auth'
import { trimToUndefined } from '@/lib/utils'
import type { JobsListResponseDTO } from '../types/api.type'
import type { JobsListQueryParams } from '../types/domain.type'
import {
  normalizeSelectedScheduleStatuses,
  toJobsListModel,
} from './jobs.adapter'
import { fetchMonitoringJobs } from './jobs.api'

export const monitoringKeys = {
  all: ['monitoring'] as const,
  jobsLists: () => [...monitoringKeys.all, 'jobs', 'list'] as const,
  jobsList: (
    params: JobsListQueryParams,
    sessionEpoch: number = authSession.getEpoch(),
  ) =>
    [
      ...monitoringKeys.all,
      'jobs',
      'list',
      sessionEpoch,
      {
        page: params.page,
        pageSize: params.pageSize,
        q: trimToUndefined(params.q),
        ownerNameContains: trimToUndefined(params.ownerNameContains),
        scheduleStatus: normalizeSelectedScheduleStatuses(
          params.scheduleStatus,
        ),
        nextRunAtStart: params.nextRunAtStart,
        nextRunAtEnd: params.nextRunAtEnd,
        sortField: params.sortField,
        sortDir: params.sortDir,
      },
    ] as const,
  jobDetails: () => [...monitoringKeys.all, 'jobs', 'detail'] as const,
  jobDetail: (jobId: string, sessionEpoch: number = authSession.getEpoch()) =>
    [...monitoringKeys.all, 'jobs', 'detail', sessionEpoch, jobId] as const,
}

export function useMonitoringJobsQuery(
  params: JobsListQueryParams,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: monitoringKeys.jobsLists(),
      predicate: (query) => query.queryKey[3] !== sessionEpoch,
    })
  }, [queryClient, sessionEpoch])

  return useQuery({
    queryKey: monitoringKeys.jobsList(params, sessionEpoch),
    queryFn: async ({ signal }) => {
      const dto = await fetchMonitoringJobs(params, signal)
      if (authSession.getEpoch() !== sessionEpoch) {
        throw new DOMException(
          'Session changed while fetching monitoring jobs.',
          'AbortError',
        )
      }
      return dto
    },
    enabled: options?.enabled ?? true,
    placeholderData: (previousData, previousQuery) => {
      if (!previousQuery) return undefined
      return previousQuery.queryKey[3] === sessionEpoch
        ? previousData
        : undefined
    },
    select: (dto) => toJobsListModel(dto, params.page, params.pageSize),
    meta: {
      suppressErrorToast: true,
    },
  })
}

export interface MonitoringFilterApplyResult {
  status: 'applied' | 'aborted'
  response?: JobsListResponseDTO
}

export interface UseMonitoringFilterApplyExecutorOptions {
  contextKey?: string
}

/**
 * Executes an isolated, race-condition-safe filter apply request against `/v1/observability/jobs`.
 * Scopes cache writes by session epoch, aborts superseded or context-stale in-flight requests,
 * and prevents late responses from updating cache after navigation or session changes.
 */
export function useMonitoringFilterApplyExecutor(
  options?: UseMonitoringFilterApplyExecutorOptions,
) {
  const contextKey = options?.contextKey ?? ''
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const [isApplying, setIsApplying] = useState(false)
  const activeRequestIdRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const latestContextKeyRef = useRef(contextKey)
  const latestSessionEpochRef = useRef(sessionEpoch)
  const isMountedRef = useRef(true)

  const cancelPendingApply = useCallback(() => {
    activeRequestIdRef.current += 1
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    if (isMountedRef.current) {
      setIsApplying(false)
    }
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      cancelPendingApply()
    }
  }, [cancelPendingApply])

  useLayoutEffect(() => {
    const contextChanged = latestContextKeyRef.current !== contextKey
    const sessionChanged = latestSessionEpochRef.current !== sessionEpoch
    if (contextChanged || sessionChanged) {
      latestContextKeyRef.current = contextKey
      latestSessionEpochRef.current = sessionEpoch
      cancelPendingApply()
    }
  }, [contextKey, sessionEpoch, cancelPendingApply])

  const executeApply = useCallback(
    async (
      nextParams: JobsListQueryParams,
      submitContextKey: string = contextKey,
    ): Promise<MonitoringFilterApplyResult> => {
      const requestSessionEpoch = authSession.getEpoch()
      if (
        submitContextKey !== latestContextKeyRef.current ||
        requestSessionEpoch !== latestSessionEpochRef.current
      ) {
        return { status: 'aborted' }
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      const requestId = ++activeRequestIdRef.current
      const controller = new AbortController()
      abortControllerRef.current = controller
      setIsApplying(true)

      const isSuperseded = () =>
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestId !== activeRequestIdRef.current ||
        latestContextKeyRef.current !== submitContextKey ||
        authSession.getEpoch() !== requestSessionEpoch

      try {
        const dto = await fetchMonitoringJobs(nextParams, controller.signal)
        if (isSuperseded()) {
          return { status: 'aborted' }
        }

        queryClient.setQueryData(
          monitoringKeys.jobsList(nextParams, requestSessionEpoch),
          dto,
        )
        return { status: 'applied', response: dto }
      } catch (error) {
        if (isSuperseded()) {
          return { status: 'aborted' }
        }
        throw error
      } finally {
        if (isMountedRef.current && requestId === activeRequestIdRef.current) {
          abortControllerRef.current = null
          setIsApplying(false)
        }
      }
    },
    [contextKey, queryClient],
  )

  return {
    isApplying,
    executeApply,
    cancelPendingApply,
  }
}

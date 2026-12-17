import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { authSession, useAuthSession } from '@/features/auth'
import { trimToUndefined } from '@/lib/utils'

import type { InstancesListResponseDTO } from '../types/api.type'
import type { InstancesListQueryParams } from '../types/domain.type'
import {
  normalizeSelectedRunStatuses,
  toInstancesListModel,
} from './instances.adapter'
import { fetchMonitoringInstances } from './instances.api'

export const monitoringInstancesKeys = {
  all: ['monitoring', 'instances'] as const,
  lists: () => [...monitoringInstancesKeys.all, 'list'] as const,
  list: (
    params: InstancesListQueryParams,
    sessionEpoch: number = authSession.getEpoch(),
  ) =>
    [
      ...monitoringInstancesKeys.all,
      'list',
      sessionEpoch,
      {
        jobId: trimToUndefined(params.jobId),
        page: params.page,
        pageSize: params.pageSize,
        q: params.q ?? undefined,
        jobNameContains: params.jobNameContains ?? undefined,
        runStatus: normalizeSelectedRunStatuses(params.runStatus) ?? undefined,
        triggeringUserNameContains:
          params.triggeringUserNameContains ?? undefined,
        startedAtStart: params.startedAtStart ?? undefined,
        startedAtEnd: params.startedAtEnd ?? undefined,
        sortField: params.sortField ?? undefined,
        sortDir: params.sortDir ?? undefined,
      },
    ] as const,
}

export function resetMonitoringInstancesPageCache(
  queryClient: QueryClient,
  params: InstancesListQueryParams,
  sessionEpoch: number = authSession.getEpoch(),
): void {
  queryClient.removeQueries({
    queryKey: monitoringInstancesKeys.list(params, sessionEpoch),
    exact: true,
  })
}

export function useMonitoringInstancesQuery(
  params: InstancesListQueryParams,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const isAuthenticated = useAuthSession((state) => Boolean(state.token))

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: monitoringInstancesKeys.lists(),
      predicate: (query) => query.queryKey[3] !== sessionEpoch,
    })
  }, [queryClient, sessionEpoch])

  return useQuery<
    InstancesListResponseDTO,
    Error,
    ReturnType<typeof toInstancesListModel>
  >({
    queryKey: monitoringInstancesKeys.list(params, sessionEpoch),
    queryFn: async ({ signal }) => {
      const dto = await fetchMonitoringInstances(params, signal)
      if (authSession.getEpoch() !== sessionEpoch) {
        throw new DOMException(
          'Session changed while fetching monitoring instances.',
          'AbortError',
        )
      }
      return dto
    },
    select: toInstancesListModel,
    enabled: (options?.enabled ?? true) && isAuthenticated,
    retry: false,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export type MonitoringInstanceFilterApplyResult =
  | { status: 'applied'; response: InstancesListResponseDTO }
  | { status: 'aborted' }

export interface UseMonitoringInstanceFilterApplyExecutorOptions {
  contextKey?: string
}

/**
 * Executes an isolated, race-condition-safe filter apply request against
 * `/v1/observability/job-instances` scoped by session epoch and abort control.
 */
export function useMonitoringInstanceFilterApplyExecutor(
  options?: UseMonitoringInstanceFilterApplyExecutorOptions,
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
      nextParams: InstancesListQueryParams,
      submitContextKey: string = contextKey,
    ): Promise<MonitoringInstanceFilterApplyResult> => {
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
        const dto = await fetchMonitoringInstances(
          nextParams,
          controller.signal,
        )
        if (isSuperseded()) {
          return { status: 'aborted' }
        }

        queryClient.setQueryData(
          monitoringInstancesKeys.list(nextParams, requestSessionEpoch),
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

export function buildJobDetailInstancesParams(
  jobId: string,
): InstancesListQueryParams {
  return {
    jobId,
    page: 1,
    pageSize: 10,
    sortField: 'runCreatedAt',
    sortDir: 'desc',
  }
}

export function useMonitoringJobInstancesDetailQuery(
  jobId: string,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const isAuthenticated = useAuthSession((state) => Boolean(state.token))
  const params = useMemo(() => buildJobDetailInstancesParams(jobId), [jobId])

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: monitoringInstancesKeys.lists(),
      predicate: (query) => query.queryKey[3] !== sessionEpoch,
    })
  }, [queryClient, sessionEpoch])

  return useQuery({
    queryKey: monitoringInstancesKeys.list(params, sessionEpoch),
    queryFn: async ({ signal }) => {
      const dto = await fetchMonitoringInstances(params, signal)
      if (authSession.getEpoch() !== sessionEpoch) {
        throw new DOMException(
          'Session changed while fetching job instances.',
          'AbortError',
        )
      }
      return dto
    },
    select: toInstancesListModel,
    enabled: (options?.enabled ?? true) && isAuthenticated && Boolean(jobId),
    retry: false,
    refetchInterval: false,
    meta: {
      suppressErrorToast: true,
    },
  })
}

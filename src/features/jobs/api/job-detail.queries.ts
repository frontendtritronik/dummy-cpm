import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect } from 'react'
import { authSession, useAuthSession } from '@/features/auth'
import type {
  ObservabilityJobDetailSuccessDTO,
  UpdateJobMetadataRequestDTO,
} from '../types/api.type'
import type { ObservabilityJobDetail } from '../types/domain.type'
import { toObservabilityJobDetailFromResponse } from './job-detail.adapter'
import {
  fetchMonitoringJobDetail,
  patchMonitoringJobDetail,
} from './job-detail.api'
import { monitoringKeys } from './jobs.queries'

export function useMonitoringJobDetailQuery(
  jobId: string,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient()
  const sessionEpoch = useAuthSession((state) => state.getEpoch())
  const isAuthenticated = useAuthSession((state) => Boolean(state.token))

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: monitoringKeys.jobDetails(),
      predicate: (query) => query.queryKey[3] !== sessionEpoch,
    })
  }, [queryClient, sessionEpoch])

  return useQuery<
    ObservabilityJobDetailSuccessDTO,
    Error,
    ObservabilityJobDetail
  >({
    queryKey: monitoringKeys.jobDetail(jobId, sessionEpoch),
    queryFn: async ({ signal }) => {
      const dto = await fetchMonitoringJobDetail(jobId, signal)
      if (authSession.getEpoch() !== sessionEpoch) {
        throw new DOMException(
          'Session changed while fetching job detail.',
          'AbortError',
        )
      }
      return dto
    },
    select: toObservabilityJobDetailFromResponse,
    enabled: (options?.enabled ?? true) && isAuthenticated && Boolean(jobId),
    retry: false,
    refetchInterval: false,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export interface UpdateMonitoringJobVariables {
  jobId: string
  payload: UpdateJobMetadataRequestDTO
  sessionEpoch?: number
}

export function syncMonitoringJobDetailCache(
  queryClient: QueryClient,
  jobId: string,
  response: ObservabilityJobDetailSuccessDTO,
  sessionEpoch: number,
): void {
  if (authSession.getEpoch() !== sessionEpoch) {
    return
  }
  queryClient.setQueryData(
    monitoringKeys.jobDetail(jobId, sessionEpoch),
    response,
  )
}

export async function invalidateMonitoringJobsListsForEpoch(
  queryClient: QueryClient,
  sessionEpoch: number,
): Promise<void> {
  if (authSession.getEpoch() !== sessionEpoch) {
    return
  }
  await queryClient.invalidateQueries({
    queryKey: monitoringKeys.jobsLists(),
    predicate: (query) => query.queryKey[3] === sessionEpoch,
  })
}

export function useUpdateMonitoringJobMutation() {
  const queryClient = useQueryClient()

  return useMutation<
    ObservabilityJobDetailSuccessDTO,
    Error,
    UpdateMonitoringJobVariables
  >({
    mutationFn: async ({ jobId, payload, sessionEpoch }) => {
      const expectedEpoch = sessionEpoch ?? authSession.getEpoch()
      if (authSession.getEpoch() !== expectedEpoch) {
        throw new DOMException(
          'Session changed before updating job metadata.',
          'AbortError',
        )
      }
      const response = await patchMonitoringJobDetail(jobId, payload)
      if (authSession.getEpoch() !== expectedEpoch) {
        throw new DOMException(
          'Session changed while updating job metadata.',
          'AbortError',
        )
      }
      return response
    },
    onSuccess: async (response, variables) => {
      const expectedEpoch = variables.sessionEpoch ?? authSession.getEpoch()
      if (authSession.getEpoch() !== expectedEpoch) {
        return
      }

      await queryClient.cancelQueries({
        queryKey: monitoringKeys.jobDetail(variables.jobId, expectedEpoch),
        exact: true,
      })

      syncMonitoringJobDetailCache(
        queryClient,
        variables.jobId,
        response,
        expectedEpoch,
      )

      await invalidateMonitoringJobsListsForEpoch(queryClient, expectedEpoch)
    },
    meta: {
      suppressErrorToast: true,
    },
  })
}

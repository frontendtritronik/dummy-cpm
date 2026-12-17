import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getSessionEpoch, useSessionEpoch } from '../session/session-epoch'
import {
  authAdapter,
  toGatewayLoginModel,
  toLoginSessionModel,
} from './auth.adapter'
import {
  getProfile,
  loginWithCredentials,
  sendLoginOtp,
  verifyLoginOtp,
} from './auth.api'
import type {
  LoginCredentials,
  SendOtpRequestDTO,
  VerifyOtpRequestDTO,
} from '../types/api.type'

export const authKeys = {
  all: ['auth'] as const,
  profile: (sessionEpoch?: number) =>
    sessionEpoch === undefined
      ? ([...authKeys.all, 'profile'] as const)
      : ([...authKeys.all, 'profile', sessionEpoch] as const),
}

export interface LoginMutationVariables {
  credentials: LoginCredentials
  signal?: AbortSignal
}

export interface SendLoginOtpMutationVariables {
  payload: SendOtpRequestDTO
  signal?: AbortSignal
}

export interface VerifyLoginOtpMutationVariables {
  payload: VerifyOtpRequestDTO
  signal?: AbortSignal
}

export const useLoginMutation = () => {
  return useMutation({
    mutationFn: async ({ credentials, signal }: LoginMutationVariables) => {
      const response = await loginWithCredentials(credentials, signal)
      return toGatewayLoginModel(response)
    },
    retry: false,
    meta: { suppressErrorToast: true },
  })
}

export const useSendLoginOtpMutation = () => {
  return useMutation({
    mutationFn: async ({ payload, signal }: SendLoginOtpMutationVariables) => {
      await sendLoginOtp(payload, signal)
    },
    retry: false,
    meta: { suppressErrorToast: true },
  })
}

export const useVerifyLoginOtpMutation = () => {
  return useMutation({
    mutationFn: async ({
      payload,
      signal,
    }: VerifyLoginOtpMutationVariables) => {
      const response = await verifyLoginOtp(payload, signal)
      return toLoginSessionModel(response)
    },
    retry: false,
    meta: { suppressErrorToast: true },
  })
}

export const useAuthProfile = (options?: { enabled?: boolean }) => {
  const queryClient = useQueryClient()
  const sessionEpoch = useSessionEpoch()

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: authKeys.profile(),
      predicate: (query) => query.queryKey[2] !== sessionEpoch,
    })
  }, [queryClient, sessionEpoch])

  return useQuery({
    queryKey: authKeys.profile(sessionEpoch),
    queryFn: async ({ signal }) => {
      const startEpoch = getSessionEpoch()
      const response = await getProfile(signal)
      if (getSessionEpoch() !== startEpoch) {
        throw new DOMException(
          'Session changed while fetching profile.',
          'AbortError',
        )
      }
      return response
    },
    enabled: options?.enabled,
    select: authAdapter,
  })
}

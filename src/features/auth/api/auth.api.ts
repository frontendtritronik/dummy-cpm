import { z } from 'zod'
import { apiClient } from '@/lib/axios'
import type {
  CheckSessionEnvelopeDTO,
  GatewayLoginResponseDTO,
  LoginCredentials,
  LogoutResponseDTO,
  OtpVerificationEnvelopeDTO,
  RefreshSessionEnvelopeDTO,
  SendOtpRequestDTO,
  VerifyOtpRequestDTO,
  UserProfileResponseDTO,
} from '../types/api.type'
import {
  AuthFlowError,
  getAuthResponseError,
  toAuthFlowError,
  type AuthOperation,
} from './auth-errors'
import { publicAuthClient } from './auth.transport'

const gatewayMetaSchema = z
  .object({
    timestamp: z.string().optional(),
    requestId: z.string().optional(),
  })
  .catchall(z.unknown())

const featureGrantsSchema = z.array(z.string().trim().min(1))

const loginChallengeResponseSchema = z.object({
  data: z.object({
    otpToken: z.string().trim().min(1),
    availableChannels: z.array(
      z.object({
        type: z.enum(['EMAIL', 'TELEGRAM', 'SMS']),
        value: z.string(),
      }),
    ),
  }),
  message: z.string(),
  meta: gatewayMetaSchema,
})

const directLoginResponseSchema = z.object({
  data: z.object({
    accessToken: z.string().trim().min(1),
    refreshToken: z.string().trim().min(1),
    username: z.string().trim().min(1),
    fullname: z.string().nullable(),
    role: z.string(),
    token: z.string(),
    features: featureGrantsSchema,
  }),
  message: z.string(),
  meta: gatewayMetaSchema,
})

const sendOtpResponseSchema = z.object({
  message: z.string(),
  meta: z.unknown(),
  data: z.string().optional(),
})

const otpVerificationEnvelopeSchema = z
  .object({
    data: z.object({
      accessToken: z.string().trim().min(1),
      refreshToken: z.string().trim().min(1),
      features: featureGrantsSchema,
      username: z.string().optional(),
      fullname: z.string().nullable().optional(),
    }),
    message: z.string().min(1),
    meta: z.unknown(),
  })
  .refine(
    ({ data }) =>
      Boolean(data.fullname?.trim()) || Boolean(data.username?.trim()),
  )

const checkSessionEnvelopeSchema = z.object({
  data: z.object({
    accessToken: z.string().trim().min(1).optional(),
    refreshToken: z.string().trim().min(1).nullable().optional(),
    features: featureGrantsSchema,
  }),
  message: z.string().nullable().optional(),
  meta: z.unknown().optional(),
})

const refreshSessionEnvelopeSchema = z.object({
  data: z.object({
    accessToken: z.string().trim().min(1),
    refreshToken: z.string().trim().min(1),
    features: featureGrantsSchema,
  }),
  message: z.string().nullable().optional(),
  meta: z.unknown().optional(),
})

const userProfileEnvelopeSchema = z.object({
  data: z.object({
    id: z.union([z.string(), z.number()]).optional(),
    userId: z.union([z.string(), z.number()]).optional(),
    fullName: z.string().nullable().optional(),
    fullname: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    username: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    role: z
      .union([
        z.string(),
        z.object({
          name: z.string().nullable().optional(),
          code: z.string().nullable().optional(),
        }),
      ])
      .nullable()
      .optional(),
  }),
  message: z.string().nullable().optional(),
  meta: z.unknown().optional(),
})

const logoutEnvelopeSchema = z.object({
  data: z.unknown().optional(),
  message: z.string().nullable().optional(),
  meta: z.unknown().optional(),
})

function validateEnvelope<T>(
  data: unknown,
  schema: z.ZodType<T>,
  operation: AuthOperation,
  invalidMessage: string,
  contentType?: unknown,
): T {
  const parsed = schema.safeParse(data)
  const responseError = getAuthResponseError(
    data,
    operation,
    parsed.success,
    contentType,
  )
  if (responseError) throw responseError
  if (!parsed.success) {
    throw new AuthFlowError('invalid_response', invalidMessage, 200)
  }
  return parsed.data
}

function hasAccessToken(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const data = (value as Record<string, unknown>).data
  if (!data || typeof data !== 'object') return false
  const token = (data as Record<string, unknown>).accessToken
  return typeof token === 'string' && token.trim().length > 0
}

export const loginWithCredentials = async (
  credentials: LoginCredentials,
  signal?: AbortSignal,
): Promise<GatewayLoginResponseDTO> => {
  try {
    const response = await publicAuthClient.post<unknown>(
      '/v2/user-management/public/login',
      credentials,
      { signal },
    )
    const challengeParsed = loginChallengeResponseSchema.safeParse(
      response.data,
    )
    const sessionParsed = directLoginResponseSchema.safeParse(response.data)
    const isSingleValidMatch = challengeParsed.success !== sessionParsed.success
    const responseError = getAuthResponseError(
      response.data,
      'login',
      isSingleValidMatch,
      response.headers['content-type'],
    )
    if (responseError) throw responseError
    if (challengeParsed.success && !sessionParsed.success) {
      return challengeParsed.data
    }
    if (sessionParsed.success && !challengeParsed.success) {
      return sessionParsed.data
    }
    throw new AuthFlowError(
      'invalid_response',
      'The login response was invalid.',
      200,
    )
  } catch (error) {
    throw toAuthFlowError(error, 'login')
  }
}

export const sendLoginOtp = async (
  payload: SendOtpRequestDTO,
  signal?: AbortSignal,
): Promise<void> => {
  try {
    const response = await publicAuthClient.post<unknown>(
      '/v2/user-management/public/auth/otp/send',
      payload,
      { signal },
    )
    const parsed = sendOtpResponseSchema.safeParse(response.data)
    const responseError = getAuthResponseError(
      response.data,
      'send',
      parsed.success,
      response.headers['content-type'],
    )
    if (responseError) throw responseError
    if (
      !parsed.success ||
      parsed.data.message.trim() !== 'Successfully sent OTP to Email'
    ) {
      throw new AuthFlowError(
        'unknown_delivery',
        'The OTP delivery result could not be confirmed.',
      )
    }
  } catch (error) {
    throw toAuthFlowError(error, 'send')
  }
}

export const verifyLoginOtp = async (
  payload: VerifyOtpRequestDTO,
  signal?: AbortSignal,
): Promise<OtpVerificationEnvelopeDTO> => {
  try {
    const response = await publicAuthClient.post<unknown>(
      '/v2/user-management/public/auth/otp/verify',
      payload,
      { signal },
    )
    const data = response.data
    const parsed = otpVerificationEnvelopeSchema.safeParse(data)
    const responseError = getAuthResponseError(
      data,
      'verify',
      parsed.success || hasAccessToken(data),
      response.headers['content-type'],
    )
    if (responseError) throw responseError
    if (!parsed.success) {
      throw new AuthFlowError(
        'invalid_response',
        'The OTP verification response was invalid.',
        200,
      )
    }
    return parsed.data
  } catch (error) {
    throw toAuthFlowError(error, 'verify')
  }
}

export const checkSession = async (
  accessToken: string,
  signal?: AbortSignal,
): Promise<CheckSessionEnvelopeDTO> => {
  try {
    const response = await publicAuthClient.get<unknown>(
      '/v2/user-management/public/check-session',
      {
        params: { bearerToken: accessToken },
        signal,
      },
    )
    const data = response.data
    const parsed = checkSessionEnvelopeSchema.safeParse(data)
    const responseError = getAuthResponseError(
      data,
      'check_session',
      parsed.success,
      response.headers['content-type'],
    )
    if (responseError) throw responseError
    if (!parsed.success) {
      throw new AuthFlowError(
        'invalid_response',
        'The check-session response was invalid.',
        200,
      )
    }
    return parsed.data
  } catch (error) {
    throw toAuthFlowError(error, 'check_session')
  }
}

export const refreshSession = async (
  refreshToken: string,
  signal?: AbortSignal,
): Promise<RefreshSessionEnvelopeDTO> => {
  try {
    const response = await publicAuthClient.post<unknown>(
      '/v2/user-management/public/refresh',
      null,
      {
        params: { refreshToken },
        signal,
      },
    )
    const data = response.data
    const parsed = refreshSessionEnvelopeSchema.safeParse(data)
    const responseError = getAuthResponseError(
      data,
      'refresh',
      parsed.success,
      response.headers['content-type'],
    )
    if (responseError) throw responseError
    if (!parsed.success) {
      throw new AuthFlowError(
        'invalid_response',
        'The refresh session response was invalid.',
        200,
      )
    }
    return parsed.data
  } catch (error) {
    throw toAuthFlowError(error, 'refresh')
  }
}

export const getProfile = async (
  signal?: AbortSignal,
): Promise<UserProfileResponseDTO> => {
  try {
    const data = await apiClient.get<unknown>('/v2/user-management/profile', {
      signal,
    })
    return validateEnvelope(
      data,
      userProfileEnvelopeSchema,
      'profile',
      'The user profile response was invalid.',
    )
  } catch (error) {
    throw toAuthFlowError(error, 'profile')
  }
}

export const logoutSession = async (
  refreshToken: string,
  signal?: AbortSignal,
): Promise<LogoutResponseDTO> => {
  const normalizedToken = refreshToken.trim()
  if (!normalizedToken) {
    throw new AuthFlowError(
      'request_failed',
      'Refresh token is required for logout revocation.',
    )
  }

  try {
    const response = await publicAuthClient.post<unknown>(
      '/v2/user-management/public/logout',
      { refreshToken: normalizedToken },
      { signal },
    )
    return validateEnvelope(
      response.data,
      logoutEnvelopeSchema,
      'logout',
      'The logout response was invalid.',
      response.headers['content-type'],
    )
  } catch (error) {
    throw toAuthFlowError(error, 'logout')
  }
}

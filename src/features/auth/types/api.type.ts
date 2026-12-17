export interface UserDTO {
  id: string
  email: string
  name: string
  role?: string
}

export interface UserProfileDataDTO {
  id?: string | number
  userId?: string | number
  fullName?: string | null
  fullname?: string | null
  name?: string | null
  username?: string | null
  email?: string | null
  role?: string | { name?: string | null; code?: string | null } | null
}

export interface UserProfileEnvelopeDTO {
  status?: number
  data: UserProfileDataDTO
  message?: string | null
  meta?: unknown
}

export type UserProfileResponseDTO = UserProfileEnvelopeDTO | UserDTO

export interface LogoutRequestDTO {
  refreshToken: string
}

export interface LogoutResponseDTO {
  status?: number
  data?: unknown
  message?: string | null
  meta?: unknown
}

export interface AuthResponseDTO {
  user: UserDTO
  token: string
}

export interface LoginCredentials {
  username: string
  password: string
}

export type OtpChannel = 'EMAIL' | 'TELEGRAM' | 'SMS'

export interface AvailableOtpChannelDTO {
  type: OtpChannel
  value: string
}

export interface GatewayEnvelopeMetaDTO {
  timestamp?: string
  requestId?: string
  [key: string]: unknown
}

export interface LoginChallengeResponseDTO {
  data: {
    otpToken: string
    availableChannels: AvailableOtpChannelDTO[]
  }
  message: string
  meta: GatewayEnvelopeMetaDTO
}

export interface LoginSessionEnvelopeDTO {
  data: {
    accessToken: string
    refreshToken: string
    username: string
    fullname: string | null
    role: string
    token: string
    features: string[]
  }
  message: string
  meta: GatewayEnvelopeMetaDTO
}

export type GatewayLoginResponseDTO =
  LoginChallengeResponseDTO | LoginSessionEnvelopeDTO

export interface SendOtpRequestDTO {
  otpToken: string
  channel: 'EMAIL'
}

export interface SendOtpResponseDTO {
  message: string
  data?: string
  meta?: unknown
}

export interface VerifyOtpRequestDTO {
  otpToken: string
  otp: number
}

export interface OtpVerificationEnvelopeDTO {
  data: {
    accessToken: string
    username?: string
    fullname?: string | null
    token?: string
    refreshToken: string
    role?: unknown
    features: string[]
  }
  message?: string
  meta?: unknown
}

export interface CheckSessionEnvelopeDTO {
  status?: number
  data: {
    accessToken?: string
    refreshToken?: string | null
    features: string[]
  }
  message?: string | null
  meta?: unknown
}

export interface RefreshSessionEnvelopeDTO {
  status?: number
  data: {
    accessToken: string
    refreshToken: string
    features: string[]
  }
  message?: string | null
  meta?: unknown
}

import { trimToUndefined } from '@/lib/utils'
import type {
  CheckSessionEnvelopeDTO,
  GatewayLoginResponseDTO,
  LoginChallengeResponseDTO,
  LoginSessionEnvelopeDTO,
  OtpVerificationEnvelopeDTO,
  RefreshSessionEnvelopeDTO,
  UserProfileDataDTO,
  UserProfileResponseDTO,
} from '../types/api.type'
import type {
  AuthSessionUser,
  CheckedSession,
  GatewayLoginOutcome,
  LoginChallenge,
  RefreshedSession,
  User,
  VerifiedLoginSession,
} from '../types/domain.type'

function resolveRoleName(role: UserProfileDataDTO['role']): string | undefined {
  if (typeof role === 'string') {
    return trimToUndefined(role)
  }
  if (role && typeof role === 'object') {
    return trimToUndefined(role.name) ?? trimToUndefined(role.code)
  }
  return undefined
}

export function authAdapter(data: UserProfileResponseDTO): User {
  if ('data' in data) {
    const profile = data.data
    const username = trimToUndefined(profile.username)
    const name =
      trimToUndefined(profile.fullName) ??
      trimToUndefined(profile.fullname) ??
      trimToUndefined(profile.name) ??
      username ??
      ''
    const idRaw = profile.id ?? profile.userId
    return {
      id: idRaw !== undefined && idRaw !== null ? String(idRaw) : undefined,
      name,
      username,
      email: profile.email?.trim() ?? '',
      role: resolveRoleName(profile.role),
    }
  }

  return {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
  }
}

export function maskOtpEmail(value?: string): string | undefined {
  const email = value?.trim()
  if (!email) return undefined
  if (email.includes('*')) return email

  const atIndex = email.lastIndexOf('@')
  if (atIndex <= 0 || atIndex === email.length - 1) return undefined

  return (
    email.slice(0, Math.min(2, atIndex)) + '******@' + email.slice(atIndex + 1)
  )
}

export function toLoginChallengeModel(
  dto: LoginChallengeResponseDTO,
): LoginChallenge {
  let maskedEmail: string | undefined
  for (const channel of dto.data.availableChannels) {
    if (channel.type !== 'EMAIL') continue
    const candidate = maskOtpEmail(channel.value)
    if (candidate) {
      maskedEmail = candidate
      break
    }
  }

  return {
    otpToken: dto.data.otpToken,
    maskedEmail,
  }
}

export function normalizeFeatureGrants(
  features: readonly string[] | undefined,
): string[] {
  if (!features) return []
  const seen = new Set<string>()
  for (const feature of features) {
    const normalized = feature.trim()
    if (normalized) {
      seen.add(normalized)
    }
  }
  return Array.from(seen)
}

export function toLoginSessionModel(
  dto: LoginSessionEnvelopeDTO | OtpVerificationEnvelopeDTO,
): VerifiedLoginSession {
  const username = trimToUndefined(dto.data.username)
  const name = trimToUndefined(dto.data.fullname) ?? username ?? ''
  const user: AuthSessionUser = { name }

  return {
    token: dto.data.accessToken,
    refreshToken: dto.data.refreshToken,
    featureGrants: normalizeFeatureGrants(dto.data.features),
    user,
    username,
  }
}

function isLoginChallengeResponse(
  dto: GatewayLoginResponseDTO,
): dto is LoginChallengeResponseDTO {
  return 'otpToken' in dto.data
}

export function toGatewayLoginModel(
  dto: GatewayLoginResponseDTO,
): GatewayLoginOutcome {
  if (isLoginChallengeResponse(dto)) {
    return {
      kind: 'challenge',
      challenge: toLoginChallengeModel(dto),
    }
  }

  return {
    kind: 'session',
    session: toLoginSessionModel(dto),
  }
}

export function toCheckSessionModel(
  dto: CheckSessionEnvelopeDTO,
): CheckedSession {
  const refreshToken =
    dto.data.refreshToken === null
      ? null
      : trimToUndefined(dto.data.refreshToken)

  return {
    refreshToken,
    featureGrants: normalizeFeatureGrants(dto.data.features),
  }
}

export function toRefreshedSessionModel(
  dto: RefreshSessionEnvelopeDTO,
): RefreshedSession {
  return {
    token: dto.data.accessToken,
    refreshToken: dto.data.refreshToken,
    featureGrants: normalizeFeatureGrants(dto.data.features),
  }
}

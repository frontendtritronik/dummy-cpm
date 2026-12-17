export interface User {
  id?: string
  name: string
  username?: string
  email: string
  role?: string
}

export interface AuthSessionUser {
  id?: string
  name: string
  username?: string
  email?: string
  role?: string
}

export interface LogoutOutcome {
  revoked: boolean
  missingRefreshToken: boolean
  revocationFailed: boolean
}

export interface LoginChallenge {
  otpToken: string
  maskedEmail?: string
}

export interface VerifiedLoginSession {
  token: string
  refreshToken: string
  featureGrants: string[]
  user: AuthSessionUser
  username?: string
}

export type GatewayLoginOutcome =
  | {
      kind: 'challenge'
      challenge: LoginChallenge
    }
  | {
      kind: 'session'
      session: VerifiedLoginSession
    }

export interface CheckedSession {
  refreshToken?: string | null
  featureGrants: string[]
}

export interface RefreshedSession {
  token: string
  refreshToken: string
  featureGrants: string[]
}

import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { env } from '@/app/env'
import { trimToUndefined } from '@/lib/utils'
import {
  normalizeFeatureGrants,
  toCheckSessionModel,
  toRefreshedSessionModel,
} from '../api/auth.adapter'
import {
  checkSession as apiCheckSession,
  logoutSession as apiLogoutSession,
  refreshSession as apiRefreshSession,
} from '../api/auth.api'
import { AuthFlowError } from '../api/auth-errors'
import type {
  CheckSessionEnvelopeDTO,
  LogoutResponseDTO,
  RefreshSessionEnvelopeDTO,
} from '../types/api.type'
import type { AuthSessionUser, LogoutOutcome } from '../types/domain.type'
import { bumpSessionEpoch, getSessionEpoch } from './session-epoch'

const ACCESS_TOKEN_KEY = 'jwt_token'
const REFRESH_TOKEN_KEY = 'refresh_token'
const MAX_TRANSIENT_RETRIES = 3
const DEFAULT_LOGOUT_TIMEOUT_MS = 3000

export interface StorageAdapter {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export const createBrowserStorageAdapter = (
  strategy: string = env.VITE_AUTH_STRATEGY,
): StorageAdapter => ({
  getItem: (key: string) => {
    if (strategy === 'cookie' || typeof window === 'undefined') return null
    return window.sessionStorage?.getItem(key) ?? null
  },
  setItem: (key: string, value: string) => {
    if (strategy === 'jwt' && typeof window !== 'undefined') {
      window.sessionStorage?.setItem(key, value)
    }
  },
  removeItem: (key: string) => {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.removeItem(key)
    }
  },
})

export const createInMemoryStorageAdapter = (
  initialStorage: Record<string, string> = {},
): StorageAdapter => {
  const store = { ...initialStorage }
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
  }
}

export type AuthStatus = 'authenticated' | 'unauthenticated'
export type SessionValidationStatus = 'idle' | 'loading' | 'success' | 'error'

export interface AuthSessionLoginInput {
  token: string
  refreshToken?: string | null
  featureGrants?: readonly string[]
  user: AuthSessionUser
}

export interface AuthSessionDependencies {
  checkSession?: (accessToken: string) => Promise<CheckSessionEnvelopeDTO>
  refreshSession?: (refreshToken: string) => Promise<RefreshSessionEnvelopeDTO>
  logoutSession?: (
    refreshToken: string,
    signal?: AbortSignal,
  ) => Promise<LogoutResponseDTO>
  logoutTimeoutMs?: number
  strategy?: string
  retryDelayMs?: number
}

export interface AuthSessionState {
  user: AuthSessionUser | null
  token: string | null
  refreshToken: string | null
  featureGrants: string[]
  isAuthenticated: boolean
  isSessionValidated: boolean
  sessionValidationStatus: SessionValidationStatus
  isLoggingOut: boolean
  bootstrapAttempted: boolean
  status: AuthStatus
}

export interface AuthSessionActions {
  login: (data: AuthSessionLoginInput) => void
  logout: () => void
  signOut: () => Promise<LogoutOutcome>
  expire: () => void
  getEpoch: () => number
  getToken: () => string | null
  getRefreshToken: () => string | null
  getFeatureGrants: () => readonly string[]
  hasFeatureGrant: (featureCode: string) => boolean
  ensureSession: () => Promise<boolean>
  revalidateSession: () => Promise<boolean>
  refreshActiveSession: () => Promise<string | null>
}

export type AuthSessionStore = AuthSessionState & AuthSessionActions

function isTransientAuthError(error: unknown): boolean {
  if (error instanceof AuthFlowError) {
    return error.code === 'service_unavailable'
  }
  return false
}

function isUnauthorizedAuthError(error: unknown): boolean {
  return error instanceof AuthFlowError && error.code === 'unauthorized'
}

const wait = (ms: number) =>
  ms > 0
    ? new Promise<void>((resolve) => {
        setTimeout(resolve, ms)
      })
    : Promise.resolve()

type TransientRetryOutcome<T> = { kind: 'ok'; value: T } | { kind: 'stale' }

async function runTransientRetryAttempt<T>(params: {
  startEpoch: number
  getCurrentEpoch: () => number
  retryDelayMs: number
  operation: () => Promise<T>
  attempt: number
}): Promise<TransientRetryOutcome<T>> {
  const { startEpoch, getCurrentEpoch, retryDelayMs, operation, attempt } =
    params
  if (startEpoch !== getCurrentEpoch()) {
    return { kind: 'stale' }
  }
  try {
    const value = await operation()
    if (startEpoch !== getCurrentEpoch()) {
      return { kind: 'stale' }
    }
    return { kind: 'ok', value }
  } catch (error) {
    if (startEpoch !== getCurrentEpoch()) {
      return { kind: 'stale' }
    }
    if (!isTransientAuthError(error) || attempt >= MAX_TRANSIENT_RETRIES) {
      throw error
    }
    await wait(retryDelayMs)
    return runTransientRetryAttempt({ ...params, attempt: attempt + 1 })
  }
}

const noop = () => {}

async function raceWithAbortTimeout<T>(
  request: Promise<T>,
  controller: AbortController,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          controller.abort()
          reject(new Error(timeoutMessage))
        }, timeoutMs)
      }),
    ])
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
    }
  }
}

async function executeRefreshSession(params: {
  startEpoch: number
  getCurrentEpoch: () => number
  runWithTransientRetry: <T>(
    startEpoch: number,
    operation: () => Promise<T>,
  ) => Promise<TransientRetryOutcome<T>>
  refreshSessionFn: NonNullable<AuthSessionDependencies['refreshSession']>
  currentRefreshToken: string
  storage: StorageAdapter
  set: (partial: Partial<AuthSessionStore>) => void
  clearSessionState: () => void
  suspendOnNetworkFailure: (startEpoch: number) => void
  onSettled: () => void
}): Promise<string | null> {
  const {
    startEpoch,
    getCurrentEpoch,
    runWithTransientRetry,
    refreshSessionFn,
    currentRefreshToken,
    storage,
    set,
    clearSessionState,
    suspendOnNetworkFailure,
    onSettled,
  } = params

  try {
    const outcome = await runWithTransientRetry(startEpoch, () =>
      refreshSessionFn(currentRefreshToken),
    )
    if (outcome.kind === 'stale' || startEpoch !== getCurrentEpoch()) {
      return null
    }

    const model = toRefreshedSessionModel(outcome.value)
    storage.setItem(ACCESS_TOKEN_KEY, model.token)
    storage.setItem(REFRESH_TOKEN_KEY, model.refreshToken)
    set({
      token: model.token,
      refreshToken: model.refreshToken,
      featureGrants: model.featureGrants,
      isAuthenticated: true,
      isSessionValidated: true,
      sessionValidationStatus: 'success',
      bootstrapAttempted: true,
      status: 'authenticated',
    })
    return model.token
  } catch (error) {
    if (startEpoch !== getCurrentEpoch()) {
      return null
    }
    if (isUnauthorizedAuthError(error)) {
      clearSessionState()
      return null
    }
    suspendOnNetworkFailure(startEpoch)
    return null
  } finally {
    onSettled()
  }
}

async function executeBootstrapSession(params: {
  startEpoch: number
  getCurrentEpoch: () => number
  runWithTransientRetry: <T>(
    startEpoch: number,
    operation: () => Promise<T>,
  ) => Promise<TransientRetryOutcome<T>>
  checkSessionFn: NonNullable<AuthSessionDependencies['checkSession']>
  accessToken: string
  getRefreshToken: () => string | null
  storage: StorageAdapter
  set: (partial: Partial<AuthSessionStore>) => void
  refreshActiveSession: () => Promise<string | null>
  suspendOnNetworkFailure: (startEpoch: number) => void
  onSettled: () => void
}): Promise<boolean> {
  const {
    startEpoch,
    getCurrentEpoch,
    runWithTransientRetry,
    checkSessionFn,
    accessToken,
    getRefreshToken,
    storage,
    set,
    refreshActiveSession,
    suspendOnNetworkFailure,
    onSettled,
  } = params

  try {
    const outcome = await runWithTransientRetry(startEpoch, () =>
      checkSessionFn(accessToken),
    )
    if (outcome.kind === 'stale' || startEpoch !== getCurrentEpoch()) {
      return false
    }

    const model = toCheckSessionModel(outcome.value)
    const currentRefreshToken = getRefreshToken()
    const nextRefreshToken =
      typeof model.refreshToken === 'string' && model.refreshToken.trim()
        ? model.refreshToken
        : currentRefreshToken

    if (nextRefreshToken) {
      storage.setItem(REFRESH_TOKEN_KEY, nextRefreshToken)
    }

    set({
      refreshToken: nextRefreshToken ?? null,
      featureGrants: model.featureGrants,
      isAuthenticated: true,
      isSessionValidated: true,
      sessionValidationStatus: 'success',
      bootstrapAttempted: true,
      status: 'authenticated',
    })
    return true
  } catch (error) {
    if (startEpoch !== getCurrentEpoch()) {
      return false
    }
    if (isUnauthorizedAuthError(error)) {
      const nextToken = await refreshActiveSession()
      return Boolean(nextToken)
    }
    suspendOnNetworkFailure(startEpoch)
    return false
  } finally {
    onSettled()
  }
}

async function executeSignOutRevocation(
  logoutSessionFn: NonNullable<AuthSessionDependencies['logoutSession']>,
  currentRefreshToken: string,
  logoutTimeoutMs: number,
): Promise<LogoutOutcome> {
  const controller = new AbortController()
  const revocationRequest = Promise.resolve(
    logoutSessionFn(currentRefreshToken, controller.signal),
  )
  // Prevent unhandled rejection warnings if the request rejects after timeout wins.
  void revocationRequest.catch(noop)

  try {
    await raceWithAbortTimeout(
      revocationRequest,
      controller,
      logoutTimeoutMs,
      'Logout revocation timed out.',
    )
    return {
      revoked: true,
      missingRefreshToken: false,
      revocationFailed: false,
    }
  } catch {
    controller.abort()
    return {
      revoked: false,
      missingRefreshToken: false,
      revocationFailed: true,
    }
  }
}

export const createAuthSession = (
  storage: StorageAdapter = createBrowserStorageAdapter(),
  deps: AuthSessionDependencies = {},
) => {
  const checkSessionFn = deps.checkSession ?? apiCheckSession
  const refreshSessionFn = deps.refreshSession ?? apiRefreshSession
  const logoutSessionFn = deps.logoutSession ?? apiLogoutSession
  const logoutTimeoutMs = deps.logoutTimeoutMs ?? DEFAULT_LOGOUT_TIMEOUT_MS
  const strategy = deps.strategy ?? env.VITE_AUTH_STRATEGY
  const retryDelayMs = deps.retryDelayMs ?? 0

  const initialToken = storage.getItem(ACCESS_TOKEN_KEY)
  const initialRefreshToken = storage.getItem(REFRESH_TOKEN_KEY)
  const initialAuth = Boolean(initialToken)

  let epoch = 0
  let inFlightBootstrap: { epoch: number; promise: Promise<boolean> } | null =
    null
  let inFlightRefresh: {
    epoch: number
    promise: Promise<string | null>
  } | null = null
  let inFlightLogout: Promise<LogoutOutcome> | null = null

  const runWithTransientRetry = <T>(
    startEpoch: number,
    operation: () => Promise<T>,
  ): Promise<TransientRetryOutcome<T>> =>
    runTransientRetryAttempt({
      startEpoch,
      getCurrentEpoch: () => epoch,
      retryDelayMs,
      operation,
      attempt: 0,
    })

  return createStore<AuthSessionStore>()((set, get) => {
    const clearSessionState = () => {
      const current = get()
      const hasSessionData =
        current.token !== null ||
        current.refreshToken !== null ||
        current.user !== null ||
        current.featureGrants.length > 0 ||
        current.isAuthenticated ||
        current.isSessionValidated ||
        current.sessionValidationStatus !== 'idle' ||
        current.isLoggingOut ||
        current.bootstrapAttempted ||
        current.status !== 'unauthenticated' ||
        inFlightBootstrap !== null ||
        inFlightRefresh !== null

      if (!hasSessionData) {
        return
      }

      epoch = bumpSessionEpoch()
      inFlightBootstrap = null
      inFlightRefresh = null
      storage.removeItem(ACCESS_TOKEN_KEY)
      storage.removeItem(REFRESH_TOKEN_KEY)
      set({
        token: null,
        refreshToken: null,
        user: null,
        featureGrants: [],
        isAuthenticated: false,
        isSessionValidated: false,
        sessionValidationStatus: 'idle',
        isLoggingOut: false,
        bootstrapAttempted: false,
        status: 'unauthenticated',
      })
    }

    const suspendOnNetworkFailure = (startEpoch: number) => {
      if (startEpoch !== epoch) return
      // Keep stored tokens intact when network/5xx prevents verification;
      // clearing in-memory auth avoids redirect loops with /login.
      set({
        featureGrants: [],
        isAuthenticated: false,
        isSessionValidated: false,
        sessionValidationStatus: 'error',
        bootstrapAttempted: true,
        status: 'unauthenticated',
      })
    }

    const refreshActiveSession = async (): Promise<string | null> => {
      if (strategy !== 'jwt') return null

      const startEpoch = epoch
      if (inFlightRefresh?.epoch === startEpoch) {
        return inFlightRefresh.promise
      }

      const currentRefreshToken = get().getRefreshToken()
      if (!currentRefreshToken) {
        clearSessionState()
        return null
      }

      const refreshPromise = executeRefreshSession({
        startEpoch,
        getCurrentEpoch: () => epoch,
        runWithTransientRetry,
        refreshSessionFn,
        currentRefreshToken,
        storage,
        set,
        clearSessionState,
        suspendOnNetworkFailure,
        onSettled: () => {
          if (inFlightRefresh?.epoch === startEpoch) {
            inFlightRefresh = null
          }
        },
      })

      inFlightRefresh = { epoch: startEpoch, promise: refreshPromise }
      return refreshPromise
    }

    const ensureSession = async (): Promise<boolean> => {
      if (strategy !== 'jwt') {
        return get().isAuthenticated
      }
      if (get().isSessionValidated) {
        return get().isAuthenticated
      }

      const accessToken = get().getToken()
      if (!accessToken) {
        return false
      }

      const startEpoch = epoch
      if (inFlightBootstrap?.epoch === startEpoch) {
        return inFlightBootstrap.promise
      }

      set({ sessionValidationStatus: 'loading' })

      const bootstrapPromise = executeBootstrapSession({
        startEpoch,
        getCurrentEpoch: () => epoch,
        runWithTransientRetry,
        checkSessionFn,
        accessToken,
        getRefreshToken: () => get().getRefreshToken(),
        storage,
        set,
        refreshActiveSession,
        suspendOnNetworkFailure,
        onSettled: () => {
          if (inFlightBootstrap?.epoch === startEpoch) {
            inFlightBootstrap = null
          }
        },
      })

      inFlightBootstrap = { epoch: startEpoch, promise: bootstrapPromise }
      return bootstrapPromise
    }

    const revalidateSession = async (): Promise<boolean> => {
      if (strategy !== 'jwt') {
        return get().isAuthenticated
      }
      if (!get().getToken()) {
        set({ sessionValidationStatus: 'error', isAuthenticated: false })
        return false
      }
      set({
        bootstrapAttempted: false,
        isSessionValidated: false,
        sessionValidationStatus: 'loading',
      })
      return ensureSession()
    }

    const signOut = async (): Promise<LogoutOutcome> => {
      if (inFlightLogout) {
        return inFlightLogout
      }

      const currentRefreshToken = get().getRefreshToken()?.trim() ?? ''
      clearSessionState()

      if (!currentRefreshToken) {
        return {
          revoked: false,
          missingRefreshToken: true,
          revocationFailed: false,
        }
      }

      const logoutPromise = executeSignOutRevocation(
        logoutSessionFn,
        currentRefreshToken,
        logoutTimeoutMs,
      ).finally(() => {
        if (inFlightLogout === logoutPromise) {
          inFlightLogout = null
        }
      })

      inFlightLogout = logoutPromise
      return logoutPromise
    }

    return {
      user: null,
      token: initialToken,
      refreshToken: initialRefreshToken,
      featureGrants: [],
      isAuthenticated: initialAuth,
      isSessionValidated: false,
      sessionValidationStatus:
        initialAuth && strategy !== 'jwt' ? 'success' : 'idle',
      isLoggingOut: false,
      bootstrapAttempted: false,
      status: initialAuth ? 'authenticated' : 'unauthenticated',

      login: ({ token, refreshToken, featureGrants, user }) => {
        epoch = bumpSessionEpoch()
        inFlightBootstrap = null
        inFlightRefresh = null
        inFlightLogout = null
        const normalizedRefreshToken = trimToUndefined(refreshToken) ?? null

        storage.setItem(ACCESS_TOKEN_KEY, token)
        if (normalizedRefreshToken) {
          storage.setItem(REFRESH_TOKEN_KEY, normalizedRefreshToken)
        } else {
          storage.removeItem(REFRESH_TOKEN_KEY)
        }

        set({
          token,
          refreshToken: normalizedRefreshToken,
          user,
          featureGrants: normalizeFeatureGrants(featureGrants),
          isAuthenticated: true,
          isSessionValidated: true,
          sessionValidationStatus: 'success',
          isLoggingOut: false,
          bootstrapAttempted: true,
          status: 'authenticated',
        })
      },

      logout: clearSessionState,

      signOut,

      expire: clearSessionState,

      getEpoch: () => getSessionEpoch(),

      getToken: () => {
        return get().token ?? storage.getItem(ACCESS_TOKEN_KEY)
      },

      getRefreshToken: () => {
        return get().refreshToken ?? storage.getItem(REFRESH_TOKEN_KEY)
      },

      getFeatureGrants: () => {
        return get().featureGrants
      },

      hasFeatureGrant: (featureCode: string) => {
        const normalized = featureCode.trim()
        return Boolean(normalized) && get().featureGrants.includes(normalized)
      },

      ensureSession,

      revalidateSession,

      refreshActiveSession,
    }
  })
}

export const authSessionStore = createAuthSession()

// Non-React imperative accessor for network client, route guards, etc.
export const authSession = {
  getState: () => authSessionStore.getState(),
  subscribe: authSessionStore.subscribe,
  getEpoch: () => authSessionStore.getState().getEpoch(),
  getToken: () => authSessionStore.getState().getToken(),
  getRefreshToken: () => authSessionStore.getState().getRefreshToken(),
  getFeatureGrants: () => authSessionStore.getState().getFeatureGrants(),
  hasFeatureGrant: (featureCode: string) =>
    authSessionStore.getState().hasFeatureGrant(featureCode),
  login: (data: AuthSessionLoginInput) =>
    authSessionStore.getState().login(data),
  logout: () => authSessionStore.getState().logout(),
  signOut: () => authSessionStore.getState().signOut(),
  expire: () => authSessionStore.getState().expire(),
  ensureSession: () => authSessionStore.getState().ensureSession(),
  revalidateSession: () => authSessionStore.getState().revalidateSession(),
  refreshActiveSession: () =>
    authSessionStore.getState().refreshActiveSession(),
}

// React hook for UI presentation components
export function useAuthSession<T = AuthSessionStore>(
  selector?: (state: AuthSessionStore) => T,
): T {
  return useStore(
    authSessionStore,
    selector ?? ((state) => state as unknown as T),
  )
}

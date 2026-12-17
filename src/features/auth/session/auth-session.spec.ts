import { describe, expect, it, vi } from 'vitest'
import { AuthFlowError } from '../api/auth-errors'
import { createAuthSession, createInMemoryStorageAdapter } from './auth-session'

describe('AuthSession module', () => {
  it('initializes in unauthenticated state when storage is empty', () => {
    const storage = createInMemoryStorageAdapter()
    const session = createAuthSession(storage)

    const state = session.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.user).toBeNull()
    expect(state.token).toBeNull()
    expect(state.status).toBe('unauthenticated')
  })

  it('synchronously hydrates token and authenticated status when token exists in storage', () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'saved-jwt-token-xyz',
    })
    const session = createAuthSession(storage)

    const state = session.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.token).toBe('saved-jwt-token-xyz')
    expect(state.status).toBe('authenticated')
  })

  it('updates state and persists token on login', () => {
    const storage = createInMemoryStorageAdapter()
    const session = createAuthSession(storage)

    session.getState().login({
      token: 'new-token-123',
      user: { name: 'Alice', email: 'alice@example.com' },
    })

    const state = session.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.token).toBe('new-token-123')
    expect(state.user).toEqual({ name: 'Alice', email: 'alice@example.com' })
    expect(state.status).toBe('authenticated')
    expect(storage.getItem('jwt_token')).toBe('new-token-123')
  })

  it('clears state and storage on logout', () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'existing-token',
    })
    const session = createAuthSession(storage)

    session.getState().login({
      token: 'existing-token',
      user: { name: 'Alice', email: 'alice@example.com' },
    })

    session.getState().logout()

    const state = session.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.token).toBeNull()
    expect(state.user).toBeNull()
    expect(state.status).toBe('unauthenticated')
    expect(storage.getItem('jwt_token')).toBeNull()
  })

  it('clears state and storage on expire (401)', () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'expired-token',
    })
    const session = createAuthSession(storage)

    session.getState().expire()

    const state = session.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.token).toBeNull()
    expect(state.user).toBeNull()
    expect(state.status).toBe('unauthenticated')
    expect(storage.getItem('jwt_token')).toBeNull()
  })

  it('retrieves token reliably via getToken()', () => {
    const storage = createInMemoryStorageAdapter()
    const session = createAuthSession(storage)

    expect(session.getState().getToken()).toBeNull()

    session.getState().login({
      token: 'secure-token',
      user: { name: 'Bob', email: 'bob@example.com' },
    })

    expect(session.getState().getToken()).toBe('secure-token')
  })

  it('persists refreshToken in storage, keeps featureGrants only in memory, and denies unknown codes', () => {
    const store: Record<string, string> = {}
    const storage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value
      },
      removeItem: (key: string) => {
        delete store[key]
      },
    }
    const session = createAuthSession(storage, { strategy: 'jwt' })

    session.getState().login({
      token: 'access-1',
      refreshToken: 'refresh-1',
      featureGrants: ['READ_DASHBOARD', 'READ_USER', 'READ_USER'],
      user: { name: 'Alice' },
    })

    expect(store).toEqual({
      jwt_token: 'access-1',
      refresh_token: 'refresh-1',
    })
    expect(session.getState().getFeatureGrants()).toEqual([
      'READ_DASHBOARD',
      'READ_USER',
    ])
    expect(session.getState().hasFeatureGrant('READ_DASHBOARD')).toBe(true)
    expect(session.getState().hasFeatureGrant('UNKNOWN_CODE')).toBe(false)
    expect(session.getState().hasFeatureGrant('')).toBe(false)

    session.getState().logout()
    expect(store).toEqual({})
    expect(session.getState().getFeatureGrants()).toEqual([])
  })

  it('restores featureGrants via check-session on bootstrap while preserving local refreshToken when null', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'saved-access',
      refresh_token: 'saved-refresh',
    })
    const checkSession = vi.fn().mockResolvedValue({
      data: {
        refreshToken: null,
        features: ['READ_HOME', 'READ_PROFILE'],
      },
    })
    const session = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession,
    })

    expect(session.getState().featureGrants).toEqual([])

    const [first, second] = await Promise.all([
      session.getState().ensureSession(),
      session.getState().ensureSession(),
    ])

    expect(first).toBe(true)
    expect(second).toBe(true)
    expect(checkSession).toHaveBeenCalledTimes(1)
    expect(checkSession).toHaveBeenCalledWith('saved-access')
    expect(session.getState().featureGrants).toEqual([
      'READ_HOME',
      'READ_PROFILE',
    ])
    expect(session.getState().getRefreshToken()).toBe('saved-refresh')
    expect(storage.getItem('refresh_token')).toBe('saved-refresh')
    expect(session.getState().isSessionValidated).toBe(true)
  })

  it('falls back from check-session 401 to refresh and updates tokens + grants atomically', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'expired-access',
      refresh_token: 'valid-refresh',
    })
    const checkSession = vi
      .fn()
      .mockRejectedValue(new AuthFlowError('unauthorized', 'Expired', 401))
    const refreshSession = vi.fn().mockResolvedValue({
      data: {
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        features: ['READ_USER', 'UPDATE_USER'],
      },
    })
    const session = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession,
      refreshSession,
    })

    const ok = await session.getState().ensureSession()

    expect(ok).toBe(true)
    expect(refreshSession).toHaveBeenCalledWith('valid-refresh')
    expect(session.getState().token).toBe('new-access')
    expect(session.getState().refreshToken).toBe('new-refresh')
    expect(session.getState().featureGrants).toEqual([
      'READ_USER',
      'UPDATE_USER',
    ])
    expect(storage.getItem('jwt_token')).toBe('new-access')
    expect(storage.getItem('refresh_token')).toBe('new-refresh')
  })

  it('expires and clears tokens + grants when refresh returns 401', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'expired-access',
      refresh_token: 'invalid-refresh',
    })
    const checkSession = vi
      .fn()
      .mockRejectedValue(new AuthFlowError('unauthorized', 'Expired', 401))
    const refreshSession = vi
      .fn()
      .mockRejectedValue(
        new AuthFlowError('unauthorized', 'Refresh token is invalid', 401),
      )
    const session = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession,
      refreshSession,
    })

    const ok = await session.getState().ensureSession()

    expect(ok).toBe(false)
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(session.getState().isAuthenticated).toBe(false)
    expect(session.getState().token).toBeNull()
    expect(session.getState().refreshToken).toBeNull()
    expect(session.getState().featureGrants).toEqual([])
    expect(storage.getItem('jwt_token')).toBeNull()
    expect(storage.getItem('refresh_token')).toBeNull()
  })

  it('retries up to 3 times on network/5xx failure, recovers if retry succeeds, or retains tokens when exhausted', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'saved-access',
      refresh_token: 'saved-refresh',
    })
    const recoveringCheck = vi
      .fn()
      .mockRejectedValueOnce(
        new AuthFlowError('service_unavailable', 'Network error'),
      )
      .mockRejectedValueOnce(
        new AuthFlowError('service_unavailable', '503', 503),
      )
      .mockResolvedValueOnce({
        data: { refreshToken: null, features: ['READ_DASHBOARD'] },
      })

    const recoveringSession = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession: recoveringCheck,
    })
    expect(await recoveringSession.getState().ensureSession()).toBe(true)
    expect(recoveringCheck).toHaveBeenCalledTimes(3)
    expect(recoveringSession.getState().featureGrants).toEqual([
      'READ_DASHBOARD',
    ])

    const failingCheck = vi
      .fn()
      .mockRejectedValue(
        new AuthFlowError('service_unavailable', 'Network down'),
      )
    const failingSession = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession: failingCheck,
    })
    expect(await failingSession.getState().ensureSession()).toBe(false)
    expect(failingCheck).toHaveBeenCalledTimes(4)
    expect(failingSession.getState().isAuthenticated).toBe(false)
    expect(failingSession.getState().featureGrants).toEqual([])
    expect(failingSession.getState().bootstrapAttempted).toBe(true)
    expect(storage.getItem('jwt_token')).toBe('saved-access')
    expect(storage.getItem('refresh_token')).toBe('saved-refresh')
  })

  it('ignores stale in-flight check-session or refresh responses after logout or account switch', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'account-a-access',
      refresh_token: 'account-a-refresh',
    })
    let resolveStaleCheck!: (value: {
      data: { refreshToken: string | null; features: string[] }
    }) => void
    const checkSession = vi.fn(
      () =>
        new Promise<{
          data: { refreshToken: string | null; features: string[] }
        }>((resolve) => {
          resolveStaleCheck = resolve
        }),
    )
    const session = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession,
    })

    const bootstrapPromise = session.getState().ensureSession()
    session.getState().login({
      token: 'account-b-access',
      refreshToken: 'account-b-refresh',
      featureGrants: ['READ_PROFILE'],
      user: { name: 'Account B' },
    })

    resolveStaleCheck({
      data: {
        refreshToken: 'account-a-next-refresh',
        features: ['DELETE_USER'],
      },
    })

    expect(await bootstrapPromise).toBe(false)
    expect(session.getState().token).toBe('account-b-access')
    expect(session.getState().refreshToken).toBe('account-b-refresh')
    expect(session.getState().featureGrants).toEqual(['READ_PROFILE'])
    expect(storage.getItem('refresh_token')).toBe('account-b-refresh')
  })

  it('performs single-flight logout revocation, clears local state even when revocation fails, and avoids synthetic refreshToken', async () => {
    const storage = createInMemoryStorageAdapter()
    const logoutSession = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
    const session = createAuthSession(storage, {
      strategy: 'jwt',
      logoutSession,
    })

    session.getState().login({
      token: 'acc-1',
      refreshToken: 'ref-1',
      featureGrants: ['READ_USER', 'READ_PROFILE'],
      user: { name: 'User One' },
    })

    const [outcomeA, outcomeB] = await Promise.all([
      session.getState().signOut(),
      session.getState().signOut(),
    ])

    expect(logoutSession).toHaveBeenCalledTimes(1)
    expect(logoutSession).toHaveBeenCalledWith('ref-1', expect.any(AbortSignal))
    expect(outcomeA).toEqual({
      revoked: false,
      missingRefreshToken: false,
      revocationFailed: true,
    })
    expect(outcomeB).toEqual(outcomeA)
    expect(session.getState().isAuthenticated).toBe(false)
    expect(session.getState().featureGrants).toEqual([])
    expect(storage.getItem('jwt_token')).toBeNull()
    expect(storage.getItem('refresh_token')).toBeNull()

    session.getState().login({
      token: 'acc-2',
      refreshToken: null,
      featureGrants: ['READ_USER'],
      user: { name: 'User Two' },
    })
    const noTokenOutcome = await session.getState().signOut()
    expect(logoutSession).toHaveBeenCalledTimes(1)
    expect(noTokenOutcome).toEqual({
      revoked: false,
      missingRefreshToken: true,
      revocationFailed: false,
    })
    expect(session.getState().isAuthenticated).toBe(false)
  })

  it('clears local session immediately when logout revocation hangs and aborts after timeout', async () => {
    const storage = createInMemoryStorageAdapter()
    let observedSignal: AbortSignal | undefined
    const hangingLogout = vi.fn(
      (_refreshToken: string, signal?: AbortSignal) =>
        new Promise<never>(() => {
          observedSignal = signal
        }),
    )

    const session = createAuthSession(storage, {
      strategy: 'jwt',
      logoutSession: hangingLogout,
      logoutTimeoutMs: 25,
    })

    session.getState().login({
      token: 'acc-hang',
      refreshToken: 'ref-hang',
      featureGrants: ['READ_USER', 'READ_PROFILE'],
      user: { name: 'Hanging Logout User' },
    })

    const signOutPromise = session.getState().signOut()

    // Local session state and storage are cleared synchronously without waiting for revocation.
    expect(session.getState().isAuthenticated).toBe(false)
    expect(session.getState().token).toBeNull()
    expect(session.getState().refreshToken).toBeNull()
    expect(session.getState().user).toBeNull()
    expect(session.getState().featureGrants).toEqual([])
    expect(storage.getItem('jwt_token')).toBeNull()
    expect(storage.getItem('refresh_token')).toBeNull()

    const outcome = await signOutPromise
    expect(observedSignal?.aborted).toBe(true)
    expect(outcome).toEqual({
      revoked: false,
      missingRefreshToken: false,
      revocationFailed: true,
    })
  })

  it('tracks sessionValidationStatus and recovers on revalidateSession', async () => {
    const storage = createInMemoryStorageAdapter({
      jwt_token: 'saved-access',
      refresh_token: 'saved-refresh',
    })
    const checkSession = vi
      .fn()
      .mockRejectedValue(new AuthFlowError('service_unavailable', 'Down', 503))

    const session = createAuthSession(storage, {
      strategy: 'jwt',
      checkSession,
    })

    expect(await session.getState().ensureSession()).toBe(false)
    expect(session.getState().sessionValidationStatus).toBe('error')

    checkSession.mockResolvedValue({
      data: { refreshToken: null, features: ['READ_USER'] },
    })
    expect(await session.getState().revalidateSession()).toBe(true)
    expect(session.getState().sessionValidationStatus).toBe('success')
    expect(session.getState().featureGrants).toEqual(['READ_USER'])
  })
})

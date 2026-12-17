import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { FeatureKey } from '@/app/feature-access'
import { authSession } from '../session/auth-session'
import { useCan } from './use-can'

describe('useCan', () => {
  afterEach(() => {
    cleanup()
    authSession.logout()
  })

  it('reflects mapped AuthSession featureGrants reactively and denies unknown or CRUD-only requests', () => {
    authSession.logout()
    const { result } = renderHook(() => ({
      canReadUsers: useCan('users.read'),
      canCreateUsers: useCan('users.create'),
      canReadRoles: useCan('roles.read'),
      canReadProfile: useCan('profile.read'),
      canUnknown: useCan('unknown.permission' as unknown as FeatureKey),
    }))

    expect(result.current.canReadUsers).toBe(false)
    expect(result.current.canUnknown).toBe(false)

    act(() => {
      authSession.login({
        token: 'jwt-1',
        refreshToken: 'refresh-1',
        featureGrants: ['CREATE_USER', 'READ_PROFILE'],
        user: { name: 'Tester' },
      })
    })

    expect(result.current.canReadUsers).toBe(false)
    expect(result.current.canCreateUsers).toBe(true)
    expect(result.current.canReadRoles).toBe(false)
    expect(result.current.canReadProfile).toBe(true)
    expect(result.current.canUnknown).toBe(false)

    act(() => {
      authSession.logout()
    })

    expect(result.current.canCreateUsers).toBe(false)
    expect(result.current.canReadProfile).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import {
  ALL_BACKEND_FEATURE_CODES,
  ALL_FRONTEND_FEATURE_KEYS,
  BACKEND_TO_FEATURE_KEY,
  FEATURE_KEY_TO_BACKEND_CODE,
  hasFeatureAccess,
  mapBackendFeatureCode,
  resolveFrontendFeatureKeys,
} from './feature-access'

const EXPECTED_B2_MAPPING = [
  ['UPDATE_FEATURE', 'features.update'],
  ['READ_NEW_DASHBOARD', 'dashboard.new.read'],
  ['CREATE_ACTIVITY', 'activity.create'],
  ['READ_ROLE', 'roles.read'],
  ['CREATE_USER', 'users.create'],
  ['DELETE_USER', 'users.delete'],
  ['DELETE_FEATURE', 'features.delete'],
  ['UPDATE_USER', 'users.update'],
  ['READ_PROFILE', 'profile.read'],
  ['READ_USER', 'users.read'],
  ['UPDATE_ROLE', 'roles.update'],
  ['CREATE_FEATURE', 'features.create'],
  ['READ_FEATURE', 'features.read'],
  ['DELETE_ROLE', 'roles.delete'],
  ['READ_DASHBOARD', 'dashboard.read'],
  ['CREATE_ROLE', 'roles.create'],
  ['READ_ACTIVITY', 'activity.read'],
  ['READ_HOME', 'home.read'],
  ['UPDATE_PROFILE', 'profile.update'],
  ['READ_MONITORING', 'monitoring.read'],
  ['UPDATE_MONITORING_JOB', 'monitoring.jobs.update'],
] as const

describe('feature-access B2 registry', () => {
  it('maps every backend code in table B2 exactly once to a unique frontend feature key', () => {
    expect(ALL_BACKEND_FEATURE_CODES).toHaveLength(21)
    expect(ALL_FRONTEND_FEATURE_KEYS).toHaveLength(21)
    expect(new Set(Object.values(BACKEND_TO_FEATURE_KEY)).size).toBe(21)
    expect(new Set(Object.values(FEATURE_KEY_TO_BACKEND_CODE)).size).toBe(21)

    for (const [backendCode, featureKey] of EXPECTED_B2_MAPPING) {
      expect(mapBackendFeatureCode(backendCode)).toBe(featureKey)
      expect(FEATURE_KEY_TO_BACKEND_CODE[featureKey]).toBe(backendCode)
    }
  })

  it('keeps READ_DASHBOARD and READ_NEW_DASHBOARD distinct', () => {
    expect(mapBackendFeatureCode('READ_DASHBOARD')).toBe('dashboard.read')
    expect(mapBackendFeatureCode('READ_NEW_DASHBOARD')).toBe(
      'dashboard.new.read',
    )
    expect(hasFeatureAccess('dashboard.read', ['READ_DASHBOARD'])).toBe(true)
    expect(hasFeatureAccess('dashboard.new.read', ['READ_DASHBOARD'])).toBe(
      false,
    )
    expect(hasFeatureAccess('dashboard.read', ['READ_NEW_DASHBOARD'])).toBe(
      false,
    )
  })

  it('denies unknown codes, empty grants, unknown feature keys, and prototype properties', () => {
    expect(mapBackendFeatureCode('UNKNOWN_BACKEND_CODE')).toBeNull()
    expect(resolveFrontendFeatureKeys(['UNKNOWN_CODE', 'READ_USER'])).toEqual([
      'users.read',
    ])
    expect(hasFeatureAccess('users.read', [])).toBe(false)
    expect(hasFeatureAccess('users.unknown', ['READ_USER'])).toBe(false)
    expect(hasFeatureAccess('toString', ['READ_USER'])).toBe(false)
    expect(hasFeatureAccess('users.read', ['ADMIN'])).toBe(false)
  })
})

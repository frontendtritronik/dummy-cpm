export const FEATURE_KEY_TO_BACKEND_CODE = {
  'features.update': 'UPDATE_FEATURE',
  'dashboard.new.read': 'READ_NEW_DASHBOARD',
  'activity.create': 'CREATE_ACTIVITY',
  'roles.read': 'READ_ROLE',
  'users.create': 'CREATE_USER',
  'users.delete': 'DELETE_USER',
  'features.delete': 'DELETE_FEATURE',
  'users.update': 'UPDATE_USER',
  'profile.read': 'READ_PROFILE',
  'users.read': 'READ_USER',
  'roles.update': 'UPDATE_ROLE',
  'features.create': 'CREATE_FEATURE',
  'features.read': 'READ_FEATURE',
  'roles.delete': 'DELETE_ROLE',
  'dashboard.read': 'READ_DASHBOARD',
  'roles.create': 'CREATE_ROLE',
  'activity.read': 'READ_ACTIVITY',
  'home.read': 'READ_HOME',
  'profile.update': 'UPDATE_PROFILE',
  'monitoring.read': 'READ_MONITORING',
  'monitoring.jobs.update': 'UPDATE_MONITORING_JOB',
} as const

export type FeatureKey = keyof typeof FEATURE_KEY_TO_BACKEND_CODE
export type BackendFeatureCode =
  (typeof FEATURE_KEY_TO_BACKEND_CODE)[FeatureKey]

export const BACKEND_TO_FEATURE_KEY: Readonly<
  Record<BackendFeatureCode, FeatureKey>
> = Object.fromEntries(
  Object.entries(FEATURE_KEY_TO_BACKEND_CODE).map(([featureKey, code]) => [
    code,
    featureKey,
  ]),
) as Readonly<Record<BackendFeatureCode, FeatureKey>>

export const ALL_BACKEND_FEATURE_CODES = Object.keys(
  BACKEND_TO_FEATURE_KEY,
) as readonly BackendFeatureCode[]

export const ALL_FRONTEND_FEATURE_KEYS = Object.keys(
  FEATURE_KEY_TO_BACKEND_CODE,
) as readonly FeatureKey[]

export function isKnownFeatureKey(value: string): value is FeatureKey {
  const normalized = value.trim()
  return Object.hasOwn(FEATURE_KEY_TO_BACKEND_CODE, normalized)
}

export function mapBackendFeatureCode(code: string): FeatureKey | null {
  const normalized = code.trim()
  if (!Object.hasOwn(BACKEND_TO_FEATURE_KEY, normalized)) {
    return null
  }
  return BACKEND_TO_FEATURE_KEY[normalized as BackendFeatureCode]
}

export function resolveFrontendFeatureKeys(
  backendCodes: readonly string[],
): readonly FeatureKey[] {
  const seen = new Set<FeatureKey>()
  for (const code of backendCodes) {
    const mapped = mapBackendFeatureCode(code)
    if (mapped) {
      seen.add(mapped)
    }
  }
  return Array.from(seen)
}

export function hasFeatureAccess(
  featureKey: string,
  activeBackendCodes: readonly string[],
): boolean {
  const normalizedKey = featureKey.trim()
  if (!isKnownFeatureKey(normalizedKey) || activeBackendCodes.length === 0) {
    return false
  }
  const requiredBackendCode = FEATURE_KEY_TO_BACKEND_CODE[normalizedKey]
  return activeBackendCodes.some((code) => code.trim() === requiredBackendCode)
}

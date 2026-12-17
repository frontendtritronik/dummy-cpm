import { z } from 'zod'

export const MSW_FEATURE_IDS = [
  'auth',
  'roles',
  'users',
  'jobs',
  'instances',
] as const

export type MswFeatureId = (typeof MSW_FEATURE_IDS)[number]

const VALID_MSW_FEATURE_SET = new Set<string>(MSW_FEATURE_IDS)

const apiUrlSchema = z.url('VITE_API_URL must be a valid URL').refine(
  (value) => {
    try {
      const url = new URL(value)
      return (
        (url.protocol === 'http:' || url.protocol === 'https:') &&
        !url.username &&
        !url.password
      )
    } catch {
      return false
    }
  },
  {
    message: 'VITE_API_URL must be HTTP(S) and must not include credentials',
  },
)

const envSchema = z.object({
  VITE_API_URL: apiUrlSchema,
  VITE_AUTH_STRATEGY: z.enum(['cookie', 'jwt']).default('cookie'),
})

const mswFlagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true')

type RuntimeEnv = {
  VITE_API_URL?: unknown
  VITE_AUTH_STRATEGY?: unknown
  VITE_ENABLE_MSW?: unknown
  VITE_MSW_FEATURES?: unknown
}

declare global {
  interface Window {
    _env_?: RuntimeEnv
  }
}

function getSourceEnv(): Record<string, unknown> {
  if (!import.meta.env.PROD) {
    return import.meta.env
  }
  return typeof window === 'undefined' ? {} : (window._env_ ?? {})
}

function isStagingMode(): boolean {
  return !import.meta.env.DEV && import.meta.env.MODE === 'staging'
}

function parseMswFeatures(
  rawValue: unknown,
  options: { enabled: boolean; requireExplicitWhenEnabled: boolean },
): { success: true; data: MswFeatureId[] } | { success: false } {
  if (!options.enabled) {
    return { success: true, data: [] }
  }

  if (rawValue === undefined || rawValue === null) {
    if (options.requireExplicitWhenEnabled) {
      return { success: false }
    }
    return { success: true, data: [...MSW_FEATURE_IDS] }
  }

  if (typeof rawValue !== 'string') {
    return { success: false }
  }

  const trimmed = rawValue.trim()
  if (trimmed === '') {
    if (options.requireExplicitWhenEnabled) {
      return { success: false }
    }
    return { success: true, data: [...MSW_FEATURE_IDS] }
  }

  const tokens = trimmed.split(',').map((token) => token.trim())
  const features: MswFeatureId[] = []
  const seen = new Set<MswFeatureId>()

  for (const token of tokens) {
    if (!token || !VALID_MSW_FEATURE_SET.has(token)) {
      return { success: false }
    }
    const featureId = token as MswFeatureId
    if (!seen.has(featureId)) {
      seen.add(featureId)
      features.push(featureId)
    }
  }

  if (options.requireExplicitWhenEnabled && features.length === 0) {
    return { success: false }
  }

  return { success: true, data: features }
}

const sourceEnv = getSourceEnv()

const parsed = envSchema.safeParse({
  VITE_API_URL: sourceEnv.VITE_API_URL,
  VITE_AUTH_STRATEGY: sourceEnv.VITE_AUTH_STRATEGY,
})

const supportsMsw = import.meta.env.DEV || isStagingMode()
const mswSourceEnv: Record<string, unknown> = import.meta.env.DEV
  ? import.meta.env
  : sourceEnv

const parsedMswFlag = supportsMsw
  ? mswFlagSchema.safeParse(mswSourceEnv.VITE_ENABLE_MSW)
  : { success: true as const, data: false }

const parsedMswFeatures = supportsMsw
  ? parseMswFeatures(mswSourceEnv.VITE_MSW_FEATURES, {
      enabled: parsedMswFlag.success ? parsedMswFlag.data : false,
      requireExplicitWhenEnabled: isStagingMode(),
    })
  : { success: true as const, data: [] as MswFeatureId[] }

if (!parsed.success || !parsedMswFlag.success || !parsedMswFeatures.success) {
  const invalidKeys = [
    ...(!parsed.success
      ? parsed.error.issues.map((issue) =>
          String(issue.path[0] ?? 'environment configuration'),
        )
      : []),
    ...(!parsedMswFlag.success ? ['VITE_ENABLE_MSW'] : []),
    ...(!parsedMswFeatures.success ? ['VITE_MSW_FEATURES'] : []),
  ]
  const message = `Invalid environment variables: ${invalidKeys.join(', ')}`
  console.error(message)
  throw new Error(message)
}

export const env = parsed.data
export const isMswEnabled = parsedMswFlag.data
export const mswFeatures: readonly MswFeatureId[] = parsedMswFeatures.data

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const LOCAL_API_URL = 'http://localhost:3000/api'

const loadEnv = async () => {
  vi.resetModules()
  return import('./env')
}

describe('environment configuration', () => {
  beforeEach(() => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('PROD', false)
    vi.stubEnv('MODE', 'development')
    vi.stubEnv('VITE_API_URL', LOCAL_API_URL)
    vi.stubEnv('VITE_AUTH_STRATEGY', 'cookie')
    vi.stubEnv('VITE_ENABLE_MSW', 'false')
    vi.unstubAllEnvs()
    vi.stubEnv('DEV', true)
    vi.stubEnv('PROD', false)
    vi.stubEnv('MODE', 'development')
    vi.stubEnv('VITE_API_URL', LOCAL_API_URL)
    vi.stubEnv('VITE_AUTH_STRATEGY', 'cookie')
    vi.stubEnv('VITE_ENABLE_MSW', 'false')
    delete (import.meta.env as Record<string, unknown>).VITE_MSW_FEATURES
    window._env_ = {}
  })

  afterEach(() => {
    delete window._env_
    delete (import.meta.env as Record<string, unknown>).VITE_MSW_FEATURES
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('uses Vite dotenv values during development', async () => {
    window._env_ = {
      VITE_API_URL: 'https://runtime.example.invalid/api',
      VITE_AUTH_STRATEGY: 'jwt',
      VITE_ENABLE_MSW: 'true',
      VITE_MSW_FEATURES: 'jobs',
    }

    const { env, isMswEnabled, mswFeatures } = await loadEnv()

    expect(env).toEqual({
      VITE_API_URL: LOCAL_API_URL,
      VITE_AUTH_STRATEGY: 'cookie',
    })
    expect(isMswEnabled).toBe(false)
    expect(mswFeatures).toEqual([])
  })

  it('enables all MSW features in development when VITE_ENABLE_MSW is true without a feature list', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'true')

    const { isMswEnabled, mswFeatures } = await loadEnv()

    expect(isMswEnabled).toBe(true)
    expect(mswFeatures).toEqual(['auth', 'roles', 'users', 'jobs', 'instances'])
  })

  it('enables all MSW features in development when VITE_MSW_FEATURES is blank', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'true')
    vi.stubEnv('VITE_MSW_FEATURES', '   ')

    const { isMswEnabled, mswFeatures } = await loadEnv()

    expect(isMswEnabled).toBe(true)
    expect(mswFeatures).toEqual(['auth', 'roles', 'users', 'jobs', 'instances'])
  })

  it('parses and deduplicates selected MSW features in development', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'true')
    vi.stubEnv('VITE_MSW_FEATURES', ' jobs , instances , jobs ')

    const { isMswEnabled, mswFeatures } = await loadEnv()

    expect(isMswEnabled).toBe(true)
    expect(mswFeatures).toEqual(['jobs', 'instances'])
  })

  it('rejects unknown or malformed MSW feature IDs in development without logging the value', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'true')
    vi.stubEnv('VITE_MSW_FEATURES', 'jobs,secret-feature')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loadEnv()).rejects.toThrow('VITE_MSW_FEATURES')

    expect(errorSpy).toHaveBeenCalledWith(
      'Invalid environment variables: VITE_MSW_FEATURES',
    )
    expect(errorSpy.mock.calls.flat().join(' ')).not.toContain('secret-feature')
  })

  it('rejects trailing or empty comma segments in VITE_MSW_FEATURES', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'true')
    vi.stubEnv('VITE_MSW_FEATURES', 'jobs,,instances')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loadEnv()).rejects.toThrow('VITE_MSW_FEATURES')

    expect(errorSpy).toHaveBeenCalledWith(
      'Invalid environment variables: VITE_MSW_FEATURES',
    )
  })

  it('uses runtime allowlist and ignores MSW configuration in standard production bundles', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'production')
    vi.stubEnv('VITE_API_URL', 'https://build.example.invalid/api')
    vi.stubEnv('VITE_ENABLE_MSW', 'true')
    vi.stubEnv('VITE_MSW_FEATURES', 'jobs,instances')
    window._env_ = {
      VITE_API_URL: 'https://runtime.example.invalid/api',
      VITE_AUTH_STRATEGY: 'jwt',
      VITE_ENABLE_MSW: 'true',
      VITE_MSW_FEATURES: 'jobs,instances',
    }

    const { env, isMswEnabled, mswFeatures } = await loadEnv()

    expect(env).toEqual({
      VITE_API_URL: 'https://runtime.example.invalid/api',
      VITE_AUTH_STRATEGY: 'jwt',
    })
    expect(isMswEnabled).toBe(false)
    expect(mswFeatures).toEqual([])
  })

  it('activates selected MSW features from runtime env in staging mode', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'staging')
    window._env_ = {
      VITE_API_URL: 'https://staging-api.example.invalid/api',
      VITE_AUTH_STRATEGY: 'cookie',
      VITE_ENABLE_MSW: 'true',
      VITE_MSW_FEATURES: 'jobs, instances',
    }

    const { env, isMswEnabled, mswFeatures } = await loadEnv()

    expect(env.VITE_API_URL).toBe('https://staging-api.example.invalid/api')
    expect(isMswEnabled).toBe(true)
    expect(mswFeatures).toEqual(['jobs', 'instances'])
  })

  it('keeps MSW disabled by default in staging and ignores leftover feature list when toggled off', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'staging')
    window._env_ = {
      VITE_API_URL: 'https://staging-api.example.invalid/api',
      VITE_ENABLE_MSW: 'false',
      VITE_MSW_FEATURES: 'jobs,instances',
    }

    const { isMswEnabled, mswFeatures } = await loadEnv()

    expect(isMswEnabled).toBe(false)
    expect(mswFeatures).toEqual([])
  })

  it.each([undefined, '', '   ', 'unknown-feature', 'jobs,unknown', 123])(
    'rejects missing, empty, or unknown VITE_MSW_FEATURES when MSW is enabled in staging',
    async (rawFeatures) => {
      vi.stubEnv('DEV', false)
      vi.stubEnv('PROD', true)
      vi.stubEnv('MODE', 'staging')
      window._env_ = {
        VITE_API_URL: 'https://staging-api.example.invalid/api',
        VITE_ENABLE_MSW: 'true',
        VITE_MSW_FEATURES: rawFeatures,
      }
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(loadEnv()).rejects.toThrow('VITE_MSW_FEATURES')

      expect(errorSpy).toHaveBeenCalledWith(
        'Invalid environment variables: VITE_MSW_FEATURES',
      )
      if (typeof rawFeatures === 'string' && rawFeatures.trim()) {
        expect(errorSpy.mock.calls.flat().join(' ')).not.toContain(rawFeatures)
      }
    },
  )

  it('defaults the runtime auth strategy to cookie', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'production')
    window._env_ = { VITE_API_URL: 'https://runtime.example.invalid/api' }

    const { env } = await loadEnv()

    expect(env.VITE_AUTH_STRATEGY).toBe('cookie')
  })

  it('fails when the production runtime API URL is missing', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'production')
    window._env_ = {}
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loadEnv()).rejects.toThrow('VITE_API_URL')

    expect(errorSpy).toHaveBeenCalledWith(
      'Invalid environment variables: VITE_API_URL',
    )
  })

  it.each([
    'ftp://runtime.example.invalid/api',
    'https://user:password@runtime.example.invalid/api',
  ])(
    'rejects an unsafe runtime API URL without logging its value',
    async (url) => {
      vi.stubEnv('DEV', false)
      vi.stubEnv('PROD', true)
      vi.stubEnv('MODE', 'production')
      window._env_ = { VITE_API_URL: url }
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(loadEnv()).rejects.toThrow('VITE_API_URL')

      expect(errorSpy.mock.calls.flat().join(' ')).not.toContain(url)
    },
  )

  it('rejects an unsupported runtime auth strategy', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'production')
    window._env_ = {
      VITE_API_URL: 'https://runtime.example.invalid/api',
      VITE_AUTH_STRATEGY: 'unsupported',
    }

    await expect(loadEnv()).rejects.toThrow('VITE_AUTH_STRATEGY')
  })

  it('rejects an unsupported development MSW flag without logging its value', async () => {
    vi.stubEnv('VITE_ENABLE_MSW', 'enabled')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loadEnv()).rejects.toThrow('VITE_ENABLE_MSW')

    expect(errorSpy).toHaveBeenCalledWith(
      'Invalid environment variables: VITE_ENABLE_MSW',
    )
    expect(errorSpy.mock.calls.flat().join(' ')).not.toContain('enabled')
  })

  it('rejects an unsupported staging MSW flag without logging its value', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.stubEnv('MODE', 'staging')
    window._env_ = {
      VITE_API_URL: 'https://staging-api.example.invalid/api',
      VITE_ENABLE_MSW: 'enabled-staging',
    }
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loadEnv()).rejects.toThrow('VITE_ENABLE_MSW')

    expect(errorSpy).toHaveBeenCalledWith(
      'Invalid environment variables: VITE_ENABLE_MSW',
    )
    expect(errorSpy.mock.calls.flat().join(' ')).not.toContain(
      'enabled-staging',
    )
  })
})

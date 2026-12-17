import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  prepareMswRuntime,
  shouldRequireMswServiceWorker,
} from '@/app/msw-bootstrap'
import { selectBrowserHandlers } from './handlers'
import { startBrowserMsw } from './browser'

const mockWorkerStart = vi.fn()
const mockSetupWorker = vi.fn<
  (...handlers: unknown[]) => { start: typeof mockWorkerStart }
>(() => ({
  start: mockWorkerStart,
}))

vi.mock('msw/browser', () => ({
  setupWorker: (...args: unknown[]) => mockSetupWorker(...args),
}))

describe('startBrowserMsw', () => {
  beforeEach(() => {
    mockWorkerStart.mockReset()
    mockSetupWorker.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('continues bootstrap in development when worker.start resolves undefined in Fetch/XHR fallback mode', async () => {
    mockWorkerStart.mockResolvedValue(undefined)
    const renderApp = vi.fn()
    const requireServiceWorkerRegistration = shouldRequireMswServiceWorker({
      DEV: true,
      MODE: 'development',
    })

    expect(requireServiceWorkerRegistration).toBe(false)

    await prepareMswRuntime({
      enabled: true,
      features: ['jobs'],
      startWorker: async (features) => {
        const registration = await startBrowserMsw(features, {
          requireServiceWorkerRegistration,
        })
        expect(registration).toBeUndefined()
      },
    })
    renderApp()

    expect(mockSetupWorker).toHaveBeenCalledWith(
      ...selectBrowserHandlers(['jobs']),
    )
    expect(mockWorkerStart).toHaveBeenCalledWith({
      onUnhandledFrame: 'bypass',
    })
    expect(renderApp).toHaveBeenCalledTimes(1)
  })

  it('stops bootstrap in staging when worker.start resolves undefined without a Service Worker registration', async () => {
    mockWorkerStart.mockResolvedValue(undefined)
    const renderApp = vi.fn()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const requireServiceWorkerRegistration = shouldRequireMswServiceWorker({
      DEV: false,
      MODE: 'staging',
    })

    expect(requireServiceWorkerRegistration).toBe(true)

    await expect(
      prepareMswRuntime({
        enabled: true,
        features: ['jobs', 'instances'],
        startWorker: (features) =>
          startBrowserMsw(features, { requireServiceWorkerRegistration }),
      }).then(renderApp),
    ).rejects.toThrow(
      'MSW Service Worker failed to register before application bootstrap.',
    )

    expect(renderApp).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to start MSW worker before bootstrap',
    )
  })

  it('returns the Service Worker registration and continues bootstrap in staging when registration succeeds', async () => {
    const fakeRegistration = { scope: '/' } as ServiceWorkerRegistration
    mockWorkerStart.mockResolvedValue(fakeRegistration)
    const requireServiceWorkerRegistration = shouldRequireMswServiceWorker({
      DEV: false,
      MODE: 'staging',
    })

    await expect(
      startBrowserMsw(['jobs', 'instances'], {
        requireServiceWorkerRegistration,
      }),
    ).resolves.toBe(fakeRegistration)
  })

  it.each([
    {
      label: 'development',
      env: { DEV: true, MODE: 'development' },
    },
    {
      label: 'staging',
      env: { DEV: false, MODE: 'staging' },
    },
  ])(
    'propagates worker.start() rejection and halts bootstrap in $label',
    async ({ env }) => {
      const startError = new Error('Worker registration failed')
      mockWorkerStart.mockRejectedValue(startError)
      const renderApp = vi.fn()
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const requireServiceWorkerRegistration =
        shouldRequireMswServiceWorker(env)

      await expect(
        prepareMswRuntime({
          enabled: true,
          features: ['jobs'],
          startWorker: (features) =>
            startBrowserMsw(features, { requireServiceWorkerRegistration }),
        }).then(renderApp),
      ).rejects.toThrow(startError)

      expect(renderApp).not.toHaveBeenCalled()
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to start MSW worker before bootstrap',
      )
    },
  )
})

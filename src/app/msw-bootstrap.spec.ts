import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareMswRuntime, unregisterMswServiceWorkers } from './msw-bootstrap'

function createMockRegistration(
  scriptURL: string,
  unregister = vi.fn().mockResolvedValue(true),
) {
  return {
    active: { scriptURL } as ServiceWorker,
    installing: null,
    waiting: null,
    unregister,
  } as unknown as ServiceWorkerRegistration
}

describe('MSW bootstrap and cleanup', () => {
  const originalServiceWorker = Object.getOwnPropertyDescriptor(
    navigator,
    'serviceWorker',
  )

  afterEach(() => {
    if (originalServiceWorker) {
      Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker)
    } else {
      delete (navigator as unknown as Record<string, unknown>).serviceWorker
    }
    vi.restoreAllMocks()
  })

  it('starts the worker with selected features before continuing when enabled', async () => {
    const events: string[] = []
    const startWorker = vi.fn(async (features) => {
      events.push(`start:${features.join(',')}`)
    })

    await prepareMswRuntime({
      enabled: true,
      features: ['jobs', 'instances'],
      startWorker,
    })
    events.push('render')

    expect(startWorker).toHaveBeenCalledWith(['jobs', 'instances'])
    expect(events).toEqual(['start:jobs,instances', 'render'])
  })

  it('stops bootstrap before rendering if worker startup fails', async () => {
    const renderApp = vi.fn()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const startWorker = vi.fn().mockRejectedValue(new Error('SW failed'))

    await expect(
      prepareMswRuntime({
        enabled: true,
        features: ['jobs'],
        startWorker,
      }).then(renderApp),
    ).rejects.toThrow('SW failed')

    expect(renderApp).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to start MSW worker before bootstrap',
    )
  })

  it('unregisters leftover MSW Service Workers when disabled without touching unrelated workers', async () => {
    const mswUnregister = vi.fn().mockResolvedValue(true)
    const otherUnregister = vi.fn().mockResolvedValue(true)
    const startWorker = vi.fn()

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi
          .fn()
          .mockResolvedValue([
            createMockRegistration(
              'https://staging.example.invalid/mockServiceWorker.js',
              mswUnregister,
            ),
            createMockRegistration(
              'https://staging.example.invalid/app-sw.js',
              otherUnregister,
            ),
          ]),
      },
    })

    await prepareMswRuntime({
      enabled: false,
      features: [],
      startWorker,
    })

    expect(startWorker).not.toHaveBeenCalled()
    expect(mswUnregister).toHaveBeenCalledTimes(1)
    expect(otherUnregister).not.toHaveBeenCalled()
  })

  it('warns and resolves cleanly if Service Worker cleanup fails', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi
          .fn()
          .mockRejectedValue(new Error('ServiceWorker blocked')),
      },
    })

    await expect(unregisterMswServiceWorkers()).resolves.toBeUndefined()
    expect(warnSpy).toHaveBeenCalled()
  })
})

import type { MswFeatureId } from './env'

const MSW_SERVICE_WORKER_PATH = '/mockServiceWorker.js'

export interface MswBootstrapOptions {
  enabled: boolean
  features: readonly MswFeatureId[]
  startWorker: (features: readonly MswFeatureId[]) => Promise<unknown>
}

export function shouldRequireMswServiceWorker(env: {
  DEV?: boolean
  MODE?: string
}): boolean {
  return !env.DEV && env.MODE === 'staging'
}

function isMswRegistration(registration: ServiceWorkerRegistration): boolean {
  const urls = [
    registration.active?.scriptURL,
    registration.installing?.scriptURL,
    registration.waiting?.scriptURL,
  ]

  return urls.some((scriptUrl) => {
    if (!scriptUrl) return false
    try {
      return new URL(scriptUrl).pathname.endsWith(MSW_SERVICE_WORKER_PATH)
    } catch {
      return scriptUrl.endsWith(MSW_SERVICE_WORKER_PATH)
    }
  })
}

export async function unregisterMswServiceWorkers(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    const mswRegistrations = registrations.filter(isMswRegistration)
    await Promise.all(
      mswRegistrations.map((registration) => registration.unregister()),
    )
  } catch (error) {
    console.warn('Failed to clean up MSW Service Worker registration', error)
  }
}

export async function prepareMswRuntime(
  options: MswBootstrapOptions,
): Promise<void> {
  if (!options.enabled) {
    await unregisterMswServiceWorkers()
    return
  }

  try {
    await options.startWorker(options.features)
  } catch (error) {
    console.error('Failed to start MSW worker before bootstrap')
    throw error
  }
}

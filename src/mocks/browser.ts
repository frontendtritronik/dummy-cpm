import { setupWorker } from 'msw/browser'
import type { MswFeatureId } from '@/app/env'
import { selectBrowserHandlers } from './handlers'

export interface StartBrowserMswOptions {
  requireServiceWorkerRegistration?: boolean
}

export async function startBrowserMsw(
  features: readonly MswFeatureId[],
  options: StartBrowserMswOptions = {},
): Promise<ServiceWorkerRegistration | undefined> {
  const worker = setupWorker(...selectBrowserHandlers(features))
  const registration = await worker.start({
    onUnhandledFrame: 'bypass',
  })

  if (options.requireServiceWorkerRegistration && !registration) {
    throw new Error(
      'MSW Service Worker failed to register before application bootstrap.',
    )
  }

  return registration
}

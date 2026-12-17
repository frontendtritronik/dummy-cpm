import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { isMswEnabled, mswFeatures } from './app/env'
import {
  prepareMswRuntime,
  shouldRequireMswServiceWorker,
} from './app/msw-bootstrap'
import './app/i18n'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { routeTree } from './app/routeTree.gen'

import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/query-client'
import { configureApiAuthAccess } from './lib/axios'
import { authSession } from './features/auth/session/auth-session'

configureApiAuthAccess({
  getToken: () => authSession.getToken(),
  refreshSession: () => authSession.refreshActiveSession(),
  expire: () => authSession.expire(),
})

const router = createRouter({
  routeTree,
  context: {
    queryClient,
  },
  defaultPreload: 'intent',
  // Since we're using React Query, we don't want loader calls to ever be stale
  // This will ensure that the loader is always called when the route is preloaded or visited
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const renderApplication = () => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  )
}

const bootstrapApplication = async () => {
  if (import.meta.env.DEV || import.meta.env.MODE === 'staging') {
    const requireServiceWorkerRegistration = shouldRequireMswServiceWorker(
      import.meta.env,
    )
    await prepareMswRuntime({
      enabled: isMswEnabled,
      features: mswFeatures,
      startWorker: async (selectedFeatures) => {
        const { startBrowserMsw } = await import('./mocks/browser')
        await startBrowserMsw(selectedFeatures, {
          requireServiceWorkerRegistration,
        })
      },
    })
  }

  renderApplication()
}

void bootstrapApplication()

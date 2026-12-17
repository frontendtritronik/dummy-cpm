import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import { QueryClient } from '@tanstack/react-query'
import { Toaster } from 'sonner'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  // This acts as a global/fallback Error Boundary for UI crashes
  errorComponent: ({ error }) => {
    const errMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred.'
    return (
      <div className="p-4 m-4 border-2 border-red-500 rounded bg-red-50 text-red-900">
        <h3 className="font-bold">An unexpected UI error occurred</h3>
        <p className="text-sm mt-2">{errMessage}</p>
      </div>
    )
  },
  component: () => (
    <>
      <Outlet />
      <Toaster richColors position="top-right" />
      {import.meta.env.DEV && (
        <TanStackRouterDevtools position="bottom-right" />
      )}
    </>
  ),
})

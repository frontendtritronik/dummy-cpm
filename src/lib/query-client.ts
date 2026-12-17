import { QueryClient, MutationCache, QueryCache } from '@tanstack/react-query'
import { toast } from 'sonner'
import { nonEmptyString } from './utils'

// Helper to extract a readable error message from Axios errors
const getErrorMessage = (error: unknown) => {
  if (error && typeof error === 'object' && 'response' in error) {
    const err = error as {
      response?: { data?: { message?: string; error?: string } }
    }
    return (
      nonEmptyString(err.response?.data?.message) ??
      nonEmptyString(err.response?.data?.error) ??
      'An unexpected error occurred.'
    )
  }
  return error instanceof Error
    ? error.message
    : 'An unexpected error occurred.'
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
  // Global error handling for Mutations (e.g. POST, PUT, DELETE)
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // If a mutation has a custom onError handler, we can skip the global toast by checking meta
      if (mutation.meta?.suppressErrorToast) return
      toast.error(getErrorMessage(error))
    },
  }),
  // Global error handling for Queries (e.g. GET)
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.suppressErrorToast) return
      toast.error(getErrorMessage(error))
    },
  }),
})

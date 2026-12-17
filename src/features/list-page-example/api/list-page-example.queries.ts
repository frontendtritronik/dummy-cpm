import { keepPreviousData, useQuery } from '@tanstack/react-query'

import type { ExampleListQueryParams } from '../types/domain.type'
import { fetchExampleUsers } from './list-page-example.api'

export const exampleUsersKeys = {
  all: ['list-page-example', 'users'] as const,
  list: (params: ExampleListQueryParams) =>
    [...exampleUsersKeys.all, 'list', params] as const,
}

/**
 * Local-only TanStack Query hook for the development list-page example.
 * Retains previous page data during transitions to demonstrate `isPlaceholderData`.
 */
export function useExampleUsersQuery(
  params: ExampleListQueryParams,
  options?: { delayMs?: number },
) {
  return useQuery({
    queryKey: exampleUsersKeys.list(params),
    queryFn: ({ signal }) =>
      fetchExampleUsers(params, { signal, delayMs: options?.delayMs }),
    placeholderData: keepPreviousData,
    meta: {
      suppressErrorToast: true,
    },
  })
}

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import {
  rolesKeys,
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useGroupedFeaturesQuery,
  useRoleAssignedUsersQuery,
  useRoleDetailQuery,
  useRoleFeaturesQuery,
  useRoleFiltersQuery,
  useRoleLookupQuery,
  useRolesListQuery,
  useUpdateRoleMutation,
} from './roles.queries'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

describe('roles.queries', () => {
  afterEach(() => {
    cleanup()
  })

  it('stores raw DTO in TanStack Query cache and exposes adapted domain models via select', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const listParams = {
      page: 1,
      pageSize: 10,
      q: 'Read-Only Viewer',
      status: 'ACTIVE' as const,
    }
    const { result: listHook } = renderHook(
      () => useRolesListQuery(listParams),
      { wrapper },
    )
    const { result: filtersHook } = renderHook(() => useRoleFiltersQuery(), {
      wrapper,
    })
    const { result: detailHook } = renderHook(
      () => useRoleDetailQuery('1003'),
      {
        wrapper,
      },
    )
    const { result: roleFeaturesHook } = renderHook(
      () => useRoleFeaturesQuery('1003'),
      { wrapper },
    )
    const usersParams = { roleId: '1003', page: 1, pageSize: 10 }
    const { result: usersHook } = renderHook(
      () => useRoleAssignedUsersQuery(usersParams),
      { wrapper },
    )

    await waitFor(() => {
      expect(listHook.current.isSuccess).toBe(true)
      expect(filtersHook.current.isSuccess).toBe(true)
      expect(detailHook.current.isSuccess).toBe(true)
      expect(roleFeaturesHook.current.isSuccess).toBe(true)
      expect(usersHook.current.isSuccess).toBe(true)
    })

    const cachedListDto = queryClient.getQueryData<{
      data: { content: unknown[]; pageMeta: { page: number } }
    }>(rolesKeys.list(listParams))
    expect(cachedListDto?.data).toHaveProperty('content')
    expect(cachedListDto?.data.pageMeta.page).toBe(0)

    expect(listHook.current.data?.items).toHaveLength(1)
    expect(listHook.current.data?.items[0].name).toBe('Read-Only Viewer')
    expect(listHook.current.data?.pageMeta.page).toBe(1)
    expect(filtersHook.current.data?.statuses).toEqual(['ACTIVE', 'INACTIVE'])
    expect(detailHook.current.data?.name).toBe('Read-Only Viewer')
    expect(roleFeaturesHook.current.data?.grantedCount).toBe(2)
    expect(usersHook.current.data?.pageMeta.totalElements).toBe(12)
    expect(usersHook.current.data?.items).toHaveLength(10)
  })

  it('converts UI 1-based page to API 0-based page, omits sorting/search user params, and forwards HTTP errors', async () => {
    let capturedListUrl = ''
    let capturedUsersUrl = ''
    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        capturedListUrl = request.url
        return HttpResponse.json({
          data: {
            content: [],
            pageMeta: { page: 1, size: 25, totalElements: 0, totalPages: 0 },
          },
        })
      }),
      http.get(
        `${apiBase}/v2/user-management/roles/users/1001`,
        ({ request }) => {
          capturedUsersUrl = request.url
          return HttpResponse.json({
            data: {
              content: [],
              pageMeta: { page: 0, size: 10, totalElements: 0, totalPages: 0 },
            },
          })
        },
      ),
      http.get(`${apiBase}/v2/user-management/roles/1001`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result: listHook } = renderHook(
      () =>
        useRolesListQuery({
          page: 2,
          pageSize: 25,
          q: '  Admin  ',
          status: 'ACTIVE',
        }),
      { wrapper },
    )
    const { result: usersHook } = renderHook(
      () =>
        useRoleAssignedUsersQuery({ roleId: '1001', page: 1, pageSize: 10 }),
      { wrapper },
    )
    const { result: detailHook } = renderHook(
      () => useRoleDetailQuery('1001'),
      {
        wrapper,
      },
    )

    await waitFor(() => {
      expect(listHook.current.isSuccess).toBe(true)
      expect(usersHook.current.isSuccess).toBe(true)
      expect(detailHook.current.isError).toBe(true)
    })

    const parsedListUrl = new URL(capturedListUrl)
    expect(parsedListUrl.searchParams.get('page')).toBe('1')
    expect(parsedListUrl.searchParams.get('size')).toBe('25')
    expect(parsedListUrl.searchParams.get('search')).toBe('Admin')
    expect(parsedListUrl.searchParams.get('status')).toBe('ACTIVE')
    expect(parsedListUrl.searchParams.get('sort')).toBeNull()
    expect(parsedListUrl.searchParams.get('sortBy')).toBeNull()

    const parsedUsersUrl = new URL(capturedUsersUrl)
    expect(parsedUsersUrl.searchParams.get('page')).toBe('0')
    expect(parsedUsersUrl.searchParams.get('size')).toBe('10')
    expect(parsedUsersUrl.searchParams.get('search')).toBeNull()
    expect(parsedUsersUrl.searchParams.get('sortBy')).toBeNull()
  })

  it('loads grouped features and executes create, update, and delete mutations with proper cache updates', async () => {
    let capturedCreateBody: unknown = null
    let capturedUpdateBody: unknown = null
    let capturedDeletedId: string | null = null

    server.use(
      http.post(`${apiBase}/v2/user-management/roles`, async ({ request }) => {
        capturedCreateBody = await request.json()
        return HttpResponse.json({
          data: { id: 1099, name: 'QA Reviewer', isActive: true },
          meta: { timestamp: '2026-11-25T00:00:00Z' },
        })
      }),
      http.put(
        `${apiBase}/v2/user-management/roles/1003`,
        async ({ request }) => {
          capturedUpdateBody = await request.json()
          return HttpResponse.json({
            data: { id: 1003, name: 'Updated Viewer', isActive: false },
            meta: { timestamp: '2026-11-25T00:00:00Z' },
          })
        },
      ),
      http.delete(`${apiBase}/v2/user-management/roles/1003`, () => {
        capturedDeletedId = '1003'
        return HttpResponse.json({
          data: 'Updated Viewer',
          meta: { timestamp: '2026-11-25T00:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const removeSpy = vi.spyOn(queryClient, 'removeQueries')
    const wrapper = createWrapper(queryClient)

    queryClient.setQueryData(rolesKeys.detail('1003'), { data: { id: 1003 } })
    queryClient.setQueryData(rolesKeys.roleFeatures('1003'), { data: [] })
    queryClient.setQueryData(
      rolesKeys.assignedUsers({ roleId: '1003', page: 1, pageSize: 10 }),
      { data: { content: [] } },
    )

    const { result: groupedHook } = renderHook(
      () => useGroupedFeaturesQuery(),
      { wrapper },
    )
    const { result: createHook } = renderHook(() => useCreateRoleMutation(), {
      wrapper,
    })
    const { result: updateHook } = renderHook(() => useUpdateRoleMutation(), {
      wrapper,
    })
    const { result: deleteHook } = renderHook(() => useDeleteRoleMutation(), {
      wrapper,
    })

    await waitFor(() => expect(groupedHook.current.isSuccess).toBe(true))
    expect(groupedHook.current.data).toHaveLength(2)

    await act(async () => {
      await createHook.current.mutateAsync({
        name: ' QA Reviewer ',
        description: ' Inspect releases ',
        featuresId: [1001, 2001],
      })
    })
    expect(capturedCreateBody).toEqual({
      name: 'QA Reviewer',
      description: 'Inspect releases',
      featuresId: [1001, 2001],
      isActive: true,
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rolesKeys.lists() })

    await act(async () => {
      await updateHook.current.mutateAsync({
        roleId: '1003',
        name: 'Updated Viewer',
        description: 'Updated description',
        featuresId: [1001],
        isActive: false,
      })
    })
    expect(capturedUpdateBody).toEqual({
      name: 'Updated Viewer',
      description: 'Updated description',
      featuresId: [1001],
      isActive: false,
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1003'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.roleFeatures('1003'),
    })

    await act(async () => {
      await deleteHook.current.mutateAsync('1003')
    })
    expect(capturedDeletedId).toBe('1003')
    expect(removeSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1003'),
    })
    expect(removeSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.roleFeatures('1003'),
    })
    expect(
      queryClient.getQueryData(
        rolesKeys.assignedUsers({ roleId: '1003', page: 1, pageSize: 10 }),
      ),
    ).toBeUndefined()
  })

  it('rejects malformed HTTP 200 mutation responses instead of reporting success', async () => {
    server.use(
      http.post(`${apiBase}/v2/user-management/roles`, () =>
        HttpResponse.json({}),
      ),
      http.put(`${apiBase}/v2/user-management/roles/1003`, () =>
        HttpResponse.json({ data: null }),
      ),
      http.delete(`${apiBase}/v2/user-management/roles/1003`, () =>
        HttpResponse.json({ data: '' }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result: createHook } = renderHook(() => useCreateRoleMutation(), {
      wrapper,
    })
    const { result: updateHook } = renderHook(() => useUpdateRoleMutation(), {
      wrapper,
    })
    const { result: deleteHook } = renderHook(() => useDeleteRoleMutation(), {
      wrapper,
    })

    await expect(
      act(() =>
        createHook.current.mutateAsync({
          name: 'Malformed',
          description: 'Malformed response check',
          featuresId: [1001],
        }),
      ),
    ).rejects.toThrow()

    await expect(
      act(() =>
        updateHook.current.mutateAsync({
          roleId: '1003',
          name: 'Malformed',
          description: 'Malformed response check',
          featuresId: [1001],
          isActive: true,
        }),
      ),
    ).rejects.toThrow()

    await expect(
      act(() => deleteHook.current.mutateAsync('1003')),
    ).rejects.toThrow()
  })

  it('caches raw DTO for role lookup, forwards AbortSignal, and keeps previous data flagged as placeholder during page/search changes', async () => {
    let resolvePageTwo: ((res: Response) => void) | undefined
    const capturedUrls: string[] = []
    let capturedSignal: AbortSignal | undefined

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, ({ request }) => {
        capturedUrls.push(request.url)
        capturedSignal = request.signal
        const searchParams = new URL(request.url).searchParams
        const page = searchParams.get('page')
        const search = searchParams.get('search')

        if (page === '1' && search === 'Operator') {
          return new Promise<Response>((resolve) => {
            resolvePageTwo = resolve
          })
        }
        if (page === '2' && search === 'Operator') {
          return new Promise<Response>(() => {})
        }

        return HttpResponse.json({
          data: {
            content: [{ id: 1001, name: 'System Admin', status: true }],
            pageMeta: { page: 0, size: 10, totalElements: 12, totalPages: 2 },
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result, rerender } = renderHook(
      ({ page, q }: { page: number; q?: string }) =>
        useRoleLookupQuery({ page, pageSize: 10, q }),
      {
        wrapper,
        initialProps: { page: 1, q: undefined as string | undefined },
      },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.items).toEqual([
      { id: '1001', name: 'System Admin', status: 'ACTIVE' },
    ])

    const rawCachedDto = queryClient.getQueryData<{
      data: { content: Array<{ id: unknown }>; pageMeta: { page: number } }
    }>(rolesKeys.lookup({ page: 1, pageSize: 10, q: undefined }))
    expect(rawCachedDto?.data.content[0]?.id).toBe(1001)
    expect(rawCachedDto?.data.pageMeta.page).toBe(0)

    rerender({ page: 2, q: 'Operator' })

    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(true)
      expect(resolvePageTwo).toBeDefined()
    })
    expect(result.current.isFetching).toBe(true)

    resolvePageTwo?.(
      HttpResponse.json({
        data: {
          content: [{ id: 1011, name: 'Pipeline Operator', status: true }],
          pageMeta: { page: 1, size: 10, totalElements: 12, totalPages: 2 },
        },
        meta: { timestamp: '2026-11-26T00:00:00Z' },
      }),
    )

    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false))
    expect(result.current.data?.items).toEqual([
      { id: '1011', name: 'Pipeline Operator', status: 'ACTIVE' },
    ])
    expect(result.current.data?.pageMeta.page).toBe(2)

    rerender({ page: 3, q: 'Operator' })
    await waitFor(() =>
      expect(
        capturedUrls.some(
          (url) => new URL(url).searchParams.get('page') === '2',
        ),
      ).toBe(true),
    )
    await queryClient.cancelQueries({
      queryKey: rolesKeys.lookup({ page: 3, pageSize: 10, q: 'Operator' }),
    })
    expect(capturedSignal?.aborted).toBe(true)
  })

  it('invalidates rolesKeys.lookups() after create, update, and delete mutations even within staleTime', async () => {
    let rolesStore = [
      { id: 1001, name: 'System Admin', status: true },
      { id: 1002, name: 'Regional Manager', status: true },
    ]

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () =>
        HttpResponse.json({
          data: {
            content: rolesStore,
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: rolesStore.length,
              totalPages: 1,
            },
          },
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        }),
      ),
      http.post(`${apiBase}/v2/user-management/roles`, async ({ request }) => {
        const body = (await request.json()) as { name: string }
        const created = { id: 1099, name: body.name, status: true }
        rolesStore = [...rolesStore, created]
        return HttpResponse.json({
          data: { id: 1099, name: body.name, isActive: true },
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
      http.put(
        `${apiBase}/v2/user-management/roles/1002`,
        async ({ request }) => {
          const body = (await request.json()) as { name: string }
          rolesStore = rolesStore.map((item) =>
            item.id === 1002 ? { ...item, name: body.name } : item,
          )
          return HttpResponse.json({
            data: { id: 1002, name: body.name, isActive: true },
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        },
      ),
      http.delete(`${apiBase}/v2/user-management/roles/1001`, () => {
        rolesStore = rolesStore.filter((item) => item.id !== 1001)
        return HttpResponse.json({
          data: 'System Admin',
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 60_000 },
      },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = createWrapper(queryClient)

    // Populate lookup cache within long staleTime and unmount observer
    const initialLookup = renderHook(
      () => useRoleLookupQuery({ page: 1, pageSize: 10 }),
      { wrapper },
    )
    await waitFor(() =>
      expect(initialLookup.result.current.isSuccess).toBe(true),
    )
    expect(initialLookup.result.current.data?.items.map((r) => r.name)).toEqual(
      ['System Admin', 'Regional Manager'],
    )
    initialLookup.unmount()

    const { result: createHook } = renderHook(() => useCreateRoleMutation(), {
      wrapper,
    })
    const { result: updateHook } = renderHook(() => useUpdateRoleMutation(), {
      wrapper,
    })
    const { result: deleteHook } = renderHook(() => useDeleteRoleMutation(), {
      wrapper,
    })

    await act(async () => {
      await createHook.current.mutateAsync({
        name: 'Audit Lead',
        description: 'Audit role',
        featuresId: [1001],
      })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.lookups(),
    })

    await act(async () => {
      await updateHook.current.mutateAsync({
        roleId: '1002',
        name: 'Area Director',
        description: 'Updated role',
        featuresId: [1001],
        isActive: true,
      })
    })

    await act(async () => {
      await deleteHook.current.mutateAsync('1001')
    })

    // Re-open lookup inside staleTime: must fetch fresh data showing created/updated roles and excluding deleted role
    const reopenedLookup = renderHook(
      () => useRoleLookupQuery({ page: 1, pageSize: 10 }),
      { wrapper },
    )
    await waitFor(() =>
      expect(
        reopenedLookup.result.current.data?.items.map((r) => r.name),
      ).toEqual(['Area Director', 'Audit Lead']),
    )
    expect(
      reopenedLookup.result.current.data?.items.some((r) => r.id === '1001'),
    ).toBe(false)
  })
})

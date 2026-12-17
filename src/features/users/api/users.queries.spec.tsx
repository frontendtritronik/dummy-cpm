import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rolesKeys } from '@/features/roles'
import { server } from '@/mocks/server'
import {
  findUserSummaryInListCache,
  useCreateUserMutation,
  useDeleteUserMutation,
  useToggleUserStatusMutation,
  useUpdateUserMutation,
  useUserDetailQuery,
  useUserFiltersQuery,
  useUserRoleAccessQuery,
  useUsersListQuery,
  useUserSummaryLookupQuery,
  usersKeys,
} from './users.queries'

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

describe('users.queries', () => {
  afterEach(() => {
    cleanup()
  })

  it('stores raw DTO in cache, adapts via select, and converts UI page/sort params for API', async () => {
    let capturedListUrl = ''
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, ({ request }) => {
        capturedListUrl = request.url
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 'usr-1',
                fullName: 'Budi Contoh',
                username: 'budi.contoh',
                email: 'budi@example.invalid',
                role: 'Supervisor',
                status: 'ACTIVE',
                loginMethod: 'LDAP',
                enabled: true,
                phone: null,
                lastLoggedIn: null,
                createdBy: 'system',
                createdDate: '2026-11-01T01:00:00Z',
                lastUpdatedBy: 'admin',
                lastUpdatedDate: '2026-11-10T01:00:00Z',
              },
            ],
            pageMeta: { page: 1, size: 25, totalElements: 30, totalPages: 2 },
          },
          meta: { timestamp: '2026-11-24T02:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const listParams = {
      page: 2,
      pageSize: 25,
      q: '  Budi  ',
      role: 'Supervisor',
      status: 'ACTIVE',
      sortField: 'username' as const,
      sortDir: 'desc' as const,
    }

    const { result: listHook } = renderHook(
      () => useUsersListQuery(listParams),
      { wrapper },
    )
    const { result: filtersHook } = renderHook(() => useUserFiltersQuery(), {
      wrapper,
    })
    const { result: detailHook } = renderHook(
      () => useUserDetailQuery('usr-sintetis-01'),
      { wrapper },
    )
    const { result: roleHook } = renderHook(
      () => useUserRoleAccessQuery('usr-sintetis-01'),
      { wrapper },
    )

    await waitFor(() => {
      expect(listHook.current.isSuccess).toBe(true)
      expect(filtersHook.current.isSuccess).toBe(true)
      expect(detailHook.current.isSuccess).toBe(true)
      expect(roleHook.current.isSuccess).toBe(true)
    })

    const searchParams = new URL(capturedListUrl).searchParams
    expect(searchParams.get('page')).toBe('1')
    expect(searchParams.get('size')).toBe('25')
    expect(searchParams.get('search')).toBe('Budi')
    expect(searchParams.get('role')).toBe('Supervisor')
    expect(searchParams.get('status')).toBe('ACTIVE')
    expect(searchParams.get('sortBy')).toBe('user')
    expect(searchParams.get('sortDir')).toBe('DESC')

    const cachedDto = queryClient.getQueryData<{
      data: { pageMeta: { page: number } }
    }>(usersKeys.list(listParams))
    expect(cachedDto?.data.pageMeta.page).toBe(1)
    expect(listHook.current.data?.pageMeta.page).toBe(2)

    expect(filtersHook.current.data?.statuses).toContain('PENDING')
    expect(filtersHook.current.data?.roles).toContain('Supervisor')
    expect(detailHook.current.data?.username).toBe('budi.contoh')
    expect(roleHook.current.data?.categories).toHaveLength(6)
    expect(roleHook.current.data?.grantedCount).toBe(8)
    expect(roleHook.current.data?.totalCount).toBe(15)
  })

  it('forwards AbortSignal when query is cancelled and omits sortBy/sortDir when unsorted', async () => {
    let capturedSignal: AbortSignal | undefined
    let capturedUrl = ''
    server.use(
      http.get(`${apiBase}/v2/user-management/users`, ({ request }) => {
        capturedUrl = request.url
        capturedSignal = request.signal
        return new Promise(() => {})
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)
    const listParams = { page: 1, pageSize: 10 }

    const { unmount } = renderHook(() => useUsersListQuery(listParams), {
      wrapper,
    })

    await waitFor(() => {
      expect(capturedUrl).toContain('/v2/user-management/users')
    })

    const params = new URL(capturedUrl).searchParams
    expect(params.get('sortBy')).toBeNull()
    expect(params.get('sortDir')).toBeNull()
    expect(params.get('search')).toBeNull()

    await queryClient.cancelQueries({ queryKey: usersKeys.list(listParams) })
    expect(capturedSignal?.aborted).toBe(true)
    unmount()
  })

  it('handles non-JSON 401 HTML response safely without throwing JSON parse error', async () => {
    server.use(
      http.get(
        `${apiBase}/v2/user-management/users`,
        () =>
          new HttpResponse('<html><body>401 Unauthorized</body></html>', {
            status: 401,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const wrapper = createWrapper(queryClient)

    const { result } = renderHook(
      () => useUsersListQuery({ page: 1, pageSize: 10 }),
      { wrapper },
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(result.current.error).toBeTruthy()
  })

  it('submits LOCAL/LDAP create user once without retry, suppresses global error toast, and invalidates Users & affected Role caches', async () => {
    let capturedBody: Record<string, unknown> | null = null
    let postCount = 0

    server.use(
      http.post(`${apiBase}/v2/user-management/users`, async ({ request }) => {
        postCount += 1
        capturedBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          data: {
            id: '2001',
            fullName: 'Demo User',
            username: 'demo.local',
            email: 'demo.local@example.invalid',
            phone: '+628123456789',
            status: 'PENDING',
            isEnabled: 'true',
          },
          meta: { timestamp: '2026-11-26T00:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(usersKeys.list({ page: 1, pageSize: 10 }), {
      data: { content: [] },
    })
    queryClient.setQueryData(usersKeys.filters(), {
      data: { status: [], role: [] },
    })
    queryClient.setQueryData(rolesKeys.list({ page: 1, pageSize: 10 }), {
      data: { content: [] },
    })
    queryClient.setQueryData(rolesKeys.detail('1001'), { data: { id: 1001 } })
    queryClient.setQueryData(rolesKeys.detail('1002'), { data: { id: 1002 } })
    queryClient.setQueryData(
      rolesKeys.assignedUsers({ roleId: '1001', page: 1, pageSize: 10 }),
      { data: { content: [] } },
    )
    queryClient.setQueryData(
      rolesKeys.assignedUsers({ roleId: '1002', page: 1, pageSize: 10 }),
      { data: { content: [] } },
    )

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = createWrapper(queryClient)
    const { result } = renderHook(() => useCreateUserMutation(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({
        username: 'demo.local',
        loginMethod: 'LOCAL',
        roleId: '1001',
        fullName: 'Demo User',
        email: 'demo.local@example.invalid',
        phone: '8123456789',
        organization: 'Example Org',
        department: 'Operations',
        position: 'Operator',
      })
    })

    expect(postCount).toBe(1)
    expect(capturedBody).toEqual({
      username: 'demo.local',
      loginMethod: 'LOCAL',
      role: 1001,
      fullName: 'Demo User',
      email: 'demo.local@example.invalid',
      phone: '+628123456789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
      isSendActivationLink: true,
    })
    expect(Object.hasOwn(capturedBody ?? {}, 'password')).toBe(false)

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: usersKeys.lists() })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.filters(),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rolesKeys.lists() })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1001'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.assignedUsersForRole('1001'),
    })
    expect(
      queryClient.getQueryState(
        rolesKeys.assignedUsers({ roleId: '1001', page: 1, pageSize: 10 }),
      )?.isInvalidated,
    ).toBe(true)
    expect(
      queryClient.getQueryState(
        rolesKeys.assignedUsers({ roleId: '1002', page: 1, pageSize: 10 }),
      )?.isInvalidated,
    ).toBe(false)
    expect(
      queryClient.getQueryState(rolesKeys.detail('1002'))?.isInvalidated,
    ).toBe(false)
  })

  it('does not auto-retry failed create POST and rejects HTTP 200 without meta without invalidating caches', async () => {
    let postAttempts = 0
    server.use(
      http.post(`${apiBase}/v2/user-management/users`, () => {
        postAttempts += 1
        if (postAttempts === 1) {
          return HttpResponse.json({ message: 'Server error' }, { status: 500 })
        }
        return HttpResponse.json({ data: { id: '2001' } })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: 2 } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = createWrapper(queryClient)
    const { result } = renderHook(() => useCreateUserMutation(), { wrapper })

    const input = {
      username: 'demo.ldap',
      loginMethod: 'LDAP' as const,
      roleId: '1001',
      fullName: 'LDAP User',
      email: 'demo.ldap@example.invalid',
      phone: '8123456789',
      organization: 'Example Org',
      department: 'Engineering',
      position: 'Engineer',
    }

    await expect(act(() => result.current.mutateAsync(input))).rejects.toThrow()
    expect(postAttempts).toBe(1)

    await expect(act(() => result.current.mutateAsync(input))).rejects.toThrow(
      TypeError,
    )
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it('finds cached row summaries and stores raw DTO when falling back to summary lookup query', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(usersKeys.list({ page: 1, pageSize: 10 }), {
      data: {
        content: [
          {
            id: 'usr-cached',
            username: 'cached.user',
            organization: 'Cached Org',
            department: 'Data',
            position: 'Analyst',
            loginMethod: 'LOCAL',
          },
        ],
      },
    })

    expect(findUserSummaryInListCache(queryClient, 'usr-cached')).toMatchObject(
      {
        id: 'usr-cached',
        organization: 'Cached Org',
        department: 'Data',
        position: 'Analyst',
        loginMethod: 'LOCAL',
      },
    )
    expect(findUserSummaryInListCache(queryClient, 'usr-missing')).toBeNull()

    server.use(
      http.get(`${apiBase}/v2/user-management/users`, ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('search') === 'direct.user') {
          return HttpResponse.json({
            data: {
              content: [
                {
                  id: 'usr-direct',
                  username: 'direct.user',
                  loginMethod: 'LDAP',
                  organization: 'Direct Org',
                  department: 'Platform',
                  position: 'Lead',
                },
              ],
              pageMeta: { page: 0, size: 50, totalElements: 1, totalPages: 1 },
            },
          })
        }
        return HttpResponse.json({
          data: {
            content: [],
            pageMeta: { page: 0, size: 50, totalElements: 0, totalPages: 0 },
          },
        })
      }),
    )

    const wrapper = createWrapper(queryClient)
    const { result } = renderHook(
      () => useUserSummaryLookupQuery('usr-direct', 'direct.user'),
      { wrapper },
    )

    await waitFor(() => {
      expect(result.current.data).toMatchObject({
        id: 'usr-direct',
        loginMethod: 'LDAP',
        organization: 'Direct Org',
        department: 'Platform',
        position: 'Lead',
      })
    })
    expect(
      queryClient.getQueryData(usersKeys.summaryLookup('usr-direct')),
    ).toMatchObject({
      id: 'usr-direct',
      organization: 'Direct Org',
    })
  })

  it('executes single PUT update with 6 editable fields and invalidates Users & both old/new Roles caches', async () => {
    let putBody: Record<string, unknown> | null = null
    let putCount = 0

    server.use(
      http.put(
        `${apiBase}/v2/user-management/users/usr-sintetis-01`,
        async ({ request }) => {
          putCount += 1
          putBody = (await request.json()) as Record<string, unknown>
          return HttpResponse.json({
            data: { id: 'usr-sintetis-01', status: 'ACTIVE' },
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        },
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = createWrapper(queryClient)
    const { result } = renderHook(() => useUpdateUserMutation(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({
        userId: 'usr-sintetis-01',
        roleId: '1002',
        previousRoleId: '1001',
        email: 'updated@example.invalid',
        phone: '8123456789',
        organization: 'Org Baru',
        department: 'Engineering',
        position: 'Staff',
      })
    })

    expect(putCount).toBe(1)
    expect(putBody).toEqual({
      role: 1002,
      email: 'updated@example.invalid',
      phone: '+628123456789',
      organization: 'Org Baru',
      department: 'Engineering',
      position: 'Staff',
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: usersKeys.lists() })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.filters(),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.detail('usr-sintetis-01'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.roleAccess('usr-sintetis-01'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1001'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1002'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.assignedUsersForRole('1001'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.assignedUsersForRole('1002'),
    })
  })

  it('sends status toggle PUT without body and removes user detail/roleAccess queries on DELETE without auto-retry', async () => {
    let statusBodyText = ''
    let deleteCount = 0

    server.use(
      http.put(
        `${apiBase}/v2/user-management/users/status/usr-sintetis-03`,
        async ({ request }) => {
          statusBodyText = await request.text()
          return HttpResponse.json({
            data: 'User Reactivation Email Sent',
            meta: { timestamp: '2026-11-27T00:00:00Z' },
          })
        },
      ),
      http.delete(`${apiBase}/v2/user-management/users/usr-sintetis-03`, () => {
        deleteCount += 1
        return HttpResponse.json({
          data: null,
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(usersKeys.detail('usr-sintetis-03'), {
      data: { id: 'usr-sintetis-03' },
    })
    queryClient.setQueryData(usersKeys.roleAccess('usr-sintetis-03'), {
      data: { roleId: '1003', userRoleAccess: [] },
    })

    const removeSpy = vi.spyOn(queryClient, 'removeQueries')
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const wrapper = createWrapper(queryClient)

    const { result: toggleHook } = renderHook(
      () => useToggleUserStatusMutation(),
      { wrapper },
    )
    const { result: deleteHook } = renderHook(() => useDeleteUserMutation(), {
      wrapper,
    })

    let statusResult: unknown
    await act(async () => {
      statusResult = await toggleHook.current.mutateAsync('usr-sintetis-03')
    })

    expect(statusBodyText).toBe('')
    expect(statusResult).toEqual({
      userId: 'usr-sintetis-03',
      message: 'User Reactivation Email Sent',
      emailSent: true,
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.detail('usr-sintetis-03'),
    })

    await act(async () => {
      await deleteHook.current.mutateAsync({
        userId: 'usr-sintetis-03',
        roleId: '1003',
      })
    })

    expect(deleteCount).toBe(1)
    expect(removeSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.detail('usr-sintetis-03'),
    })
    expect(removeSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.roleAccess('usr-sintetis-03'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: usersKeys.lists(),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rolesKeys.detail('1003'),
    })
  })
})

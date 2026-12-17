import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { server } from '@/mocks/server'
import { RoleDetailDrawer } from './role-detail-drawer'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

function renderDrawer(
  roleId: string | null,
  options?: {
    onOpenChange?: (open: boolean) => void
    onReloadList?: () => void
  },
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <RoleDetailDrawer
          roleId={roleId}
          open={Boolean(roleId)}
          onOpenChange={options?.onOpenChange ?? (() => {})}
          onReloadList={options?.onReloadList}
        />
      </QueryClientProvider>,
    ),
  }
}

describe('RoleDetailDrawer', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders role details, grouped privileges with isGranted flags, client-side search, 0-based paginated users, and no mutation buttons', async () => {
    const user = userEvent.setup({ delay: null })
    let groupedFeaturesCalled = false
    let legacyUsersCalled = false

    server.use(
      http.get(`${apiBase}/v2/user-management/features/grouped`, () => {
        groupedFeaturesCalled = true
        return HttpResponse.json({ data: [] })
      }),
      http.get(`${apiBase}/v2/user-management/users`, () => {
        legacyUsersCalled = true
        return HttpResponse.json({ data: { content: [] } })
      }),
    )

    renderDrawer('1003')

    expect(
      await screen.findByRole('heading', { name: 'Details' }),
    ).toBeInTheDocument()
    const sheetContent = screen.getByTestId('sheet-content')
    expect(sheetContent.className).toContain('sm:max-w-184')
    expect(sheetContent.className).toContain('lg:max-w-3xl')
    expect(sheetContent).toHaveAttribute('data-close-button', 'true')
    const sheetHeader = screen.getByTestId('sheet-header')
    expect(sheetHeader.className).not.toContain('pr-14')
    expect(sheetHeader.className).toContain('in-data-[close-button=true]:pr-10')
    const closeBtn = screen.getByTestId('sheet-close-button')
    expect(closeBtn).toHaveAttribute('aria-label', 'Close')
    expect(closeBtn.className).toContain('text-mid-alt')
    expect(closeBtn.className).toContain('absolute top-4 right-4 z-10')

    expect(
      await screen.findByText('Read-only access scope'),
    ).toBeInTheDocument()
    expect(screen.getByText('12 users')).toBeInTheDocument()
    expect(screen.getAllByText('2 Permissions').length).toBeGreaterThanOrEqual(
      1,
    )
    expect(screen.getByText('Active')).toBeInTheDocument()

    // Ensure mutation footer controls remain absent
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument()

    // Privileges come directly from roles/features/{roleId}, not /features/grouped
    const viewRoleItem = (await screen.findByText('View Role List')).closest(
      'li',
    )
    const createRoleItem = screen.getByText('Create Role').closest('li')
    expect(viewRoleItem).toBeTruthy()
    expect(createRoleItem).toBeTruthy()
    expect(within(viewRoleItem!).getByText('Granted')).toBeInTheDocument()
    expect(within(createRoleItem!).getByText('Not granted')).toBeInTheDocument()

    // Client-side search & keyboard toggling on privilege category accordion
    const privilegeSearch = screen.getByRole('textbox', {
      name: 'Search privileges',
    })
    await user.type(privilegeSearch, 'Delete User')
    expect(screen.getByText('Delete User')).toBeInTheDocument()
    expect(screen.queryByText('View Role List')).not.toBeInTheDocument()

    await user.clear(privilegeSearch)
    expect(screen.getByText('View Role List')).toBeInTheDocument()

    const userGroupTrigger = screen.getByRole('button', {
      name: /User Management/i,
    })
    userGroupTrigger.focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByText('Read User')).not.toBeInTheDocument()
    await user.keyboard(' ')
    expect(screen.getByText('Read User')).toBeInTheDocument()

    // Users list paginated with 10 rows on page 1 -> 2 remaining on page 2
    expect(await screen.findByText('Viewer Contoh 1')).toBeInTheDocument()
    expect(screen.queryByText('Viewer Contoh 11')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Viewer Contoh 11')).toBeInTheDocument()

    expect(groupedFeaturesCalled).toBe(false)
    expect(legacyUsersCalled).toBe(false)
  })

  it('renders nullable metadata cleanly with em-dash and empty users state', async () => {
    renderDrawer('1006')

    expect(await screen.findByText('Support Operator')).toBeInTheDocument()
    expect(await screen.findByText('No users assigned')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)
  })

  it('renders 404 not-found recovery actions (Close & Reload list) cleanly', async () => {
    const user = userEvent.setup({ delay: null })
    const onOpenChange = vi.fn()
    const onReloadList = vi.fn()

    renderDrawer('9999', { onOpenChange, onReloadList })

    expect(await screen.findByText('Role not found')).toBeInTheDocument()
    const alert = screen
      .getByText('Role not found')
      .closest('[role="alert"]') as HTMLElement
    expect(alert).toBeTruthy()
    await user.click(within(alert).getByRole('button', { name: 'Close' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)

    await user.click(within(alert).getByRole('button', { name: 'Reload list' }))
    expect(onReloadList).toHaveBeenCalledTimes(1)
  })

  it('renders 403 forbidden state without faking zero counts or retry', async () => {
    server.use(
      http.get(`${apiBase}/v2/user-management/roles/1003`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
      http.get(`${apiBase}/v2/user-management/roles/features/1003`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
      http.get(`${apiBase}/v2/user-management/roles/users/1003`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    )

    renderDrawer('1003')

    await waitFor(() => {
      expect(screen.getAllByRole('alert')).toHaveLength(3)
      expect(screen.getAllByText('Access denied')).toHaveLength(3)
    })
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument()
  })

  it('isolates section 500 errors, recovers independently on Retry, and resets users page when switching roles', async () => {
    const user = userEvent.setup({ delay: null })
    let failDetail = true
    let failPrivileges = true
    let failUsers = true

    server.use(
      http.get(`${apiBase}/v2/user-management/roles/1003`, () => {
        if (failDetail) {
          failDetail = false
          return HttpResponse.json(
            { message: 'Detail unavailable' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            id: 1003,
            name: 'Read-Only Viewer',
            description: 'Read-only access scope',
            isActive: true,
            userCount: 12,
            featureCount: 2,
          },
        })
      }),
      http.get(`${apiBase}/v2/user-management/roles/features/1003`, () => {
        if (failPrivileges) {
          failPrivileges = false
          return HttpResponse.json(
            { message: 'Privileges unavailable' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: [
            {
              'Role Management': [
                {
                  featureId: '1001',
                  featureName: 'View Role List',
                  isGranted: true,
                },
              ],
            },
          ],
        })
      }),
      http.get(
        `${apiBase}/v2/user-management/roles/users/1003`,
        ({ request }) => {
          if (failUsers) {
            failUsers = false
            return HttpResponse.json(
              { message: 'Users unavailable' },
              { status: 500 },
            )
          }
          const page = Number(
            new URL(request.url).searchParams.get('page') ?? 0,
          )
          return HttpResponse.json({
            data: {
              content: [
                {
                  id: 'user-sintetis-1',
                  fullName: 'Viewer Contoh 1',
                  username: 'viewer.contoh.1',
                  email: 'viewer1@example.invalid',
                  phone: null,
                  status: 'ACTIVE',
                  isEnabled: 'true',
                },
              ],
              pageMeta: { page, size: 10, totalElements: 12, totalPages: 2 },
            },
          })
        },
      ),
    )

    const { rerender, queryClient } = renderDrawer('1003')

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(3)
    })

    await user.click(screen.getAllByRole('button', { name: 'Retry' })[0])
    expect(await screen.findByText('Read-Only Viewer')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Retry' })[0])
    expect(await screen.findByText('View Role List')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Retry' })[0])
    expect(await screen.findByText('Viewer Contoh 1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => {
      expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument()
    })

    // Switching to another role resets assigned users query to page 1 (API page=0)
    rerender(
      <QueryClientProvider client={queryClient}>
        <RoleDetailDrawer roleId="1001" open onOpenChange={() => {}} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('User Contoh Satu')).toBeInTheDocument()
    expect(screen.queryByText('Viewer Contoh 1')).not.toBeInTheDocument()
  })

  it('handles 500, 403, and 404 detail refetch errors even when cached detail is present and retries only detail', async () => {
    const user = userEvent.setup({ delay: null })
    let detailCallCount = 0
    let privilegeCallCount = 0
    let usersCallCount = 0
    let nextDetailStatus: 200 | 500 | 403 | 404 = 200

    server.use(
      http.get(`${apiBase}/v2/user-management/roles/1003`, () => {
        detailCallCount += 1
        if (nextDetailStatus === 500) {
          return HttpResponse.json(
            { message: 'Temporary gateway error' },
            { status: 500 },
          )
        }
        if (nextDetailStatus === 403) {
          return HttpResponse.json({ message: 'Forbidden' }, { status: 403 })
        }
        if (nextDetailStatus === 404) {
          return HttpResponse.json({ message: 'Not found' }, { status: 404 })
        }
        return HttpResponse.json({
          data: {
            id: 1003,
            name: 'Read-Only Viewer',
            description: 'Cached viewer description',
            isActive: true,
            userCount: 12,
            featureCount: 2,
          },
        })
      }),
      http.get(`${apiBase}/v2/user-management/roles/features/1003`, () => {
        privilegeCallCount += 1
        return HttpResponse.json({
          data: [
            {
              'Role Management': [
                {
                  featureId: '1001',
                  featureName: 'View Role List',
                  isGranted: true,
                },
              ],
            },
          ],
        })
      }),
      http.get(`${apiBase}/v2/user-management/roles/users/1003`, () => {
        usersCallCount += 1
        return HttpResponse.json({
          data: {
            content: [
              {
                id: 'user-sintetis-1',
                fullName: 'Viewer Contoh 1',
                username: 'viewer.contoh.1',
                email: 'viewer1@example.invalid',
                phone: null,
                status: 'ACTIVE',
                isEnabled: 'true',
              },
            ],
            pageMeta: { page: 0, size: 10, totalElements: 1, totalPages: 1 },
          },
        })
      }),
    )

    const onOpenChange = vi.fn()
    const onReloadList = vi.fn()
    const { queryClient } = renderDrawer('1003', {
      onOpenChange,
      onReloadList,
    })

    expect(
      await screen.findByText('Cached viewer description'),
    ).toBeInTheDocument()
    expect(await screen.findByText('View Role List')).toBeInTheDocument()
    expect(await screen.findByText('Viewer Contoh 1')).toBeInTheDocument()

    // Refetch fails with 500 -> shows refresh alert with Retry while keeping cached detail & independent sections
    nextDetailStatus = 500
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['roles', 'detail', '1003'],
      })
    })

    const refreshAlert = await screen.findByRole('alert')
    expect(refreshAlert).toHaveTextContent(
      'Failed to refresh role information. Showing last loaded data.',
    )
    expect(screen.getByText('Cached viewer description')).toBeInTheDocument()
    expect(screen.getByText('View Role List')).toBeInTheDocument()
    expect(screen.getByText('Viewer Contoh 1')).toBeInTheDocument()

    const privilegesBeforeRetry = privilegeCallCount
    const usersBeforeRetry = usersCallCount
    nextDetailStatus = 200
    await user.click(
      within(refreshAlert).getByRole('button', { name: 'Retry' }),
    )

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
    expect(detailCallCount).toBe(3)
    expect(privilegeCallCount).toBe(privilegesBeforeRetry)
    expect(usersCallCount).toBe(usersBeforeRetry)

    // Refetch fails with 403 -> shows Access denied even with cached detail; other sections stay intact
    nextDetailStatus = 403
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['roles', 'detail', '1003'],
      })
    })
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
    expect(screen.getByText('View Role List')).toBeInTheDocument()
    expect(screen.getByText('Viewer Contoh 1')).toBeInTheDocument()

    // Refetch fails with 404 -> shows Role not found + Close/Reload list even with cached detail
    nextDetailStatus = 404
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['roles', 'detail', '1003'],
      })
    })
    const notFoundAlert = await screen.findByRole('alert')
    expect(
      within(notFoundAlert).getByText('Role not found'),
    ).toBeInTheDocument()
    await user.click(
      within(notFoundAlert).getByRole('button', { name: 'Close' }),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
    await user.click(
      within(notFoundAlert).getByRole('button', { name: 'Reload list' }),
    )
    expect(onReloadList).toHaveBeenCalledTimes(1)
    expect(screen.getByText('View Role List')).toBeInTheDocument()
    expect(screen.getByText('Viewer Contoh 1')).toBeInTheDocument()
  })

  it('clamps assigned users page back to API page 0 when page 2 shrinks to empty, and renders empty role without loop', async () => {
    const user = userEvent.setup({ delay: null })
    const requestedPages: number[] = []
    let pageZeroCallCount = 0

    server.use(
      http.get(
        `${apiBase}/v2/user-management/roles/users/1003`,
        ({ request }) => {
          const apiPage = Number(
            new URL(request.url).searchParams.get('page') ?? 0,
          )
          requestedPages.push(apiPage)

          if (apiPage === 0) {
            pageZeroCallCount += 1
            const count = pageZeroCallCount === 1 ? 12 : 10
            const totalPages = pageZeroCallCount === 1 ? 2 : 1
            return HttpResponse.json({
              data: {
                content: Array.from({ length: 10 }, (_, idx) => ({
                  id: `u-${idx + 1}`,
                  fullName:
                    pageZeroCallCount === 1
                      ? `Initial User ${idx + 1}`
                      : `Remaining User ${idx + 1}`,
                  username: `user.${idx + 1}`,
                  email: `user${idx + 1}@example.invalid`,
                  phone: null,
                  status: 'ACTIVE',
                  isEnabled: 'true',
                })),
                pageMeta: {
                  page: 0,
                  size: 10,
                  totalElements: count,
                  totalPages,
                },
              },
            })
          }

          // Page 2 (API page=1) shrunk to 10 total users (totalPages=1) -> empty content
          return HttpResponse.json({
            data: {
              content: [],
              pageMeta: {
                page: 1,
                size: 10,
                totalElements: 10,
                totalPages: 1,
              },
            },
          })
        },
      ),
    )

    const { rerender, queryClient } = renderDrawer('1003')

    expect(await screen.findByText('Initial User 1')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2 (12 users)')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Clamps back to API page 0 and displays the remaining users
    expect(await screen.findByText('Remaining User 1')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 1 (10 users)')).toBeInTheDocument()
    expect(requestedPages).toEqual([0, 1, 0])

    // Role with 0 users (totalPages=0) renders empty state cleanly without extra fetches
    let zeroUsersCalls = 0
    server.use(
      http.get(`${apiBase}/v2/user-management/roles/users/1006`, () => {
        zeroUsersCalls += 1
        return HttpResponse.json({
          data: {
            content: [],
            pageMeta: {
              page: 0,
              size: 10,
              totalElements: 0,
              totalPages: 0,
            },
          },
        })
      }),
    )

    rerender(
      <QueryClientProvider client={queryClient}>
        <RoleDetailDrawer roleId="1006" open onOpenChange={() => {}} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('No users assigned')).toBeInTheDocument()
    expect(zeroUsersCalls).toBe(1)
  })

  it('closes drawer via built-in SheetContent close button', async () => {
    const user = userEvent.setup({ delay: null })
    const onOpenChange = vi.fn()

    renderDrawer('1003', { onOpenChange })

    const closeBtn = await screen.findByTestId('sheet-close-button')
    await user.click(closeBtn)

    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })
})

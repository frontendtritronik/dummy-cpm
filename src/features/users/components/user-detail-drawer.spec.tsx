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
import { usersKeys } from '../api/users.queries'
import type { UserSummary } from '../types/domain.type'
import { UserDetailDrawer } from './user-detail-drawer'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

const sampleRowUser: UserSummary = {
  id: 'usr-sintetis-01',
  fullName: 'Budi Row Fallback',
  username: 'budi.contoh',
  email: 'budi.row@example.invalid',
  role: 'Row Fallback Role',
  status: 'PENDING',
  loginMethod: 'LDAP',
  phone: '+628110000000',
  lastLoggedIn: null,
  createdBy: 'system.seed',
  createdAt: '2026-10-31T03:30:50Z',
  updatedBy: 'admin.ops',
  updatedAt: '2026-11-20T04:15:00Z',
}

const secondRowUser: UserSummary = {
  id: 'usr-sintetis-02',
  fullName: 'Siti Kedua',
  username: 'siti.contoh',
  email: 'siti.contoh@example.invalid',
  role: 'Analyst',
  status: 'ACTIVE',
  loginMethod: 'LOCAL',
  phone: null,
  lastLoggedIn: null,
  createdBy: 'admin.ops',
  createdAt: '2026-11-02T05:10:00Z',
  updatedBy: 'admin.ops',
  updatedAt: '2026-11-21T08:00:00Z',
}

function renderDrawer(
  user: UserSummary | null,
  onOpenChange: (open: boolean) => void = () => {},
  extraProps?: Partial<React.ComponentProps<typeof UserDetailDrawer>>,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <UserDetailDrawer
          user={user}
          open={Boolean(user)}
          onOpenChange={onOpenChange}
          {...extraProps}
        />
      </QueryClientProvider>,
    ),
  }
}

describe('UserDetailDrawer', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows immediate row fallback while loading, merges detail & Role Access sources, ignores isEnabled, and keeps footer buttons disabled', async () => {
    const user = userEvent.setup({ delay: null })
    let resolveDetail!: (res: Response) => void
    let resolveRole!: (res: Response) => void

    server.use(
      http.get(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        return new Promise<Response>((resolve) => {
          resolveDetail = resolve
        })
      }),
      http.get(
        `${apiBase}/v2/user-management/users/role/usr-sintetis-01`,
        () => {
          return new Promise<Response>((resolve) => {
            resolveRole = resolve
          })
        },
      ),
    )

    renderDrawer(sampleRowUser)

    expect(
      await screen.findByRole('heading', { name: 'Details' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('View user account details and permission settings'),
    ).toBeInTheDocument()

    // Immediate row fallback + progress indicator + Role Access skeleton
    expect(screen.getByText('Budi Row Fallback')).toBeInTheDocument()
    expect(screen.getByText('Row Fallback Role')).toBeInTheDocument()
    expect(screen.getByText('Refreshing profile...')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="user-role-access-skeleton"]'),
    ).toBeInTheDocument()

    // Footer Delete (outline destructive override) & Edit User are disabled, and footer has no border-t
    const footer = screen.getByTestId('sheet-footer')
    expect(footer.className).not.toContain('border-t')
    expect(footer.className).toContain('flex-col-reverse')
    expect(footer.className).toContain('sm:flex-row')
    expect(footer.className).toContain('[&>button]:w-full')
    expect(screen.getByTestId('sheet-content')).toHaveAttribute(
      'data-close-button',
      'true',
    )
    expect(screen.getByTestId('sheet-header').className).toContain(
      'in-data-[close-button=true]:pr-10',
    )
    const closeBtn = screen.getByTestId('sheet-close-button')
    expect(closeBtn).toHaveAttribute('aria-label', 'Close')
    expect(closeBtn.className).toContain('text-mid-alt')
    expect(closeBtn.className).toContain('hover:text-foreground')
    expect(closeBtn.className).toContain('absolute top-4 right-4 z-10')
    const deleteBtn = screen.getByRole('button', { name: 'Delete' })
    const editBtn = screen.getByRole('button', { name: 'Edit User' })
    expect(deleteBtn).toBeDisabled()
    expect(deleteBtn.className).toContain('border-destructive')
    expect(deleteBtn.className).toContain('text-destructive')
    expect(editBtn).toBeDisabled()

    // Resolve detail with INACTIVE status despite isEnabled: "true"
    resolveDetail(
      HttpResponse.json({
        data: {
          id: 'usr-sintetis-01',
          fullName: 'Budi Detail Updated',
          username: 'budi.contoh',
          email: 'budi.detail@example.invalid',
          phone: '+628999999999',
          status: 'INACTIVE',
          isEnabled: 'true',
        },
      }),
    )

    expect(await screen.findByText('Budi Detail Updated')).toBeInTheDocument()
    expect(screen.getByText('budi.detail@example.invalid')).toBeInTheDocument()
    expect(screen.getByText('+628999999999')).toBeInTheDocument()
    expect(screen.getByText('INACTIVE')).toBeInTheDocument()

    // Resolve Role Access with flat categories
    resolveRole(
      HttpResponse.json({
        data: {
          roleId: 'role-sup',
          roleName: 'Supervisor Live',
          userRoleAccess: [
            {
              'User Management': [
                {
                  featureId: 'f-1',
                  featureName: 'Read User',
                  isGranted: true,
                },
                {
                  featureId: 'f-2',
                  featureName: 'Delete User',
                  isGranted: false,
                },
              ],
            },
            {
              Dashboard: [
                {
                  featureId: 'f-3',
                  featureName: 'Read Dashboard',
                  isGranted: true,
                },
              ],
            },
          ],
        },
      }),
    )

    expect(await screen.findByText('Supervisor Live')).toBeInTheDocument()
    expect(screen.getByText('2 of 3 permissions')).toBeInTheDocument()
    expect(screen.getByText('system.seed')).toBeInTheDocument()
    expect(screen.getByText('admin.ops')).toBeInTheDocument()
    // Password Expired always "—"
    const profileSection = screen.getByLabelText('Profile Info')
    expect(within(profileSection).getByText('Password Expired')).toBeTruthy()
    expect(
      within(profileSection).getAllByText('—').length,
    ).toBeGreaterThanOrEqual(1)

    // Flat top-level category groups & keyboard toggle & muted-foreground chevron
    const userMgmtTrigger = screen.getByRole('button', {
      name: /User Management/i,
    })
    expect(
      within(userMgmtTrigger).getByText('(1 of 2 permissions)'),
    ).toBeInTheDocument()
    expect(userMgmtTrigger.className).toContain(
      '[&>svg:last-child]:text-muted-foreground',
    )
    expect(screen.getByText('Read User')).toBeInTheDocument()
    expect(screen.getByText('Delete User')).toBeInTheDocument()

    userMgmtTrigger.focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByText('Read User')).not.toBeInTheDocument()
    await user.keyboard(' ')
    expect(screen.getByText('Read User')).toBeInTheDocument()
  })

  it('isolates profile and Role Access failures and retries only the failed endpoint without closing drawer', async () => {
    const user = userEvent.setup({ delay: null })
    let detailCalls = 0
    let roleCalls = 0
    let failDetail = true
    let failRole = true

    server.use(
      http.get(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        detailCalls += 1
        if (failDetail) {
          failDetail = false
          return HttpResponse.json(
            { message: 'Detail gateway error' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          data: {
            id: 'usr-sintetis-01',
            fullName: 'Budi Recovered',
            username: 'budi.contoh',
            email: 'budi.recovered@example.invalid',
            phone: null,
            status: 'ACTIVE',
            isEnabled: 'true',
          },
        })
      }),
      http.get(
        `${apiBase}/v2/user-management/users/role/usr-sintetis-01`,
        () => {
          roleCalls += 1
          if (failRole) {
            failRole = false
            return HttpResponse.json(
              { message: 'Role access gateway error' },
              { status: 500 },
            )
          }
          return HttpResponse.json({
            data: {
              roleId: 'role-1',
              roleName: 'Recovered Role',
              userRoleAccess: [
                {
                  Profile: [
                    {
                      featureId: 'f-p1',
                      featureName: 'Read Profile',
                      isGranted: true,
                    },
                  ],
                },
              ],
            },
          })
        },
      ),
    )

    renderDrawer(sampleRowUser)

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(2)
    })
    // Row fallback preserved when detail fails; Role falls back to row.role; Role Access summary is "—"
    expect(screen.getByText('Budi Row Fallback')).toBeInTheDocument()
    expect(screen.getByText('Row Fallback Role')).toBeInTheDocument()
    expect(detailCalls).toBe(1)
    expect(roleCalls).toBe(1)

    // Retry only profile detail
    const profileAlert = document.querySelector(
      '[data-slot="user-profile-error"]',
    ) as HTMLElement
    await user.click(
      within(profileAlert).getByRole('button', { name: 'Retry' }),
    )

    expect(await screen.findByText('Budi Recovered')).toBeInTheDocument()
    expect(detailCalls).toBe(2)
    expect(roleCalls).toBe(1)

    // Retry only Role Access
    const roleAlert = document.querySelector(
      '[data-slot="user-role-access-error"]',
    ) as HTMLElement
    await user.click(within(roleAlert).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Recovered Role')).toBeInTheDocument()
    expect(screen.getByText('1 of 1 permission')).toBeInTheDocument()
    expect(roleCalls).toBe(2)
    expect(detailCalls).toBe(2)
  })

  it('ignores stale responses when switching to another user', async () => {
    let resolveSlowDetail: ((res: Response) => void) | undefined

    server.use(
      http.get(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        return new Promise<Response>((resolve) => {
          resolveSlowDetail = resolve
        })
      }),
    )

    const { rerender, queryClient } = renderDrawer(sampleRowUser)
    expect(await screen.findByText('Budi Row Fallback')).toBeInTheDocument()
    await waitFor(() => {
      expect(resolveSlowDetail).toBeTypeOf('function')
    })

    rerender(
      <QueryClientProvider client={queryClient}>
        <UserDetailDrawer user={secondRowUser} open onOpenChange={() => {}} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Siti Kedua')).toBeInTheDocument()

    // Late arrival from first user must not overwrite second user
    resolveSlowDetail?.(
      HttpResponse.json({
        data: {
          id: 'usr-sintetis-01',
          fullName: 'Stale Budi Name',
          username: 'budi.contoh',
          email: 'stale@example.invalid',
          phone: null,
          status: 'INACTIVE',
          isEnabled: 'false',
        },
      }),
    )

    await waitFor(() => {
      expect(screen.getByText('Siti Kedua')).toBeInTheDocument()
      expect(screen.queryByText('Stale Budi Name')).not.toBeInTheDocument()
    })
  })

  it('falls back to row role and "—" summary when Role Access refetch fails with cached data, preserves profile detail, and recovers on Retry', async () => {
    const user = userEvent.setup({ delay: null })
    let detailCalls = 0
    let roleCalls = 0

    server.use(
      http.get(`${apiBase}/v2/user-management/users/usr-sintetis-01`, () => {
        detailCalls += 1
        return HttpResponse.json({
          data: {
            id: 'usr-sintetis-01',
            fullName: 'Budi Detail Live',
            username: 'budi.contoh',
            email: 'budi.detail@example.invalid',
            phone: '+628999999999',
            status: 'ACTIVE',
            isEnabled: 'true',
          },
        })
      }),
      http.get(
        `${apiBase}/v2/user-management/users/role/usr-sintetis-01`,
        () => {
          roleCalls += 1
          if (roleCalls === 1) {
            return HttpResponse.json({
              data: {
                roleId: 'role-sup',
                roleName: 'Supervisor Live',
                userRoleAccess: [
                  {
                    'User Management': [
                      {
                        featureId: 'f-1',
                        featureName: 'Read User',
                        isGranted: true,
                      },
                      {
                        featureId: 'f-2',
                        featureName: 'Delete User',
                        isGranted: false,
                      },
                    ],
                  },
                  {
                    Dashboard: [
                      {
                        featureId: 'f-3',
                        featureName: 'Read Dashboard',
                        isGranted: true,
                      },
                    ],
                  },
                ],
              },
            })
          }
          if (roleCalls === 2) {
            return HttpResponse.json(
              { message: 'Role access refetch failed' },
              { status: 500 },
            )
          }
          return HttpResponse.json({
            data: {
              roleId: 'role-retried',
              roleName: 'Supervisor Retried',
              userRoleAccess: [
                {
                  Profile: [
                    {
                      featureId: 'f-p1',
                      featureName: 'Read Profile',
                      isGranted: true,
                    },
                  ],
                },
              ],
            },
          })
        },
      ),
    )

    const { queryClient } = renderDrawer(sampleRowUser)

    // 1. Initial success
    expect(await screen.findByText('Budi Detail Live')).toBeInTheDocument()
    expect(await screen.findByText('Supervisor Live')).toBeInTheDocument()
    expect(screen.getByText('2 of 3 permissions')).toBeInTheDocument()
    expect(screen.getByText('Read User')).toBeInTheDocument()
    expect(detailCalls).toBe(1)
    expect(roleCalls).toBe(1)
    expect(
      queryClient.getQueryData(usersKeys.roleAccess(sampleRowUser.id)),
    ).toBeDefined()

    // 2. Refetch fails while previous Role Access cache is still populated
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: usersKeys.roleAccess(sampleRowUser.id),
      })
    })

    const roleAlert = await waitFor(() => {
      const el = document.querySelector(
        '[data-slot="user-role-access-error"]',
      ) as HTMLElement | null
      expect(el).toBeTruthy()
      return el!
    })

    const profileSection = screen.getByLabelText('Profile Info')
    expect(
      within(profileSection).getByText('Budi Detail Live'),
    ).toBeInTheDocument()
    expect(
      within(profileSection).getByText('budi.detail@example.invalid'),
    ).toBeInTheDocument()
    expect(
      within(profileSection).getByText('Row Fallback Role'),
    ).toBeInTheDocument()
    expect(
      within(profileSection).queryByText('Supervisor Live'),
    ).not.toBeInTheDocument()
    expect(
      within(profileSection).queryByText('2 of 3 permissions'),
    ).not.toBeInTheDocument()

    const roleAccessTerm = within(profileSection).getByText('Role Access')
    expect(roleAccessTerm.parentElement).toHaveTextContent('—')
    expect(
      document.querySelector('[data-slot="user-profile-error"]'),
    ).not.toBeInTheDocument()
    expect(detailCalls).toBe(1)
    expect(roleCalls).toBe(2)

    // 3. Retry only Role Access succeeds
    await user.click(within(roleAlert).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Supervisor Retried')).toBeInTheDocument()
    expect(screen.getByText('1 of 1 permission')).toBeInTheDocument()
    expect(screen.getByText('Read Profile')).toBeInTheDocument()
    expect(
      within(profileSection).getByText('Budi Detail Live'),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="user-role-access-error"]'),
    ).not.toBeInTheDocument()
    expect(detailCalls).toBe(1)
    expect(roleCalls).toBe(3)
  })

  it('enables Edit User and Delete footer buttons by permission and passes target user + loaded roleId', async () => {
    const user = userEvent.setup({ delay: null })
    const onEdit = vi.fn()
    const onDelete = vi.fn()

    renderDrawer(sampleRowUser, () => {}, {
      canEdit: true,
      canDelete: true,
      onEdit,
      onDelete,
    })

    const editBtn = await screen.findByRole('button', { name: 'Edit User' })
    const deleteBtn = screen.getByRole('button', { name: 'Delete' })
    expect(editBtn).toBeEnabled()
    expect(deleteBtn).toBeEnabled()

    // Wait for Role Access load so roleId is populated on Delete callback
    expect(await screen.findByText('Supervisor')).toBeInTheDocument()

    await user.click(editBtn)
    expect(onEdit).toHaveBeenCalledWith(sampleRowUser)

    await user.click(deleteBtn)
    expect(onDelete).toHaveBeenCalledWith(sampleRowUser, '1001')

    cleanup()
    renderDrawer(sampleRowUser, () => {}, {
      canEdit: true,
      canDelete: false,
      onEdit,
      onDelete,
    })
    expect(screen.getByRole('button', { name: 'Edit User' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })

  it('closes drawer via built-in SheetContent close button', async () => {
    const user = userEvent.setup({ delay: null })
    const onOpenChange = vi.fn()

    renderDrawer(sampleRowUser, onOpenChange)

    const closeBtn = await screen.findByTestId('sheet-close-button')
    await user.click(closeBtn)

    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })
})

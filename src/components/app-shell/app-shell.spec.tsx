import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import i18n from 'i18next'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { authSession, authSessionStore } from '@/features/auth'
import { configureApiAuthAccess } from '@/lib/axios'
import { authFixtures } from '@/features/auth/mocks/auth.fixtures'
import { server } from '@/mocks/server'
import {
  AppShell,
  SessionValidationState,
  ThemeProvider,
  getUserInitials,
} from './index'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

function mockViewport(isMobile: boolean) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: isMobile ? 375 : 1280,
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: isMobile && query.includes('767px'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function createTestRouter(initialEntry = '/users') {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  })

  const protectedRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: 'protected',
    component: () => (
      <ThemeProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </ThemeProvider>
    ),
  })

  const homeRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/',
    component: () => <div>Home Content</div>,
  })

  const usersRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/users',
    component: () => <div>Users Content</div>,
  })

  const usersProfileRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/users/profile',
    component: () => <div>Profile Content</div>,
  })

  const rolesRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/roles',
    component: () => <div>Roles Content</div>,
  })

  const monitoringJobsRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/monitoring/jobs',
    component: () => <div>Job List Content</div>,
  })

  const monitoringJobDetailRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/monitoring/jobs/$jobId',
    component: () => <div>Job Detail Content</div>,
  })

  const monitoringInstancesRoute = createRoute({
    getParentRoute: () => protectedRoute,
    path: '/monitoring/instances',
    component: () => <div>Instance List Content</div>,
  })

  const loginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/login',
    component: () => <div>Login Page</div>,
  })

  const routeTree = rootRoute.addChildren([
    loginRoute,
    protectedRoute.addChildren([
      homeRoute,
      usersRoute,
      usersProfileRoute,
      rolesRoute,
      monitoringJobsRoute,
      monitoringJobDetailRoute,
      monitoringInstancesRoute,
    ]),
  ])

  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })
}

function renderShell(initialEntry = '/users') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createTestRouter(initialEntry)
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { queryClient, router }
}

describe('getUserInitials', () => {
  it('derives initials from first and last name, single word, username, or fallback U', () => {
    expect(getUserInitials({ name: 'Nadia Utami' })).toBe('NU')
    expect(getUserInitials({ name: 'Aulia Dewi Rahman' })).toBe('AR')
    expect(getUserInitials({ name: 'Raka' })).toBe('R')
    expect(getUserInitials({ name: '   ', username: 'operator.1' })).toBe('O')
    expect(getUserInitials({ name: '', username: '' })).toBe('U')
  })
})

describe('AppShell, AppSidebar, AppHeader, and UserMenu', () => {
  beforeEach(async () => {
    mockViewport(false)
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    await i18n.changeLanguage('en')
    authSession.logout()
    configureApiAuthAccess({
      getToken: () => authSession.getToken(),
      refreshSession: () => authSession.refreshActiveSession(),
      expire: () => authSession.expire(),
    })
  })

  afterEach(async () => {
    cleanup()
    vi.restoreAllMocks()
    authSession.logout()
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    await i18n.changeLanguage('en')
  })

  it('navigates between permitted routes, keeps chevron separate, and supports collapsed rail flyout', async () => {
    authSession.login({
      token: 'jwt-valid',
      refreshToken: 'refresh-valid',
      featureGrants: ['READ_USER', 'READ_ROLE', 'READ_PROFILE'],
      user: { name: 'Aulia Rahman' },
    })

    const user = userEvent.setup({ delay: null })
    const { router } = renderShell('/users')

    expect(await screen.findByText('Users Content')).toBeInTheDocument()
    const mainRegion = screen.getByRole('main')
    expect(mainRegion.className).toContain('relative')
    expect(mainRegion.className).toContain('overflow-y-auto')
    const wrapper = mainRegion.closest('[data-slot="sidebar-wrapper"]')
    expect(wrapper?.className).toContain('relative')
    expect(wrapper?.className).toContain('overflow-hidden')
    const usersLink = screen.getByRole('link', { name: 'Users' })
    expect(usersLink).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Roles' })).not.toHaveAttribute(
      'aria-current',
    )

    // Clicking group chevron toggles expand/collapse without changing URL.
    const groupButton = screen.getByRole('button', {
      name: 'Identity & Access',
    })
    expect(groupButton).toHaveAttribute('aria-expanded', 'true')
    await user.click(groupButton)
    expect(groupButton).toHaveAttribute('aria-expanded', 'false')
    expect(router.state.location.pathname).toBe('/users')

    // Direct navigation to sibling /roles re-opens the collapsed parent group.
    await act(async () => {
      await router.navigate({ to: '/roles' })
    })
    expect(await screen.findByText('Roles Content')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Identity & Access' }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    // Clicking Roles link after collapsing/re-opening keeps navigation synced.
    await user.click(screen.getByRole('link', { name: 'Users' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/users'))
    await user.click(screen.getByRole('link', { name: 'Roles' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/roles'))

    // Collapse desktop sidebar to icon rail and open flyout menu via group icon.
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(router.state.location.pathname).toBe('/roles')

    const railGroupTrigger = screen.getByRole('button', {
      name: 'Identity & Access',
    })
    await user.click(railGroupTrigger)
    const flyoutUsers = await screen.findByRole('menuitem', { name: 'Users' })
    await user.click(flyoutUsers)
    await waitFor(() => expect(router.state.location.pathname).toBe('/users'))
  })

  it('toggles theme light/dark, renders active user initials, switches language, and performs single logout', async () => {
    authSession.login({
      token: 'jwt-valid',
      refreshToken: 'refresh-valid',
      featureGrants: ['READ_USER', 'READ_PROFILE'],
      user: { name: 'Initial Name' },
    })

    let logoutCount = 0
    server.use(
      http.post(apiBase + '/v2/user-management/public/logout', () => {
        logoutCount += 1
        return HttpResponse.json(authFixtures.logoutSuccess)
      }),
    )

    const user = userEvent.setup({ delay: null })
    const { router } = renderShell('/users')
    expect(await screen.findByText('Users Content')).toBeInTheDocument()

    // Profile query loads "Aulia Rahman" -> "AR"
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Open user menu' }),
      ).toHaveTextContent('AR'),
    )

    // Theme toggle
    const themeBtn = screen.getByRole('button', { name: 'Switch to dark mode' })
    await user.click(themeBtn)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(
      screen.getByRole('button', { name: 'Switch to light mode' }),
    ).toBeInTheDocument()

    // Open user menu -> switch language -> verify i18n change without logout
    await user.click(screen.getByRole('button', { name: 'Open user menu' }))
    expect(
      await screen.findByRole('menuitem', { name: 'Profile' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: 'Select language' }))
    await user.click(
      await screen.findByRole('option', { name: 'Indonesian (ID)' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
    )
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Pengguna' }),
      ).toBeInTheDocument(),
    )
    expect(authSession.getState().isAuthenticated).toBe(true)

    // Logout -> icon follows DropdownMenuItem destructive text color on hover/focus, 1x revocation, local clear, redirect to /login
    const logoutItem = await screen.findByRole('menuitem', { name: 'Keluar' })
    expect(logoutItem).toHaveClass(
      'text-destructive',
      'hover:text-destructive-foreground',
      'hover:**:text-destructive-foreground',
      'data-hover:text-destructive-foreground',
      'data-hover:**:text-destructive-foreground',
    )
    expect(logoutItem).not.toHaveClass('*:[svg]:text-destructive')
    await user.click(logoutItem)
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(logoutCount).toBe(1)
    expect(authSession.getToken()).toBeNull()
  })

  it('shows skeleton on loading validation, Retry on error delegating to AuthSession, and empty state without losing UserMenu', async () => {
    authSession.login({
      token: 'jwt-valid',
      refreshToken: 'refresh-valid',
      featureGrants: [],
      user: { name: 'Empty Grants' },
    })

    const user = userEvent.setup({ delay: null })
    renderShell('/')

    // Empty navigation state with UserMenu still reachable
    expect(await screen.findByText('No menu available')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Open user menu' }),
    ).toHaveTextContent('EG')

    // Loading state hides restricted menus
    act(() => {
      authSessionStore.setState({ sessionValidationStatus: 'loading' })
    })
    expect(
      screen.getByRole('status', { name: 'Loading navigation permissions' }),
    ).toBeInTheDocument()

    // Error state offers Retry calling revalidateSession() on AuthSession
    const checkSpy = vi.fn().mockResolvedValue({
      data: { refreshToken: null, features: ['READ_USER'] },
    })
    server.use(
      http.get(apiBase + '/v2/user-management/public/check-session', () =>
        HttpResponse.json({
          data: { refreshToken: null, features: ['READ_USER'] },
        }),
      ),
    )
    const revalidateSpy = vi.spyOn(
      authSessionStore.getState(),
      'revalidateSession',
    )
    act(() => {
      authSessionStore.setState({ sessionValidationStatus: 'error' })
    })

    const retryBtn = screen.getByRole('button', { name: 'Retry' })
    await user.click(retryBtn)
    expect(revalidateSpy).toHaveBeenCalledTimes(1)
    const recoveredGroup = await screen.findByRole('button', {
      name: 'Identity & Access',
    })
    await user.click(recoveredGroup)
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument()
    revalidateSpy.mockRestore()
    expect(checkSpy).not.toHaveBeenCalled()
  })

  it('opens mobile drawer below 768px and closes cleanly on navigation or Escape', async () => {
    mockViewport(true)
    authSession.login({
      token: 'jwt-valid',
      refreshToken: 'refresh-valid',
      featureGrants: ['READ_USER', 'READ_ROLE'],
      user: { name: 'Mobile User' },
    })

    const user = userEvent.setup({ delay: null })
    const { router } = renderShell('/users')
    expect(await screen.findByText('Users Content')).toBeInTheDocument()

    const openBtn = screen.getByRole('button', {
      name: 'Open navigation menu',
    })
    await user.click(openBtn)
    const drawer = await screen.findByRole('dialog')
    expect(drawer).toHaveStyle({ '--sidebar-width': '15rem' })
    const mobileSheetHeader = drawer.querySelector('[data-slot="sheet-header"]')
    expect(mobileSheetHeader?.className).toContain('sr-only')
    expect(mobileSheetHeader?.className).toContain('absolute')
    expect(mobileSheetHeader?.className).toContain('p-0')
    expect(mobileSheetHeader?.className).not.toContain('relative')
    expect(mobileSheetHeader?.className).not.toContain('p-4')
    const rolesLink = await screen.findByRole('link', { name: 'Roles' })
    await user.click(rolesLink)
    await waitFor(() => expect(router.state.location.pathname).toBe('/roles'))

    await user.click(openBtn)
    expect(await screen.findByRole('link', { name: 'Users' })).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Users' }),
      ).not.toBeInTheDocument(),
    )
    expect(openBtn).toHaveFocus()
  })

  it('shows logoutNoTokenNotice and avoids revocation request when refreshToken is missing', async () => {
    authSession.login({
      token: 'jwt-no-refresh',
      refreshToken: null,
      featureGrants: ['READ_USER'],
      user: { name: 'No Refresh User' },
    })

    let logoutCalls = 0
    server.use(
      http.post(apiBase + '/v2/user-management/public/logout', () => {
        logoutCalls += 1
        return HttpResponse.json(authFixtures.logoutSuccess)
      }),
    )

    const toastInfoSpy = vi.spyOn(toast, 'info')
    const user = userEvent.setup({ delay: null })
    const { router } = renderShell('/users')
    expect(await screen.findByText('Users Content')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open user menu' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Logout' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(logoutCalls).toBe(0)
    expect(authSession.getToken()).toBeNull()
    expect(toastInfoSpy).toHaveBeenCalledWith(
      'Signed out locally because no revocation token was available.',
    )
  })
})

describe('SessionValidationState', () => {
  afterEach(() => {
    cleanup()
  })

  it('uses safe container width max-w-[28rem] instead of max-w-md for loading and error states', async () => {
    const user = userEvent.setup({ delay: null })
    const onRetry = vi.fn()

    const { rerender } = render(
      <SessionValidationState status="loading" onRetry={onRetry} />,
    )
    const loadingStatus = screen.getByRole('status', {
      name: 'Validating session permissions',
    })
    expect(loadingStatus.className).toContain('max-w-[28rem]')
    expect(loadingStatus.className).not.toContain('max-w-md')

    rerender(<SessionValidationState status="error" onRetry={onRetry} />)
    const errorAlert = screen.getByRole('alert')
    expect(errorAlert.className).toContain('max-w-[28rem]')
    expect(errorAlert.className).not.toContain('max-w-md')

    await user.click(
      screen.getByRole('button', { name: 'Retry session validation' }),
    )
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe('AppShell Governance navigation', () => {
  afterEach(() => {
    cleanup()
    authSession.logout()
  })

  it('shows Governance sidebar items and breadcrumb when READ_MONITORING is granted', async () => {
    mockViewport(false)
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Monitoring Operator' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createTestRouter('/monitoring/jobs')

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Job List Content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Governance' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('link', { name: 'Job List' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('link', { name: 'Instance List' }),
    ).toBeInTheDocument()
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb).toHaveTextContent('Cakra Data')
    expect(breadcrumb).toHaveTextContent('Governance')
    expect(breadcrumb).toHaveTextContent('Job List')
  })

  it('keeps Job List active and preserves Job List search params on Governance and Job List breadcrumbs on detail route', async () => {
    mockViewport(false)
    authSession.login({
      token: 'jwt-token',
      featureGrants: ['READ_MONITORING'],
      user: { name: 'Monitoring Operator' },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createTestRouter(
      '/monitoring/jobs/69f0b789-470a-417a-beef-27bf2e93df01?q=daily&page=2&pageSize=25',
    )

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Job Detail Content')).toBeInTheDocument()
    const sidebarLink = document.querySelector(
      '[data-slot="sidebar-menu-sub-button"][href="/monitoring/jobs"]',
    )
    expect(sidebarLink).toHaveAttribute('aria-current', 'page')

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(breadcrumb).toHaveTextContent('Job Details')
    expect(breadcrumb).not.toHaveTextContent('69f0b789')

    const links = Array.from(breadcrumb.querySelectorAll('a'))
    const govAnchor = links.find((el) => el.textContent === 'Governance')
    const jobListAnchor = links.find((el) => el.textContent === 'Job List')
    expect(govAnchor?.getAttribute('href')).toContain('/monitoring/jobs?')
    expect(govAnchor?.getAttribute('href')).toContain('q=daily')
    expect(govAnchor?.getAttribute('href')).toContain('page=2')
    expect(jobListAnchor?.getAttribute('href')).toContain('/monitoring/jobs?')
    expect(jobListAnchor?.getAttribute('href')).toContain('pageSize=25')
  })
})

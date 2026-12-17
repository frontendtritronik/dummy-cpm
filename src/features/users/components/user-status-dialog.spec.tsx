import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { apiClient } from '@/lib/axios'
import { server } from '@/mocks/server'
import {
  UserStatusDialog,
  type UserStatusDialogTarget,
} from './user-status-dialog'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const apiBase = 'http://localhost:3000/api'

function renderStatusDialog(
  user: UserStatusDialogTarget,
  overrides?: Partial<React.ComponentProps<typeof UserStatusDialog>>,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onOpenChange = overrides?.onOpenChange ?? vi.fn()
  const onReloadStatus =
    overrides?.onReloadStatus ?? vi.fn().mockResolvedValue(undefined)
  const onSuccess = overrides?.onSuccess ?? vi.fn()

  const view = render(
    <QueryClientProvider client={queryClient}>
      <UserStatusDialog
        open={true}
        user={user}
        onOpenChange={onOpenChange}
        onReloadStatus={onReloadStatus}
        onSuccess={onSuccess}
        {...overrides}
      />
    </QueryClientProvider>,
  )

  return { ...view, queryClient, onOpenChange, onReloadStatus, onSuccess }
}

describe('UserStatusDialog', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('renders Primary button for Activate/Reactivate and Destructive for Deactivate with target user info, and closes cleanly on Cancel', async () => {
    const user = userEvent.setup({ delay: null })
    let requestCount = 0
    server.use(
      http.put(`${apiBase}/v2/user-management/users/status/*`, () => {
        requestCount += 1
        return HttpResponse.json({
          data: 'User Account Activated',
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
    )

    const onOpenChange = vi.fn()
    const { rerender, queryClient } = renderStatusDialog(
      {
        id: 'usr-2',
        username: 'siti.contoh',
        fullName: 'Siti Contoh',
        status: 'PENDING',
      },
      { onOpenChange },
    )

    expect(screen.getByText('Activate User')).toBeInTheDocument()
    expect(screen.getByText('Siti Contoh (@siti.contoh)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activate' })).toHaveClass(
      'bg-primary',
    )

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(requestCount).toBe(0)

    rerender(
      <QueryClientProvider client={queryClient}>
        <UserStatusDialog
          open={true}
          user={{
            id: 'usr-3',
            username: 'agus.contoh',
            fullName: 'Agus Contoh',
            status: 'INACTIVE',
          }}
          onOpenChange={onOpenChange}
        />
      </QueryClientProvider>,
    )
    expect(screen.getByRole('button', { name: 'Reactivate' })).toHaveClass(
      'bg-primary',
    )

    rerender(
      <QueryClientProvider client={queryClient}>
        <UserStatusDialog
          open={true}
          user={{
            id: 'usr-1',
            username: 'budi.contoh',
            fullName: 'Budi Contoh',
            status: 'ACTIVE',
          }}
          onOpenChange={onOpenChange}
        />
      </QueryClientProvider>,
    )
    expect(screen.getByRole('button', { name: 'Deactivate' })).toHaveClass(
      'bg-destructive',
    )
  })

  it('prevents double submit while pending and displays email notice when server confirms email delivery', async () => {
    const user = userEvent.setup({ delay: null })
    let resolveToggle!: (res: Response) => void
    let toggleCalls = 0
    let bodyText = ''

    server.use(
      http.put(
        `${apiBase}/v2/user-management/users/status/usr-3`,
        async ({ request }) => {
          toggleCalls += 1
          bodyText = await request.text()
          return new Promise<Response>((resolve) => {
            resolveToggle = resolve
          })
        },
      ),
    )

    const onOpenChange = vi.fn()
    const onSuccess = vi.fn()
    renderStatusDialog(
      {
        id: 'usr-3',
        username: 'agus.contoh',
        fullName: 'Agus Contoh',
        status: 'INACTIVE',
      },
      { onOpenChange, onSuccess },
    )

    const confirmBtn = screen.getByRole('button', { name: 'Reactivate' })
    await user.click(confirmBtn)
    await user.click(confirmBtn)

    expect(toggleCalls).toBe(1)
    expect(bodyText).toBe('')
    expect(confirmBtn).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()

    resolveToggle(
      HttpResponse.json({
        data: 'User Reactivation Email Sent',
        meta: { timestamp: '2026-11-27T00:00:00Z' },
      }),
    )

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'User Reactivation Email Sent',
      ),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSuccess).toHaveBeenCalledWith({
      userId: 'usr-3',
      message: 'User Reactivation Email Sent',
      emailSent: true,
    })
  })

  it('prompts for re-confirmation if status changed before submit, and reloads status on timeout before retry', async () => {
    const user = userEvent.setup({ delay: null })
    let callCount = 0
    const headers = new AxiosHeaders()

    const putSpy = vi.spyOn(apiClient, 'put').mockImplementation(async () => {
      callCount += 1
      if (callCount === 1) {
        throw new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED', {
          headers,
        })
      }
      return {
        data: 'User Account Activated',
        meta: { timestamp: '2026-11-27T00:00:00Z' },
      }
    })

    const onReloadStatus = vi
      .fn()
      .mockResolvedValueOnce('INACTIVE')
      .mockResolvedValueOnce('PENDING')
      .mockResolvedValueOnce('PENDING')
    const onOpenChange = vi.fn()
    const { rerender, queryClient } = renderStatusDialog(
      {
        id: 'usr-1',
        username: 'budi.contoh',
        fullName: 'Budi Contoh',
        status: 'ACTIVE',
      },
      { onOpenChange, onReloadStatus },
    )

    // Live status changes before submit -> prompts re-confirm for latest status without sending PUT
    rerender(
      <QueryClientProvider client={queryClient}>
        <UserStatusDialog
          open={true}
          user={{
            id: 'usr-1',
            username: 'budi.contoh',
            fullName: 'Budi Contoh',
            status: 'INACTIVE',
          }}
          onOpenChange={onOpenChange}
          onReloadStatus={onReloadStatus}
        />
      </QueryClientProvider>,
    )

    expect(putSpy).not.toHaveBeenCalled()
    expect(
      screen.getByText(/User status changed to INACTIVE/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reactivate' }),
    ).toBeInTheDocument()

    // Confirm triggers timeout -> reloads status to PENDING and asks user to confirm Activate
    await user.click(screen.getByRole('button', { name: 'Reactivate' }))
    await waitFor(() => expect(onReloadStatus).toHaveBeenCalledWith('usr-1'))
    expect(
      await screen.findByText(/User status changed to PENDING/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Activate' }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('User activated.'),
    )
    expect(putSpy).toHaveBeenCalledTimes(2)
  })

  it('provides Retry and withholds PUT when pre-confirm status verification fails, then updates dialog if Retry returns different status', async () => {
    const user = userEvent.setup({ delay: null })
    let putCount = 0
    server.use(
      http.put(`${apiBase}/v2/user-management/users/status/usr-1`, () => {
        putCount += 1
        return HttpResponse.json({
          data: 'User Account Reactivated',
          meta: { timestamp: '2026-11-27T00:00:00Z' },
        })
      }),
    )

    const onReloadStatus = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce('INACTIVE')
      .mockResolvedValueOnce('INACTIVE')

    renderStatusDialog(
      {
        id: 'usr-1',
        username: 'budi.contoh',
        fullName: 'Budi Contoh',
        status: 'ACTIVE',
      },
      { onReloadStatus },
    )

    await user.click(screen.getByRole('button', { name: 'Deactivate' }))

    expect(
      await screen.findByText(
        'Failed to verify current user status. Retry before confirming.',
      ),
    ).toBeInTheDocument()
    expect(putCount).toBe(0)
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByText(/User status changed to INACTIVE/i),
    ).toBeInTheDocument()
    expect(putCount).toBe(0)

    await user.click(screen.getByRole('button', { name: 'Reactivate' }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('User reactivated.'),
    )
    expect(putCount).toBe(1)
  })
})

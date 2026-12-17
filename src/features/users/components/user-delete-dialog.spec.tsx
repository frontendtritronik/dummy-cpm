import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { server } from '@/mocks/server'
import { UserDeleteDialog } from './user-delete-dialog'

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

function renderDeleteDialog(onOpenChange = vi.fn(), onDeleted = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <UserDeleteDialog
        open={true}
        user={{
          id: 'usr-sintetis-03',
          username: 'agus.contoh',
          fullName: 'Agus Contoh',
          roleId: '1003',
        }}
        onOpenChange={onOpenChange}
        onDeleted={onDeleted}
      />
    </QueryClientProvider>,
  )
}

describe('UserDeleteDialog', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('displays target user and closes cleanly on Cancel without sending DELETE', async () => {
    const user = userEvent.setup({ delay: null })
    let deleteCount = 0
    server.use(
      http.delete(`${apiBase}/v2/user-management/users/usr-sintetis-03`, () => {
        deleteCount += 1
        return HttpResponse.json({ data: null, meta: {} })
      }),
    )

    const onOpenChange = vi.fn()
    renderDeleteDialog(onOpenChange)

    expect(screen.getByText('Delete User')).toBeInTheDocument()
    expect(screen.getByText('Agus Contoh (@agus.contoh)')).toBeInTheDocument()
    expect(
      screen.getByText('Are you sure want to delete this user?'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(deleteCount).toBe(0)
  })

  it('prevents double-submit while pending, keeps context on error, and closes cleanly on success', async () => {
    const user = userEvent.setup({ delay: null })
    let callCount = 0
    let resolveDelete!: (res: Response) => void

    server.use(
      http.delete(
        `${apiBase}/v2/user-management/users/usr-sintetis-03`,
        () => {
          callCount += 1
          return HttpResponse.json(
            { detail: 'Cannot delete user' },
            { status: 403 },
          )
        },
        { once: true },
      ),
      http.delete(`${apiBase}/v2/user-management/users/usr-sintetis-03`, () => {
        callCount += 1
        return new Promise<Response>((resolve) => {
          resolveDelete = resolve
        })
      }),
    )

    const onOpenChange = vi.fn()
    const onDeleted = vi.fn()
    renderDeleteDialog(onOpenChange, onDeleted)

    const deleteButton = screen.getByRole('button', { name: 'Delete' })
    await user.click(deleteButton)

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Cannot delete user'),
    )
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(toast.success).not.toHaveBeenCalled()

    await user.click(deleteButton)
    await user.click(deleteButton)
    expect(callCount).toBe(2)
    expect(deleteButton).toBeDisabled()

    resolveDelete(HttpResponse.json({ data: null, meta: {} }))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('User deleted.'),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onDeleted).toHaveBeenCalledWith('usr-sintetis-03')
  })
})

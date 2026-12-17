import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { server } from '@/mocks/server'
import { DeleteRoleDialog } from './delete-role-dialog'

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

function renderDialog(onOpenChange = vi.fn(), onDeleted = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <DeleteRoleDialog
        open={true}
        role={{ id: '1003', name: 'Read-Only Viewer' }}
        onOpenChange={onOpenChange}
        onDeleted={onDeleted}
      />
    </QueryClientProvider>,
  )
}

describe('DeleteRoleDialog', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('closes cleanly on Cancel without sending DELETE request', async () => {
    const user = userEvent.setup({ delay: null })
    let deletedCalled = false
    server.use(
      http.delete(`${apiBase}/v2/user-management/roles/1003`, () => {
        deletedCalled = true
        return HttpResponse.json({ data: 'Read-Only Viewer' })
      }),
    )

    const onOpenChange = vi.fn()
    renderDialog(onOpenChange)

    expect(screen.getByText('Delete Role')).toBeInTheDocument()
    expect(
      screen.getByText('Are you sure want to delete this role?'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Once deleted, this role can no longer be assigned to users.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(deletedCalled).toBe(false)
  })

  it('keeps dialog open on failure for retry, then closes and shows toast on success', async () => {
    const user = userEvent.setup({ delay: null })
    server.use(
      http.delete(
        `${apiBase}/v2/user-management/roles/1003`,
        () =>
          HttpResponse.json(
            { detail: 'Role still assigned to active users' },
            { status: 400 },
          ),
        { once: true },
      ),
      http.delete(`${apiBase}/v2/user-management/roles/1003`, () =>
        HttpResponse.json({ data: 'Read-Only Viewer' }),
      ),
    )

    const onOpenChange = vi.fn()
    const onDeleted = vi.fn()
    renderDialog(onOpenChange, onDeleted)

    const deleteButton = screen.getByRole('button', { name: 'Delete' })
    await user.click(deleteButton)

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Role still assigned to active users',
      ),
    )
    expect(onOpenChange).not.toHaveBeenCalledWith(false)

    // Retry succeeds
    await user.click(deleteButton)
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Role deleted.'),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onDeleted).toHaveBeenCalledWith('1003')
  })
})

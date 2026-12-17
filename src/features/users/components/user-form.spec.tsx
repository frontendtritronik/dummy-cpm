import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { HttpResponse, http } from 'msw/http'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import { server } from '@/mocks/server'
import type { UserFormValues } from '../types/domain.type'
import { UserForm } from './user-form'

vi.mock('@/app/env', () => ({
  env: { VITE_API_URL: 'http://localhost:3000/api', VITE_AUTH_STRATEGY: 'jwt' },
  isMswEnabled: false,
}))

const apiBase = 'http://localhost:3000/api'

const EMPTY_VALUES: UserFormValues = {
  username: '',
  loginMethod: '',
  roleId: '',
  fullName: '',
  email: '',
  phone: '',
  organization: '',
  department: '',
  position: '',
}

function renderUserForm(
  props?: Partial<React.ComponentProps<typeof UserForm>>,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  const onCancel = vi.fn()

  render(
    <QueryClientProvider client={queryClient}>
      <UserForm
        mode="add"
        defaultValues={EMPTY_VALUES}
        onSubmit={onSubmit}
        onCancel={onCancel}
        {...props}
      />
    </QueryClientProvider>,
  )

  return { onSubmit, onCancel }
}

describe('UserForm', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('renders 3 sections, 9 fields, sticky footer, inline validation messages, and focuses/scrolls first invalid field', async () => {
    const user = userEvent.setup({ delay: null })
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    const { onSubmit } = renderUserForm()

    expect(
      screen.getByRole('heading', { name: 'Add User' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Account & Permissions' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Contact Information' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Work Details' }),
    ).toBeInTheDocument()

    const saveButton = screen.getByRole('button', { name: 'Save' })
    expect(saveButton).toBeEnabled()
    const footer = saveButton.closest('footer')
    expect(footer).toHaveClass('sticky', 'bottom-0')

    await user.click(saveButton)

    expect(
      await screen.findByText('Please enter a username.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Please select a login method.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Please select a role.')).toBeInTheDocument()
    expect(screen.getByText('Please enter a full name.')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter an email address.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Please enter a phone number.')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter an organization.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Please enter a department.')).toBeInTheDocument()
    expect(screen.getByText('Please enter a position.')).toBeInTheDocument()

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Username/i)).toHaveFocus()
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'nearest',
    })

    // Verify last field focus & scroll when all earlier fields are valid
    cleanup()
    scrollSpy.mockClear()

    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: {
        username: 'demo.local',
        loginMethod: 'LOCAL',
        roleId: '1001',
        fullName: 'Demo User',
        email: 'demo.local@example.invalid',
        phone: '8123456789',
        organization: 'Example Org',
        department: 'Operations',
        position: '   ',
      },
    })

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Please enter a position.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Position/i)).toHaveFocus()
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'nearest',
    })

    // Verify already-visible invalid field receives focus without forcing viewport scroll
    cleanup()
    scrollSpy.mockClear()
    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: {
        ...EMPTY_VALUES,
      },
    })
    const visibleUsername = screen.getByLabelText(/Username/i)
    vi.spyOn(visibleUsername, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      bottom: 160,
      left: 24,
      right: 320,
      width: 296,
      height: 40,
      toJSON: () => ({}),
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(visibleUsername).toHaveFocus()
    expect(scrollSpy).not.toHaveBeenCalled()
  })

  it('supports edit mode read-only fields, blocks Save before initial data ready or on Role 403, and prevents parallel double-submit', async () => {
    const user = userEvent.setup({ delay: null })

    server.use(
      http.get(`${apiBase}/v2/user-management/roles`, () =>
        HttpResponse.json({ detail: 'Forbidden' }, { status: 403 }),
      ),
    )

    renderUserForm({
      mode: 'edit',
      disableUsername: true,
      edgeToEdge: true,
      defaultValues: {
        ...EMPTY_VALUES,
        username: 'locked.user',
        loginMethod: 'LDAP',
        fullName: 'Draft Name',
      },
    })

    const editHeading = screen.getByRole('heading', { name: 'Edit User' })
    expect(editHeading).toBeInTheDocument()
    expect(editHeading.closest('section')).toHaveClass('-m-6')
    expect(
      screen.getByRole('button', { name: 'Save' }).closest('footer'),
    ).toHaveClass('sticky', '-bottom-6')
    expect(screen.getByLabelText(/Username/i)).toBeDisabled()
    expect(screen.getByLabelText(/Full Name/i)).toBeDisabled()
    expect(
      screen.getByRole('combobox', { name: /Login Method/i }),
    ).toBeDisabled()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled(),
    )
    expect(screen.getByLabelText(/Full Name/i)).toHaveValue('Draft Name')

    cleanup()
    server.resetHandlers()

    const blockedSubmit = vi.fn()
    renderUserForm({
      mode: 'edit',
      isInitialDataReady: false,
      defaultValues: {
        ...EMPTY_VALUES,
        username: 'locked.user',
      },
      onSubmit: blockedSubmit,
    })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(blockedSubmit).not.toHaveBeenCalled()

    cleanup()

    let resolveSubmit: (() => void) | undefined
    const slowSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve
        }),
    )

    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: {
        username: 'demo.local',
        loginMethod: 'LOCAL',
        roleId: '1001',
        fullName: 'Demo User',
        email: 'demo.local@example.invalid',
        phone: '8123456789',
        organization: 'Example Org',
        department: 'Operations',
        position: 'Operator',
      },
      onSubmit: slowSubmit,
    })

    const saveBtn = screen.getByRole('button', { name: 'Save' })
    await user.click(saveBtn)
    await user.click(saveBtn)

    expect(slowSubmit).toHaveBeenCalledTimes(1)
    resolveSubmit?.()
    await waitFor(() => expect(slowSubmit).toHaveBeenCalledTimes(1))
  })

  it('maps HTTP 400 invalidParams inline, suppresses error toast on 401, and shows one toast.error on other failures while keeping draft', async () => {
    const user = userEvent.setup({ delay: null })
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '')
    const toastSuccessSpy = vi
      .spyOn(toast, 'success')
      .mockImplementation(() => '')

    const makeAxios = (status: number, data: unknown) => {
      const headers = new AxiosHeaders()
      return new AxiosError(
        'Request failed',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status,
          statusText: String(status),
          headers,
          config: { headers },
          data,
        },
      )
    }

    const baseDraft: UserFormValues = {
      username: 'demo.local',
      loginMethod: 'LOCAL',
      roleId: '1001',
      fullName: 'Demo User',
      email: 'demo.local@example.invalid',
      phone: '8123456789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
    }

    // HTTP 400 invalidParams -> inline error & clear on edit, zero error toast
    const onSubmit400 = vi.fn().mockRejectedValue(
      makeAxios(400, {
        status: 400,
        detail: 'Invalid input',
        invalidParams: [
          { field: 'email', message: 'Email already used' },
          { field: 'role', message: 'Role missing' },
        ],
      }),
    )

    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: baseDraft,
      onSubmit: onSubmit400,
    })

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Role missing')).toBeInTheDocument()
    expect(screen.getByText('Email already used')).toBeInTheDocument()
    expect(toastErrorSpy).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Email/i)).toHaveValue(
      'demo.local@example.invalid',
    )

    await user.type(screen.getByLabelText(/Email/i), '.id')
    expect(screen.queryByText('Email already used')).not.toBeInTheDocument()

    // HTTP 401 -> no toast.error / no toast.success
    cleanup()
    toastErrorSpy.mockClear()
    const onSubmit401 = vi
      .fn()
      .mockRejectedValue(
        makeAxios(401, '<html><body>401 Unauthorized</body></html>'),
      )

    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: baseDraft,
      onSubmit: onSubmit401,
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSubmit401).toHaveBeenCalledTimes(1))
    expect(toastErrorSpy).not.toHaveBeenCalled()
    expect(toastSuccessSpy).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Username/i)).toHaveValue('demo.local')

    // HTTP 500 -> single toast.error & draft preserved
    cleanup()
    toastErrorSpy.mockClear()
    const onSubmit500 = vi
      .fn()
      .mockRejectedValue(makeAxios(500, { detail: 'Internal service error' }))

    renderUserForm({
      initialRoleName: 'System Admin',
      defaultValues: baseDraft,
      onSubmit: onSubmit500,
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(toastErrorSpy).toHaveBeenCalledTimes(1))
    expect(toastErrorSpy).toHaveBeenCalledWith('Internal service error')
    expect(screen.getByLabelText(/Username/i)).toHaveValue('demo.local')
  })
})

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import '@/app/i18n'
import type { RoleFeatureCategory } from '../types/domain.type'
import { RoleForm } from './role-form'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const categoriesFixture: RoleFeatureCategory[] = [
  {
    id: 'Role Management',
    name: 'Role Management',
    features: [
      {
        id: 1001,
        name: 'View Role List',
        description: null,
        category: 'Role Management',
      },
      {
        id: 1002,
        name: 'Create Role',
        description: null,
        category: 'Role Management',
      },
    ],
  },
]

describe('RoleForm', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('validates empty/whitespace-only and max-length inputs, blocks submit, and focuses/scrolls first invalid field', async () => {
    const user = userEvent.setup({ delay: null })
    const onSubmit = vi.fn()
    const scrollSpy = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollSpy,
    })

    render(
      <RoleForm
        mode="add"
        defaultValues={{ name: '', description: '', featuresId: [] }}
        categories={categoriesFixture}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )

    const saveButton = screen.getByRole('button', { name: 'Save' })
    const nameInput = screen.getByLabelText(/Role Name/i)
    const descriptionInput = screen.getByLabelText(/Description/i)

    // Whitespace-only input fails required rules
    await user.type(nameInput, '   ')
    await user.type(descriptionInput, '   ')
    await user.click(saveButton)

    expect(
      await screen.findByText('Please enter a role name.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Please enter a description.')).toBeInTheDocument()
    expect(
      screen.getByText('Minimum one access is required'),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(nameInput)
    expect(scrollSpy).toHaveBeenCalled()

    // Over-max lengths trigger exact invalid length messages and focus description when name becomes valid
    await user.clear(nameInput)
    await user.type(nameInput, 'Valid Role Name')
    await user.clear(descriptionInput)
    await user.click(descriptionInput)
    await user.paste('a'.repeat(256))
    await user.click(saveButton)

    expect(
      await screen.findByText('Please enter a valid description.'),
    ).toBeInTheDocument()
    expect(document.activeElement).toBe(descriptionInput)
    expect(onSubmit).not.toHaveBeenCalled()

    // Long role name validation (>50 chars)
    await user.clear(nameInput)
    await user.click(nameInput)
    await user.paste('n'.repeat(51))
    await user.click(saveButton)
    expect(
      await screen.findByText('Please enter a valid role name.'),
    ).toBeInTheDocument()
    expect(document.activeElement).toBe(nameInput)
  })

  it('focuses Access List checkbox when only Role Access is missing', async () => {
    const user = userEvent.setup({ delay: null })
    const onSubmit = vi.fn()

    render(
      <RoleForm
        mode="add"
        defaultValues={{
          name: 'Operator',
          description: 'Valid description',
          featuresId: [],
        }}
        categories={categoriesFixture}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('Minimum one access is required'),
    ).toBeInTheDocument()
    expect(document.activeElement).toBe(
      screen.getByRole('checkbox', { name: 'Select All' }),
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('maps HTTP 400 Problem Details duplicate name onto Role Name field without firing toast, and shows fallback toast on generic 400/500 errors', async () => {
    const user = userEvent.setup({ delay: null })
    const duplicateError = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          status: 400,
          detail: 'Role name already exists',
          code: 'DUPLICATE_ROLE_NAME',
        },
      },
    )
    const genericBadRequest = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { status: 400 },
      },
    )

    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(duplicateError)
      .mockRejectedValueOnce(genericBadRequest)

    render(
      <RoleForm
        mode="add"
        defaultValues={{
          name: 'System Admin',
          description: 'Admin role',
          featuresId: [1001],
        }}
        categories={categoriesFixture}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )

    const nameInput = screen.getByLabelText(/Role Name/i)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('Role name already exists'),
    ).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(nameInput)

    // Typing clears duplicate server error, second failure is unknown 400 -> safe fallback toast
    await user.type(nameInput, ' Two')
    await waitFor(() =>
      expect(
        screen.queryByText('Role name already exists'),
      ).not.toBeInTheDocument(),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to save role. Please try again.',
      ),
    )
  })
})

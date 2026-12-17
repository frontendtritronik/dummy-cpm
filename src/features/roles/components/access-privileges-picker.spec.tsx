import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/app/i18n'
import type { RoleFeatureCategory } from '../types/domain.type'
import { AccessPrivilegesPicker } from './access-privileges-picker'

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
  {
    id: 'Audit Logs',
    name: 'Audit Logs',
    features: [
      {
        id: 3001,
        name: 'Read Audit',
        description: null,
        category: 'Audit Logs',
      },
    ],
  },
]

describe('AccessPrivilegesPicker', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders arbitrary API categories, counters, and checked/indeterminate/unchecked states', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()

    render(
      <AccessPrivilegesPicker
        categories={categoriesFixture}
        selectedIds={[1001]}
        onChange={onChange}
      />,
    )

    expect(screen.getByText('Access List')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Audit Logs' }),
    ).toBeInTheDocument()
    expect(screen.getByText('1 of 2 permissions')).toBeInTheDocument()
    expect(screen.getByText('0 of 1 permissions')).toBeInTheDocument()

    const globalSelectAll = screen.getByRole('checkbox', {
      name: 'Select All',
    })
    const roleCategorySelectAll = screen.getByRole('checkbox', {
      name: 'Select All Role Management',
    })
    const auditCategorySelectAll = screen.getByRole('checkbox', {
      name: 'Select All Audit Logs',
    })

    expect(globalSelectAll).toHaveAttribute('data-indeterminate', '')
    expect(roleCategorySelectAll).toHaveAttribute('data-indeterminate', '')
    expect(auditCategorySelectAll).not.toHaveAttribute('data-checked')
    expect(auditCategorySelectAll).not.toHaveAttribute('data-indeterminate')

    // Toggling global Select All selects every catalog ID
    await user.click(globalSelectAll)
    expect(onChange).toHaveBeenLastCalledWith([1001, 1002, 3001])

    // Toggling individual checkbox adds missing ID
    await user.click(screen.getByRole('checkbox', { name: 'Read Audit' }))
    expect(onChange).toHaveBeenLastCalledWith([1001, 3001])

    // Toggling partial category Select All selects remaining items in that category
    await user.click(roleCategorySelectAll)
    expect(onChange).toHaveBeenLastCalledWith([1001, 1002])
  })

  it('renders error recovery Retry and empty catalog state cleanly', async () => {
    const user = userEvent.setup({ delay: null })
    const onRetry = vi.fn()

    const { rerender } = render(
      <AccessPrivilegesPicker
        categories={[]}
        selectedIds={[]}
        onChange={vi.fn()}
        error={new Error('Gateway timeout')}
        onRetry={onRetry}
      />,
    )

    expect(screen.getByText('Failed to load role data')).toBeInTheDocument()
    expect(screen.getByText('Gateway timeout')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(
      <AccessPrivilegesPicker
        categories={[]}
        selectedIds={[]}
        onChange={vi.fn()}
      />,
    )
    expect(screen.getByText('No permissions available')).toBeInTheDocument()
  })
})

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ListRowActions } from './list-row-actions'
import { ListTableStatusProvider } from './list-table-context'

interface DemoRow {
  id: string
  name: string
  locked?: boolean
}

describe('ListRowActions', () => {
  it('opens semantic menu, triggers item for the row, prevents row activation, and returns focus on Escape', async () => {
    const user = userEvent.setup({ delay: null })
    const onRowClick = vi.fn()
    const onView = vi.fn()
    const onDelete = vi.fn()
    const row: DemoRow = { id: 'r1', name: 'Budi', locked: true }

    render(
      <div
        role="button"
        tabIndex={0}
        onClick={onRowClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onRowClick()
        }}
      >
        <ListRowActions
          row={row}
          triggerLabel="Actions for Budi"
          items={[
            { id: 'view', label: 'View Detail', onSelect: onView },
            {
              id: 'deactivate',
              label: 'Deactivate',
              disabled: (r) => Boolean(r.locked),
              onSelect: vi.fn(),
            },
            {
              id: 'delete',
              label: 'Delete',
              variant: 'destructive',
              separatorBefore: true,
              onSelect: onDelete,
            },
          ]}
        />
      </div>,
    )

    const trigger = screen.getByRole('button', { name: 'Actions for Budi' })
    await user.click(trigger)

    expect(onRowClick).not.toHaveBeenCalled()
    expect(await screen.findByRole('menu')).toBeInTheDocument()

    const deactivateItem = screen.getByRole('menuitem', { name: 'Deactivate' })
    expect(deactivateItem).toHaveAttribute('aria-disabled', 'true')

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
    })

    await user.keyboard('{Enter}')
    expect(await screen.findByRole('menu')).toBeInTheDocument()

    const deleteItem = screen.getByRole('menuitem', { name: 'Delete' })
    expect(deleteItem.className).toContain('hover:bg-destructive')
    expect(deleteItem.className).toContain(
      'hover:**:text-destructive-foreground',
    )
    expect(deleteItem.className).not.toContain('bg-destructive-subtle')

    await user.click(deleteItem)
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(row)
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('disables row actions trigger while table displays placeholder data', () => {
    render(
      <ListTableStatusProvider value={{ isPlaceholderData: true }}>
        <ListRowActions
          row={{ id: 'r1', name: 'Budi' }}
          triggerLabel="Actions for Budi"
          items={[{ id: 'view', label: 'View Detail', onSelect: vi.fn() }]}
        />
      </ListTableStatusProvider>,
    )

    expect(
      screen.getByRole('button', { name: 'Actions for Budi' }),
    ).toBeDisabled()
  })

  it('renders disabled item description text when provided', async () => {
    const user = userEvent.setup({ delay: null })
    const onSelect = vi.fn()

    render(
      <ListRowActions
        row={{ id: 'r1', name: 'Daily Usage' }}
        triggerLabel="Actions for Daily Usage"
        items={[
          {
            id: 'view-detail',
            label: 'View Detail',
            description: 'Job details are not available yet.',
            disabled: true,
            onSelect,
          },
          {
            id: 'view-instances',
            label: 'View Instances',
            onSelect,
          },
        ]}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Actions for Daily Usage' }),
    )
    const detailItem = await screen.findByRole('menuitem', {
      name: /View Detail/i,
    })
    expect(detailItem).toHaveAttribute('aria-disabled', 'true')
    expect(detailItem).toHaveTextContent('Job details are not available yet.')
  })
})

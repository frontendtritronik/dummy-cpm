import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createColumnHelper } from '@/lib/tanstack-table'

import { createListActionsColumn } from './list-row-actions'
import { ListTable } from './list-table'

interface TestItem {
  id: string
  name: string
}

const columnHelper = createColumnHelper<TestItem>()

describe('ListTable', () => {
  const columns = [
    columnHelper.accessor('name', {
      header: 'Name',
      enableSorting: true,
    }),
    createListActionsColumn<TestItem>({
      getTriggerLabel: (row) => `Actions for ${row.name}`,
      items: [{ id: 'view', label: 'View', onSelect: vi.fn() }],
    }),
  ]

  const sampleData: TestItem[] = [
    { id: '1', name: 'Alpha' },
    { id: '2', name: 'Beta' },
  ]

  it('renders a single pagination control and collapses pageSize + page reset into one transition', async () => {
    const user = userEvent.setup({ delay: null })
    const onPaginationChange = vi.fn()

    render(
      <ListTable
        columns={columns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={2}
        pageSize={10}
        totalCount={40}
        pageSizeOptions={[10, 25]}
        onPaginationChange={onPaginationChange}
      />,
    )

    expect(
      screen.getAllByRole('navigation', { name: 'pagination' }),
    ).toHaveLength(1)

    await user.click(screen.getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: '25' }))

    expect(onPaginationChange).toHaveBeenCalledTimes(1)
    expect(onPaginationChange).toHaveBeenCalledWith({ page: 1, pageSize: 25 })
  })

  it('renders empty state and error state with working Retry button', async () => {
    const user = userEvent.setup({ delay: null })
    const onRetry = vi.fn()

    const { rerender } = render(
      <ListTable
        columns={columns}
        data={[]}
        page={1}
        pageSize={10}
        totalCount={0}
        onPaginationChange={vi.fn()}
        emptyState={{ title: 'Nothing here', description: 'Add something' }}
      />,
    )

    expect(screen.getByText('Nothing here')).toBeInTheDocument()

    rerender(
      <ListTable
        columns={columns}
        data={[]}
        page={1}
        pageSize={10}
        totalCount={0}
        onPaginationChange={vi.fn()}
        error={new Error('Boom')}
        onRetry={onRetry}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Boom')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('prevents row clicks and disables row action triggers on placeholder data', async () => {
    const user = userEvent.setup({ delay: null })
    const onRowClick = vi.fn()

    render(
      <ListTable
        columns={columns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={1}
        pageSize={10}
        totalCount={2}
        isPlaceholderData
        onPaginationChange={vi.fn()}
        onRowClick={onRowClick}
      />,
    )

    await user.click(screen.getByText('Alpha'))
    expect(onRowClick).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: 'Actions for Alpha' }),
    ).toBeDisabled()
  })

  it('activates row only on direct row Enter/Space and ignores interactive controls inside row', async () => {
    const user = userEvent.setup({ delay: null })
    const onRowClick = vi.fn()
    const onInlineEdit = vi.fn()
    const onInlineLink = vi.fn((event: React.MouseEvent) =>
      event.preventDefault(),
    )

    const interactiveColumns = [
      columnHelper.accessor('name', {
        header: 'Name',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span>{row.original.name}</span>
            <button type="button" onClick={() => onInlineEdit(row.original.id)}>
              Edit {row.original.name}
            </button>
            <a href={`#detail-${row.original.id}`} onClick={onInlineLink}>
              Details {row.original.name}
            </a>
          </div>
        ),
      }),
    ]

    render(
      <ListTable
        columns={interactiveColumns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={1}
        pageSize={10}
        totalCount={2}
        onPaginationChange={vi.fn()}
        onRowClick={onRowClick}
      />,
    )

    const editButton = screen.getByRole('button', { name: 'Edit Alpha' })
    editButton.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onInlineEdit).toHaveBeenCalledTimes(2)
    expect(onInlineEdit).toHaveBeenCalledWith('1')
    expect(onRowClick).not.toHaveBeenCalled()

    const detailsLink = screen.getByRole('link', { name: 'Details Alpha' })
    detailsLink.focus()
    await user.keyboard('{Enter}')
    expect(onRowClick).not.toHaveBeenCalled()

    const alphaRow = screen.getByRole('row', { name: 'Row 1' })
    alphaRow.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onRowClick).toHaveBeenCalledTimes(2)
    expect(onRowClick).toHaveBeenNthCalledWith(1, sampleData[0], 0)
    expect(onRowClick).toHaveBeenNthCalledWith(2, sampleData[0], 0)
  })

  it('positions page-size Select before Rows per page label on the left and page navigation on the right', () => {
    render(
      <ListTable
        columns={columns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={1}
        pageSize={10}
        totalCount={40}
        pageSizeOptions={[10, 25, 50]}
        onPaginationChange={vi.fn()}
      />,
    )

    const paginationBar = screen.getByTestId('data-table-pagination')
    const tableContainer = screen.getByTestId('data-table-container')
    const pageSizeGroup = paginationBar.querySelector(
      '[data-slot="data-table-page-size"]',
    ) as HTMLElement
    const nav = screen.getByRole('navigation', { name: 'pagination' })
    const combobox = screen.getByRole('combobox')
    const label = screen.getByText('Rows per page')

    expect(tableContainer.className).toContain('overflow-y-hidden')
    expect(paginationBar.firstElementChild).toBe(pageSizeGroup)
    expect(
      Boolean(
        pageSizeGroup.compareDocumentPosition(nav) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true)
    expect(
      Boolean(
        combobox.compareDocumentPosition(label) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true)
  })

  it('keeps pagination ellipsis relative so its sr-only text stays within the table scroll container', () => {
    render(
      <ListTable
        columns={columns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={1}
        pageSize={25}
        totalCount={400}
        pageSizeOptions={[10, 25, 50]}
        onPaginationChange={vi.fn()}
      />,
    )

    const ellipsis = screen.getByTestId('pagination-ellipsis')
    expect(ellipsis.className).toContain('relative')
  })

  it('renders skeletonRowCount rows with header and linear loading, brand empty state, and empty-variant error with Try Again', async () => {
    const user = userEvent.setup({ delay: null })
    const onRetry = vi.fn()

    const { rerender, container } = render(
      <ListTable
        columns={columns}
        data={[]}
        page={1}
        pageSize={10}
        totalCount={0}
        isLoading
        skeletonRowCount={6}
        enablePinning
        columnPinning={{ start: [], end: ['actions'] }}
        onPaginationChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(
      container.querySelectorAll('[data-slot="list-table-skeleton-row"]'),
    ).toHaveLength(6)
    expect(screen.getByRole('combobox')).toBeDisabled()

    rerender(
      <ListTable
        columns={columns}
        data={[]}
        page={1}
        pageSize={10}
        totalCount={0}
        emptyVariant="brand"
        emptyState={{
          title: 'No jobs found',
          description: 'Nothing configured yet.',
        }}
        onPaginationChange={vi.fn()}
      />,
    )
    expect(screen.getByText('No jobs found')).toBeInTheDocument()
    expect(screen.getByTestId('empty-title').className).toContain(
      'text-primary',
    )

    rerender(
      <ListTable
        columns={columns}
        data={[]}
        page={1}
        pageSize={10}
        totalCount={0}
        error={new Error('Network down')}
        errorDisplayVariant="empty"
        errorState={{
          title: 'Unable to load jobs',
          description: 'Please try again.',
          actionLabel: 'Try Again',
        }}
        onRetry={onRetry}
        onPaginationChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load jobs')
    await user.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('disables pinning and expands table to full width when container fits all columns, then restores pinning on narrow container', () => {
    let observerCallback: ResizeObserverCallback | undefined
    const disconnect = vi.fn()
    const observe = vi.fn()

    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        observerCallback = callback
      }
      observe = observe
      unobserve = vi.fn()
      disconnect = disconnect
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver)

    try {
      const sizedColumns = [
        columnHelper.accessor('name', {
          header: 'Name',
          size: 320,
          meta: { width: 320, minWidth: 240 },
        }),
        createListActionsColumn<TestItem>({
          header: 'Actions',
          width: 80,
          getTriggerLabel: (row) => `Actions for ${row.name}`,
          items: [{ id: 'view', label: 'View', onSelect: vi.fn() }],
        }),
      ]

      render(
        <ListTable
          columns={sizedColumns}
          data={sampleData}
          getRowId={(r) => r.id}
          page={1}
          pageSize={10}
          totalCount={2}
          enablePinning
          columnPinning={{ start: [], end: ['actions'] }}
          onPaginationChange={vi.fn()}
        />,
      )

      const table = screen.getByTestId('table')
      const getActionsHeader = () =>
        screen.getByText('Actions').closest('th') as HTMLElement

      expect(observe).toHaveBeenCalledTimes(1)
      expect(getActionsHeader()).toHaveAttribute('data-pinned', 'end')
      expect(table.style.width).toBe('400px')

      act(() => {
        observerCallback?.(
          [
            {
              contentRect: { width: 520 },
            } as ResizeObserverEntry,
          ],
          {} as ResizeObserver,
        )
      })

      expect(getActionsHeader()).not.toHaveAttribute('data-pinned')
      expect(getActionsHeader().style.position).toBe('')
      expect(table.className).toContain('table-fixed')
      expect(table.style.minWidth).toBe('100%')
      expect(table.style.width).toBe('')

      act(() => {
        observerCallback?.(
          [
            {
              contentRect: { width: 360 },
            } as ResizeObserverEntry,
          ],
          {} as ResizeObserver,
        )
      })

      expect(getActionsHeader()).toHaveAttribute('data-pinned', 'end')
      expect(getActionsHeader().style.position).toBe('sticky')
      expect(table.style.width).toBe('400px')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('disables pagination controls when disablePagination is true', () => {
    const onPaginationChange = vi.fn()

    render(
      <ListTable
        columns={columns}
        data={sampleData}
        getRowId={(r) => r.id}
        page={1}
        pageSize={10}
        totalCount={40}
        pageSizeOptions={[10, 25]}
        disablePagination
        onPaginationChange={onPaginationChange}
      />,
    )

    expect(screen.getByRole('combobox')).toBeDisabled()
    const nextButton = screen.getByLabelText('Next page')
    const page2Button = screen.getByLabelText('Page 2')
    expect(nextButton).toHaveAttribute('aria-disabled', 'true')
    expect(page2Button).toHaveAttribute('aria-disabled', 'true')
    expect(onPaginationChange).not.toHaveBeenCalled()
  })
})

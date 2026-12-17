import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useListSearchInput } from './use-list-search-input'

function SearchInputHarness({
  value,
  syncKey,
  onCommit,
  debounceMs = 300,
}: {
  value: string
  syncKey?: string | number
  onCommit: (nextValue: string, reason?: string) => void
  debounceMs?: number
}) {
  const { inputProps, clear, resetDraft } = useListSearchInput({
    value,
    syncKey,
    onCommit,
    debounceMs,
  })

  return (
    <div>
      <input aria-label="Search" {...inputProps} />
      <button type="button" onClick={clear}>
        Clear
      </button>
      <button type="button" onClick={resetDraft}>
        ResetDraft
      </button>
    </div>
  )
}

describe('useListSearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces input changes before committing', () => {
    const onCommit = vi.fn()
    render(<SearchInputHarness value="" onCommit={onCommit} debounceMs={300} />)

    const input = screen.getByRole('textbox', { name: 'Search' })
    fireEvent.change(input, { target: { value: 'budi' } })

    expect(onCommit).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(onCommit).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith('budi', 'debounce')
  })

  it('cancels pending debounce when external URL value or syncKey changes (Back/Forward)', () => {
    const onCommit = vi.fn()
    const { rerender } = render(
      <SearchInputHarness
        value="initial"
        syncKey="page=1&q=initial"
        onCommit={onCommit}
        debounceMs={300}
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Search' })
    fireEvent.change(input, { target: { value: 'typed-draft' } })

    act(() => {
      vi.advanceTimersByTime(150)
    })

    rerender(
      <SearchInputHarness
        value="restored"
        syncKey="page=1&q=restored"
        onCommit={onCommit}
        debounceMs={300}
      />,
    )

    expect(input).toHaveValue('restored')

    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(onCommit).not.toHaveBeenCalled()

    // Also cancels pending debounce when syncKey changes (e.g. Back from sorted page to page=2) while value stays empty
    rerender(
      <SearchInputHarness
        value=""
        syncKey="sort=fullName:asc"
        onCommit={onCommit}
        debounceMs={300}
      />,
    )
    fireEvent.change(input, { target: { value: 'stale-draft' } })
    rerender(
      <SearchInputHarness
        value=""
        syncKey="page=2"
        onCommit={onCommit}
        debounceMs={300}
      />,
    )
    expect(input).toHaveValue('')

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('defers commits during IME composition until compositionEnd', () => {
    const onCommit = vi.fn()
    render(<SearchInputHarness value="" onCommit={onCommit} debounceMs={200} />)

    const input = screen.getByRole('textbox', { name: 'Search' })
    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: 'ni' } })

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(onCommit).not.toHaveBeenCalled()

    fireEvent.compositionEnd(input, { target: { value: '日本' } })

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith('日本', 'debounce')
  })

  it('commits immediately on Enter and clears immediately on clear()', () => {
    const onCommit = vi.fn()
    const { rerender } = render(
      <SearchInputHarness value="" onCommit={onCommit} debounceMs={300} />,
    )

    const input = screen.getByRole('textbox', { name: 'Search' })
    fireEvent.change(input, { target: { value: 'siti' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith('siti', 'enter')

    rerender(
      <SearchInputHarness value="siti" onCommit={onCommit} debounceMs={300} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onCommit).toHaveBeenCalledTimes(2)
    expect(onCommit).toHaveBeenLastCalledWith('', 'clear')
  })

  it('resets draft and cancels pending debounce on resetDraft() without firing onCommit even when value and syncKey stay unchanged', () => {
    const onCommit = vi.fn()
    render(
      <SearchInputHarness
        value=""
        syncKey={0}
        onCommit={onCommit}
        debounceMs={300}
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Search' })
    fireEvent.change(input, { target: { value: 'pending' } })
    expect(input).toHaveValue('pending')

    fireEvent.click(screen.getByRole('button', { name: 'ResetDraft' }))
    expect(input).toHaveValue('')
    expect(onCommit).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(onCommit).not.toHaveBeenCalled()
  })
})

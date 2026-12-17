import {
  type ChangeEvent,
  type CompositionEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

export type ListSearchCommitReason = 'debounce' | 'enter' | 'clear'

export interface UseListSearchInputOptions {
  /** Committed search query from URL or controller state. */
  value: string
  /** Optional external navigation/state key (e.g. serialized route search) to cancel pending debounce when URL changes while `value` stays identical. */
  syncKey?: string | number
  /** Called with trimmed/raw query when debounce elapses, Enter is pressed, or input is cleared. */
  onCommit: (nextValue: string, reason?: ListSearchCommitReason) => void
  /** Debounce delay in milliseconds. Defaults to `300`. */
  debounceMs?: number
}

export interface UseListSearchInputReturn {
  value: string
  isComposing: boolean
  setValue: (nextValue: string) => void
  clear: () => void
  /** Clears draft input and cancels any pending debounce without invoking `onCommit`. */
  resetDraft: () => void
  commitNow: (overrideValue?: string) => void
  cancelPending: () => void
  inputProps: {
    value: string
    onChange: (event: ChangeEvent<HTMLInputElement>) => void
    onCompositionStart: () => void
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => void
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  }
}

/**
 * Manages debounced search input draft state with IME composition protection
 * and automatic debounce cancellation whenever external URL state changes.
 */
export function useListSearchInput({
  value,
  syncKey,
  onCommit,
  debounceMs = 300,
}: UseListSearchInputOptions): UseListSearchInputReturn {
  const [draftValue, setDraftValue] = useState(value)
  const [prevExternalValue, setPrevExternalValue] = useState(value)
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey)
  const [isComposing, setIsComposing] = useState(false)

  if (value !== prevExternalValue || syncKey !== prevSyncKey) {
    setPrevExternalValue(value)
    setPrevSyncKey(syncKey)
    setDraftValue(value)
  }

  const isComposingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestCommittedRef = useRef(value)
  const onCommitRef = useRef(onCommit)

  useEffect(() => {
    onCommitRef.current = onCommit
  }, [onCommit])

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  // Cancel any stale debounce whenever URL/external value or syncKey changes (e.g. Back/Forward).
  useEffect(() => {
    latestCommittedRef.current = value
    cancelPending()
  }, [value, syncKey, cancelPending])

  useEffect(() => cancelPending, [cancelPending])

  const scheduleCommit = useCallback(
    (nextValue: string) => {
      cancelPending()
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        if (isComposingRef.current) return
        if (nextValue !== latestCommittedRef.current) {
          onCommitRef.current(nextValue, 'debounce')
        }
      }, debounceMs)
    },
    [cancelPending, debounceMs],
  )

  const commitNow = useCallback(
    (overrideValue?: string) => {
      cancelPending()
      if (isComposingRef.current) return
      const target = overrideValue ?? draftValue
      if (target !== latestCommittedRef.current) {
        onCommitRef.current(target, 'enter')
      }
    },
    [cancelPending, draftValue],
  )

  const setValue = useCallback(
    (nextValue: string) => {
      setDraftValue(nextValue)
      if (!isComposingRef.current) {
        scheduleCommit(nextValue)
      }
    },
    [scheduleCommit],
  )

  const clear = useCallback(() => {
    cancelPending()
    setDraftValue('')
    if (latestCommittedRef.current !== '') {
      onCommitRef.current('', 'clear')
    }
  }, [cancelPending])

  const resetDraft = useCallback(() => {
    cancelPending()
    setDraftValue('')
  }, [cancelPending])

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value
      setDraftValue(next)
      if (!isComposingRef.current) {
        scheduleCommit(next)
      }
    },
    [scheduleCommit],
  )

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true
    setIsComposing(true)
    cancelPending()
  }, [cancelPending])

  const handleCompositionEnd = useCallback(
    (event: CompositionEvent<HTMLInputElement>) => {
      isComposingRef.current = false
      setIsComposing(false)
      const composed = event.currentTarget.value
      setDraftValue(composed)
      scheduleCommit(composed)
    },
    [scheduleCommit],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter' && !isComposingRef.current) {
        commitNow(event.currentTarget.value)
      }
    },
    [commitNow],
  )

  return {
    value: draftValue,
    isComposing,
    setValue,
    clear,
    resetDraft,
    commitNow,
    cancelPending,
    inputProps: {
      value: draftValue,
      onChange: handleChange,
      onCompositionStart: handleCompositionStart,
      onCompositionEnd: handleCompositionEnd,
      onKeyDown: handleKeyDown,
    },
  }
}

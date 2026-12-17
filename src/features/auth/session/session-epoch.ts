import { useSyncExternalStore } from 'react'

let sessionEpoch = 0
const listeners = new Set<() => void>()

export function getSessionEpoch(): number {
  return sessionEpoch
}

export function bumpSessionEpoch(): number {
  sessionEpoch += 1
  for (const listener of listeners) {
    listener()
  }
  return sessionEpoch
}

export function subscribeSessionEpoch(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSessionEpoch(): number {
  return useSyncExternalStore(
    subscribeSessionEpoch,
    getSessionEpoch,
    getSessionEpoch,
  )
}

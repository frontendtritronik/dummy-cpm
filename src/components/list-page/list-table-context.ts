import { createContext, useContext } from 'react'

export interface ListTableStatusContextValue {
  isPlaceholderData: boolean
}

const ListTableStatusContext = createContext<ListTableStatusContextValue>({
  isPlaceholderData: false,
})

export const ListTableStatusProvider = ListTableStatusContext.Provider

/**
 * Reads table status flags (such as placeholder-data lock) for row subcomponents.
 */
export function useListTableStatus(): ListTableStatusContextValue {
  return useContext(ListTableStatusContext)
}

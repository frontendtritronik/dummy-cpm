import { useMutation, useQueryClient } from '@tanstack/react-query'
import { authSession } from '../session/auth-session'
import type { LogoutOutcome } from '../types/domain.type'

export const useLogoutMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<LogoutOutcome> => {
      await queryClient.cancelQueries()
      const outcome = await authSession.signOut()
      await queryClient.cancelQueries()
      queryClient.clear()
      return outcome
    },
    retry: false,
    meta: { suppressErrorToast: true },
  })
}

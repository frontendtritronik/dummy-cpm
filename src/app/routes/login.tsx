import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { authSession, LoginPage } from '../../features/auth'

const loginSearchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>) => {
    const parsed = loginSearchSchema.safeParse(search)
    return parsed.success ? parsed.data : {}
  },
  beforeLoad: async () => {
    const session = authSession.getState()
    if (
      session.token &&
      !session.isSessionValidated &&
      !session.bootstrapAttempted
    ) {
      await authSession.ensureSession()
    }

    // If the user is already authenticated, redirect them to the home page
    if (authSession.getState().isAuthenticated) {
      throw redirect({
        to: '/',
      })
    }
  },
  component: LoginRoutePage,
})

function LoginRoutePage() {
  const { redirect: redirectTo } = Route.useSearch()
  return <LoginPage redirectTo={redirectTo} />
}

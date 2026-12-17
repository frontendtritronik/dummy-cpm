import { useEffect, type ReactNode } from 'react'
import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import {
  AppShell,
  SessionValidationState,
  ThemeProvider,
} from '@/components/app-shell'
import {
  authSession,
  useAuthSession,
  type SessionValidationStatus,
} from '@/features/auth'

function canRecoverPendingSession(session: {
  token: string | null
  sessionValidationStatus: SessionValidationStatus
}): boolean {
  return (
    Boolean(session.token) &&
    (session.sessionValidationStatus === 'loading' ||
      session.sessionValidationStatus === 'error')
  )
}

export const Route = createFileRoute('/_protected')({
  beforeLoad: async ({ location }) => {
    const session = authSession.getState()
    if (
      session.token &&
      !session.isSessionValidated &&
      !session.bootstrapAttempted
    ) {
      await authSession.ensureSession()
    }

    const current = authSession.getState()
    const canRecoverSession = canRecoverPendingSession(current)

    if (!current.isAuthenticated && !canRecoverSession) {
      throw redirect({
        to: '/login',
        search: {
          redirect: location.href,
        },
      })
    }
  },
  component: ProtectedLayout,
})

function ProtectedLayout() {
  const isAuthenticated = useAuthSession((state) => state.isAuthenticated)
  const isSessionValidated = useAuthSession((state) => state.isSessionValidated)
  const sessionValidationStatus = useAuthSession(
    (state) => state.sessionValidationStatus,
  )
  const token = useAuthSession((state) => state.token)
  const revalidateSession = useAuthSession((state) => state.revalidateSession)
  const navigate = useNavigate()

  const canRecoverSession = canRecoverPendingSession({
    token,
    sessionValidationStatus,
  })
  const canRenderShell = isAuthenticated || canRecoverSession

  useEffect(() => {
    if (!canRenderShell) {
      void navigate({ to: '/login', replace: true })
    }
  }, [canRenderShell, navigate])

  if (!canRenderShell) {
    return null
  }

  let content: ReactNode
  if (isAuthenticated && isSessionValidated) {
    content = <Outlet />
  } else {
    content = (
      <SessionValidationState
        status={sessionValidationStatus === 'error' ? 'error' : 'loading'}
        onRetry={() => {
          void revalidateSession()
        }}
      />
    )
  }

  return (
    <ThemeProvider>
      <AppShell>{content}</AppShell>
    </ThemeProvider>
  )
}

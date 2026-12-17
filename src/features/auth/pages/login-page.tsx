import { Button } from '@/components/ui/button'
import { useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff } from 'lucide-react'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { toast } from 'sonner'
import { AuthFlowError } from '../api/auth-errors'
import { EmailOtpDialog } from '../components/email-otp-dialog'
import { useLoginFlow } from '../hooks/use-login-flow'
import { resolveSafeLoginRedirect } from '../utils/login-redirect'

interface LoginPageProps {
  redirectTo?: string
}

const authSuccessToastStyle: CSSProperties = {
  backgroundColor: 'var(--success)',
  borderColor: 'var(--success-border)',
  color: 'color-mix(in srgb, var(--success-foreground) 70%, var(--foreground))',
}

const authErrorToastStyle: CSSProperties = {
  backgroundColor: 'var(--error)',
  borderColor: 'var(--error-border)',
  color: 'color-mix(in srgb, var(--error-foreground) 70%, var(--foreground))',
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return (
    String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0')
  )
}

function showAuthError(error: AuthFlowError) {
  const options = {
    position: 'top-center' as const,
    style: authErrorToastStyle,
  }

  switch (error.code) {
    case 'invalid_credentials':
      toast.error('Authentication Failed', {
        description: 'Please check your username or password.',
        ...options,
      })
      break
    case 'invalid_otp':
      toast.error('That code didn’t work', {
        description: 'Double-check it and try again.',
        ...options,
      })
      break
    case 'challenge_expired':
      toast.error('Your code has expired. Please sign in again.', options)
      break
    case 'rate_limited':
      toast.error('Too many attempts', {
        description: 'Please wait before trying again.',
        ...options,
      })
      break
    case 'unknown_delivery':
      toast.error('We couldn’t confirm the code was sent.', {
        description: 'Wait a moment and try again, or sign in again.',
        ...options,
      })
      break
    case 'email_unavailable':
      toast.error('Email verification unavailable', {
        description: 'Please return to sign in and try again.',
        ...options,
      })
      break
    case 'configuration':
      toast.error('Authentication is not configured', {
        description: 'Set VITE_AUTH_STRATEGY=jwt to use this login flow.',
        ...options,
      })
      break
    case 'service_unavailable':
    case 'invalid_response':
    case 'request_failed':
      toast.error('Unable to sign in', {
        description: 'Please try again in a moment.',
        ...options,
      })
      break
  }
}

function getSubmitLabel(operation: 'login' | 'send' | 'verify' | null): string {
  if (operation === 'send') {
    return 'Sending verification code...'
  }
  if (operation === 'login') {
    return 'Signing in...'
  }
  return 'Login'
}

export function LoginPage({ redirectTo }: Readonly<LoginPageProps>) {
  const passwordRef = useRef<HTMLInputElement>(null)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [sendError, setSendError] = useState<AuthFlowError | null>(null)
  const [otpInvalid, setOtpInvalid] = useState(false)
  const [focusRequestKey, setFocusRequestKey] = useState(0)
  const [resetCodeKey, setResetCodeKey] = useState(0)
  const navigate = useNavigate()
  const flow = useLoginFlow()

  const completeLoginSuccess = async (username?: string) => {
    setOtpInvalid(false)
    setResetCodeKey((key) => key + 1)
    const destination = resolveSafeLoginRedirect(redirectTo)
    await navigate({ to: destination as never })
    toast.success(
      username
        ? 'You’re logged in. Hey, ' + username + '!'
        : 'You’re logged in. Hey there!',
      { position: 'top-center', style: authSuccessToastStyle },
    )
  }

  const handleLogin = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (
      !identifier.trim() ||
      !password ||
      flow.isBusy ||
      flow.blockedSeconds > 0
    ) {
      return
    }

    setSendError(null)
    const credentials = {
      username: identifier.trim(),
      password,
    }
    setPassword('')
    const result = await flow.startLogin(credentials)

    if (result.kind === 'failed') {
      showAuthError(result.error)
      if (
        result.error.code !== 'invalid_credentials' &&
        result.error.code !== 'challenge_expired' &&
        result.error.code !== 'configuration'
      ) {
        setSendError(result.error)
      }
      return
    }
    if (result.kind === 'authenticated') {
      setSendError(null)
      await completeLoginSuccess(result.username)
      return
    }
    if (result.kind === 'otp_sent') {
      setSendError(null)
      setOtpInvalid(false)
    }
  }

  const handleRetryInitialSend = async () => {
    const result = await flow.retryInitialSend()
    if (result.kind === 'failed') {
      showAuthError(result.error)
      setSendError(result.error)
    } else if (result.kind === 'otp_sent') {
      setSendError(null)
      setOtpInvalid(false)
    }
  }

  const handleResend = async () => {
    const result = await flow.resend()
    if (result.kind === 'failed') {
      showAuthError(result.error)
      return
    }
    if (result.kind === 'otp_sent') {
      setOtpInvalid(false)
      setResetCodeKey((key) => key + 1)
      toast.success('Fresh code coming your way!', {
        description: 'We’ve sent you a new code.',
        position: 'top-center',
        style: authSuccessToastStyle,
      })
    }
  }

  const handleVerify = async (digits: string) => {
    const result = await flow.verify(digits)
    if (result.kind === 'failed') {
      if (result.error.code === 'invalid_otp') {
        setOtpInvalid(true)
        setFocusRequestKey((key) => key + 1)
      }
      showAuthError(result.error)
      return
    }
    if (result.kind !== 'verified') return

    await completeLoginSuccess(result.username)
  }

  const handleCancelChallenge = () => {
    flow.cancel()
    setPassword('')
    setSendError(null)
    setOtpInvalid(false)
  }

  const canSubmit =
    identifier.trim().length > 0 &&
    password.length > 0 &&
    !flow.isBusy &&
    flow.blockedSeconds === 0

  let retryControl: ReactNode = null
  if (flow.canRetryInitialSend) {
    retryControl = (
      <Button
        type="button"
        variant="outline"
        size="small"
        onClick={() => void handleRetryInitialSend()}
      >
        Try sending again
      </Button>
    )
  } else if (
    sendError?.code !== 'email_unavailable' &&
    flow.cooldownSeconds > 0
  ) {
    retryControl = (
      <output>Try again in {formatTime(flow.cooldownSeconds)}</output>
    )
  }

  return (
    <main className="from-page-bg via-background to-page-bg dark:via-primary/20 flex h-dvh w-full items-center justify-center overflow-y-auto bg-linear-to-br px-4 py-8">
      <section
        aria-labelledby="login-title"
        className="border-border bg-card text-card-foreground w-full max-w-105 rounded-lg border p-6 shadow-lg"
      >
        <img
          src="/assets/cakra-logo.svg"
          alt="CAKRA Data Intelligence"
          width={145}
          height={44}
          className="h-11 w-36 object-contain"
        />

        <h1
          id="login-title"
          className="text-foreground mt-6 text-base font-semibold"
        >
          Login to your account
        </h1>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-identifier"
              className="text-foreground block text-sm font-medium"
            >
              <span>Email / Username</span>
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
              <span className="sr-only"> required</span>
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              className="border-border bg-input text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring-primary h-10 w-full rounded-lg border px-4 text-sm transition-shadow outline-none focus-visible:ring-2"
              placeholder="example: johndoe@gmail.com"
              required
              disabled={flow.isBusy}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="text-foreground block text-sm font-medium"
            >
              <span>Password</span>
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
              <span className="sr-only"> required</span>
            </label>
            <div className="relative">
              <input
                id="login-password"
                ref={passwordRef}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="border-border bg-input text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring-primary h-10 w-full rounded-lg border py-2 pr-11 pl-4 text-sm transition-shadow outline-none focus-visible:ring-2"
                placeholder="Input password"
                required
                disabled={flow.isBusy}
              />
              <Button
                type="button"
                variant="tertiary"
                size="icon-small"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2"
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={flow.isBusy}
              >
                {showPassword ? (
                  <Eye aria-hidden="true" size={16} />
                ) : (
                  <EyeOff aria-hidden="true" size={16} />
                )}
              </Button>
            </div>
          </div>

          {sendError && flow.initialSendFailed && (
            <div
              role="alert"
              className="border-error-border bg-error text-error-foreground space-y-3 rounded-lg border p-3 text-sm"
            >
              <p>
                {sendError.code === 'email_unavailable'
                  ? 'Email verification is unavailable. Return to sign in and try again.'
                  : 'We couldn’t confirm the code was sent. Wait a moment and try again, or sign in again.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {retryControl}
                <Button
                  type="button"
                  variant="tertiary"
                  size="small"
                  onClick={handleCancelChallenge}
                >
                  Return to login
                </Button>
              </div>
            </div>
          )}

          {flow.blockedSeconds > 0 && (
            <output className="text-muted-foreground block text-sm">
              Too many attempts. Try again in {formatTime(flow.blockedSeconds)}.
            </output>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={!canSubmit}
            aria-busy={flow.isBusy}
            className="h-9 w-full"
          >
            {getSubmitLabel(flow.operation)}
          </Button>
        </form>

        <footer className="text-muted-foreground mt-5 text-center text-xs">
          <p>
            © 2026 CAKRA. All rights reserved.
            <br />
            Powered By{' '}
            <span className="text-primary dark:text-foreground font-semibold">
              Tritronik
            </span>
          </p>
        </footer>
      </section>

      <EmailOtpDialog
        open={flow.isOtpOpen}
        returnFocusRef={passwordRef}
        maskedEmail={flow.challenge?.maskedEmail ?? ''}
        isBusy={flow.isBusy}
        isVerifying={flow.operation === 'verify'}
        blockedSeconds={flow.blockedSeconds}
        cooldownSeconds={flow.cooldownSeconds}
        canResend={flow.canResend}
        invalid={otpInvalid}
        focusRequestKey={focusRequestKey}
        resetCodeKey={resetCodeKey}
        onSubmit={(digits) => void handleVerify(digits)}
        onResend={() => void handleResend()}
        onCancel={handleCancelChallenge}
        onEdit={() => setOtpInvalid(false)}
      />
    </main>
  )
}

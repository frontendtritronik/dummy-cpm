import { useCallback, useEffect, useRef, useState } from 'react'
import { env } from '@/app/env'
import { AuthFlowError, toAuthFlowError } from '../api/auth-errors'
import {
  useLoginMutation,
  useSendLoginOtpMutation,
  useVerifyLoginOtpMutation,
} from '../api/auth.queries'
import type { LoginCredentials } from '../types/api.type'
import type { LoginChallenge, VerifiedLoginSession } from '../types/domain.type'
import { authSession } from '../session/auth-session'

const RESEND_COOLDOWN_MS = 60_000

export type LoginFlowResult =
  | { kind: 'otp_sent' }
  | { kind: 'authenticated'; username?: string }
  | { kind: 'verified'; username?: string }
  | { kind: 'failed'; error: AuthFlowError }
  | { kind: 'stale' }

type FlowOperation = 'login' | 'send' | 'verify' | null

export function useLoginFlow() {
  const loginMutation = useLoginMutation()
  const sendMutation = useSendLoginOtpMutation()
  const verifyMutation = useVerifyLoginOtpMutation()
  const attemptIdRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)
  const operationRef = useRef<FlowOperation>(null)
  const [operation, setOperation] = useState<FlowOperation>(null)
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const [isOtpOpen, setIsOtpOpen] = useState(false)
  const [initialSendFailed, setInitialSendFailed] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const cooldownSeconds =
    cooldownUntil === null
      ? 0
      : Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const blockedSeconds =
    blockedUntil === null
      ? 0
      : Math.max(0, Math.ceil((blockedUntil - now) / 1000))

  const clearChallenge = useCallback(() => {
    setChallenge(null)
    setIsOtpOpen(false)
    setInitialSendFailed(false)
    setCooldownUntil(null)
  }, [])

  const finalizeAuthenticatedSession = useCallback(
    (session: VerifiedLoginSession) => {
      authSession.login({
        token: session.token,
        refreshToken: session.refreshToken,
        featureGrants: session.featureGrants,
        user: session.user,
      })
      clearChallenge()
      setBlockedUntil(null)
    },
    [clearChallenge],
  )

  const applyRateLimit = useCallback(
    (error: AuthFlowError, affectsResend: boolean) => {
      const currentTime = Date.now()
      const until =
        currentTime +
        Math.max(RESEND_COOLDOWN_MS, error.retryAfterMs ?? RESEND_COOLDOWN_MS)
      setNow(currentTime)
      setBlockedUntil(until)
      if (affectsResend) {
        setCooldownUntil((previous) => Math.max(previous ?? 0, until))
      }
    },
    [],
  )

  const startRequest = useCallback((nextOperation: FlowOperation) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    operationRef.current = nextOperation
    setOperation(nextOperation)
    return controller
  }, [])

  const finishRequest = useCallback((attemptId: number) => {
    if (attemptId !== attemptIdRef.current) return
    operationRef.current = null
    setOperation(null)
    controllerRef.current = null
  }, [])

  const sendChallenge = useCallback(
    async (
      attemptId: number,
      activeChallenge: LoginChallenge,
      controller: AbortController,
      isResend: boolean,
    ): Promise<LoginFlowResult> => {
      if (!activeChallenge.maskedEmail) {
        const error = new AuthFlowError(
          'email_unavailable',
          'No usable EMAIL channel was returned.',
        )
        setInitialSendFailed(!isResend)
        return { kind: 'failed', error }
      }

      const dispatchTime = Date.now()
      setNow(dispatchTime)
      setCooldownUntil(dispatchTime + RESEND_COOLDOWN_MS)
      operationRef.current = 'send'
      setOperation('send')

      try {
        await sendMutation.mutateAsync({
          payload: { otpToken: activeChallenge.otpToken, channel: 'EMAIL' },
          signal: controller.signal,
        })
        sendMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        setIsOtpOpen(true)
        setInitialSendFailed(false)
        return { kind: 'otp_sent' }
      } catch (cause) {
        sendMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        const error = toAuthFlowError(cause, 'send')
        if (error.code === 'challenge_expired') {
          clearChallenge()
        }
        if (error.code === 'rate_limited') {
          applyRateLimit(error, true)
        }
        if (!isResend && error.code !== 'challenge_expired') {
          setInitialSendFailed(true)
        }
        return { kind: 'failed', error }
      }
    },
    [applyRateLimit, clearChallenge, sendMutation],
  )

  const startLogin = useCallback(
    async (credentials: LoginCredentials): Promise<LoginFlowResult> => {
      if (operationRef.current) {
        return {
          kind: 'failed',
          error: new AuthFlowError(
            'request_failed',
            'A request is already active.',
          ),
        }
      }
      if (blockedUntil !== null && blockedUntil > Date.now()) {
        return {
          kind: 'failed',
          error: new AuthFlowError(
            'rate_limited',
            'Too many attempts',
            429,
            blockedUntil - Date.now(),
          ),
        }
      }
      if (env.VITE_AUTH_STRATEGY !== 'jwt') {
        return {
          kind: 'failed',
          error: new AuthFlowError(
            'configuration',
            'Set VITE_AUTH_STRATEGY=jwt to use this login flow.',
          ),
        }
      }

      const attemptId = ++attemptIdRef.current
      clearChallenge()
      setBlockedUntil(null)
      const controller = startRequest('login')

      try {
        const outcome = await loginMutation.mutateAsync({
          credentials,
          signal: controller.signal,
        })
        loginMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        if (outcome.kind === 'session') {
          finalizeAuthenticatedSession(outcome.session)
          return {
            kind: 'authenticated',
            username: outcome.session.username,
          }
        }

        setChallenge(outcome.challenge)
        if (!outcome.challenge.maskedEmail) {
          setInitialSendFailed(true)
          return {
            kind: 'failed',
            error: new AuthFlowError(
              'email_unavailable',
              'No usable EMAIL channel was returned.',
            ),
          }
        }

        return await sendChallenge(
          attemptId,
          outcome.challenge,
          controller,
          false,
        )
      } catch (cause) {
        loginMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        const error = toAuthFlowError(cause, 'login')
        if (error.code === 'rate_limited') applyRateLimit(error, false)
        return { kind: 'failed', error }
      } finally {
        loginMutation.reset()
        finishRequest(attemptId)
      }
    },
    [
      applyRateLimit,
      blockedUntil,
      clearChallenge,
      finalizeAuthenticatedSession,
      finishRequest,
      loginMutation,
      sendChallenge,
      startRequest,
    ],
  )

  const retryInitialSend = useCallback(async (): Promise<LoginFlowResult> => {
    if (
      operationRef.current ||
      !challenge ||
      !initialSendFailed ||
      cooldownSeconds > 0 ||
      blockedSeconds > 0
    ) {
      return { kind: 'stale' }
    }

    const attemptId = attemptIdRef.current
    const controller = startRequest('send')
    try {
      return await sendChallenge(attemptId, challenge, controller, false)
    } finally {
      sendMutation.reset()
      finishRequest(attemptId)
    }
  }, [
    blockedSeconds,
    challenge,
    cooldownSeconds,
    finishRequest,
    initialSendFailed,
    sendChallenge,
    sendMutation,
    startRequest,
  ])

  const resend = useCallback(async (): Promise<LoginFlowResult> => {
    if (
      operationRef.current ||
      !challenge ||
      !isOtpOpen ||
      cooldownSeconds > 0 ||
      blockedSeconds > 0
    ) {
      return { kind: 'stale' }
    }

    const attemptId = attemptIdRef.current
    const controller = startRequest('send')
    try {
      return await sendChallenge(attemptId, challenge, controller, true)
    } finally {
      sendMutation.reset()
      finishRequest(attemptId)
    }
  }, [
    blockedSeconds,
    challenge,
    cooldownSeconds,
    finishRequest,
    isOtpOpen,
    sendChallenge,
    sendMutation,
    startRequest,
  ])

  const verify = useCallback(
    async (digits: string): Promise<LoginFlowResult> => {
      if (
        operationRef.current ||
        !challenge ||
        !isOtpOpen ||
        !/^\d{6}$/.test(digits) ||
        blockedSeconds > 0
      ) {
        return { kind: 'stale' }
      }

      const attemptId = attemptIdRef.current
      const controller = startRequest('verify')
      try {
        const result = await verifyMutation.mutateAsync({
          payload: {
            otpToken: challenge.otpToken,
            otp: Number(digits),
          },
          signal: controller.signal,
        })
        verifyMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        finalizeAuthenticatedSession(result)
        return { kind: 'verified', username: result.username }
      } catch (cause) {
        verifyMutation.reset()
        if (attemptId !== attemptIdRef.current) return { kind: 'stale' }

        const error = toAuthFlowError(cause, 'verify')
        if (error.code === 'challenge_expired') clearChallenge()
        if (error.code === 'rate_limited') applyRateLimit(error, false)
        return { kind: 'failed', error }
      } finally {
        verifyMutation.reset()
        finishRequest(attemptId)
      }
    },
    [
      applyRateLimit,
      blockedSeconds,
      challenge,
      clearChallenge,
      finalizeAuthenticatedSession,
      finishRequest,
      isOtpOpen,
      startRequest,
      verifyMutation,
    ],
  )

  const cancel = useCallback(() => {
    attemptIdRef.current += 1
    controllerRef.current?.abort()
    controllerRef.current = null
    operationRef.current = null
    setOperation(null)
    clearChallenge()
    setBlockedUntil(null)
    loginMutation.reset()
    sendMutation.reset()
    verifyMutation.reset()
  }, [clearChallenge, loginMutation, sendMutation, verifyMutation])

  useEffect(() => {
    if (cooldownUntil === null && blockedUntil === null) return

    const updateClock = () => {
      const current = Date.now()
      setNow(current)
      if (cooldownUntil !== null && current >= cooldownUntil) {
        setCooldownUntil(null)
      }
      if (blockedUntil !== null && current >= blockedUntil) {
        setBlockedUntil(null)
      }
    }
    const timer = window.setInterval(updateClock, 1000)
    return () => window.clearInterval(timer)
  }, [blockedUntil, cooldownUntil])

  useEffect(
    () => () => {
      attemptIdRef.current += 1
      controllerRef.current?.abort()
    },
    [],
  )

  return {
    challenge,
    isOtpOpen,
    initialSendFailed,
    isBusy: operation !== null,
    operation,
    cooldownSeconds,
    blockedSeconds,
    canRetryInitialSend:
      Boolean(challenge?.maskedEmail) &&
      initialSendFailed &&
      cooldownSeconds === 0 &&
      blockedSeconds === 0 &&
      operation === null,
    canResend:
      Boolean(challenge) &&
      isOtpOpen &&
      cooldownSeconds === 0 &&
      blockedSeconds === 0 &&
      operation === null,
    startLogin,
    retryInitialSend,
    resend,
    verify,
    cancel,
  }
}

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from 'react'
import { Mail, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface EmailOtpDialogProps {
  open: boolean
  returnFocusRef: RefObject<HTMLInputElement | null>
  maskedEmail: string
  isBusy: boolean
  isVerifying: boolean
  blockedSeconds: number
  cooldownSeconds: number
  canResend: boolean
  invalid: boolean
  focusRequestKey: number
  resetCodeKey: number
  onSubmit: (digits: string) => void
  onResend: () => void
  onCancel: () => void
  onEdit: () => void
}

type OtpCodeFormProps = Pick<
  EmailOtpDialogProps,
  | 'open'
  | 'isBusy'
  | 'isVerifying'
  | 'blockedSeconds'
  | 'cooldownSeconds'
  | 'canResend'
  | 'invalid'
  | 'focusRequestKey'
  | 'onSubmit'
  | 'onResend'
  | 'onEdit'
>

const OTP_SLOT_KEYS = [
  'otp-digit-1',
  'otp-digit-2',
  'otp-digit-3',
  'otp-digit-4',
  'otp-digit-5',
  'otp-digit-6',
] as const

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return (
    String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0')
  )
}

function OtpCodeForm({
  open,
  isBusy,
  isVerifying,
  blockedSeconds,
  cooldownSeconds,
  canResend,
  invalid,
  focusRequestKey,
  onSubmit,
  onResend,
  onEdit,
}: Readonly<OtpCodeFormProps>) {
  const [digits, setDigits] = useState<string[]>(() =>
    Array.from({ length: 6 }, () => ''),
  )
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const isComplete = digits.every(Boolean)

  useEffect(() => {
    if (open) inputRefs.current[0]?.focus()
  }, [focusRequestKey, open])

  const updateDigits = (index: number, rawValue: string) => {
    const entered = rawValue.replace(/\D/g, '')
    const next = [...digits]
    if (!entered) {
      next[index] = ''
      setDigits(next)
      onEdit()
      return
    }

    const available = entered.slice(0, 6 - index)
    for (let offset = 0; offset < available.length; offset += 1) {
      next[index + offset] = available[offset]
    }
    setDigits(next)
    onEdit()
    inputRefs.current[Math.min(index + available.length, 5)]?.focus()
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    const pasted = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6)
    if (!pasted) return

    setDigits(Array.from({ length: 6 }, (_, index) => pasted[index] ?? ''))
    onEdit()
    inputRefs.current[Math.min(pasted.length, 5)]?.focus()
  }

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      inputRefs.current[index - 1]?.focus()
    }
    if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault()
      inputRefs.current[index + 1]?.focus()
    }
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault()
      const next = [...digits]
      next[index - 1] = ''
      setDigits(next)
      onEdit()
      inputRefs.current[index - 1]?.focus()
    }
  }

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isComplete || isBusy || blockedSeconds > 0) return
    onSubmit(digits.join(''))
  }

  let resendContent: ReactNode
  if (blockedSeconds > 0) {
    resendContent = (
      <output className="block">
        Too many attempts. Try again in {formatTime(blockedSeconds)}.
      </output>
    )
  } else if (cooldownSeconds > 0) {
    resendContent = (
      <p aria-live="polite">Resend OTP in {formatTime(cooldownSeconds)}</p>
    )
  } else {
    resendContent = (
      <Button
        type="button"
        variant="link"
        className="h-auto p-0 text-sm"
        disabled={!canResend || isBusy}
        onClick={onResend}
      >
        {isBusy && !isVerifying ? 'Sending...' : 'Resend OTP'}
      </Button>
    )
  }

  return (
    <form onSubmit={submit} className="mt-4">
      <fieldset
        aria-label="6-digit verification code"
        className="mx-auto my-0 flex w-full max-w-60 min-w-0 border-0 p-0"
      >
        {digits.map((digit, index) => (
          <input
            key={OTP_SLOT_KEYS[index]}
            ref={(element) => {
              inputRefs.current[index] = element
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={'Digit ' + (index + 1) + ' of 6'}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'email-otp-error' : undefined}
            maxLength={index === 0 ? 6 : 1}
            value={digit}
            disabled={isBusy || blockedSeconds > 0}
            onChange={(event) => updateDigits(index, event.target.value)}
            onPaste={handlePaste}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={
              'h-10 min-w-0 flex-1 border-y border-l bg-input text-center text-base text-foreground outline-none first:rounded-l-lg last:rounded-r-lg last:border-r focus-visible:z-10 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring-primary disabled:cursor-not-allowed disabled:opacity-60 ' +
              (invalid
                ? 'border-destructive-border focus-visible:border-destructive-border focus-visible:ring-ring-error'
                : 'border-border')
            }
          />
        ))}
      </fieldset>
      {invalid && (
        <p id="email-otp-error" role="alert" className="sr-only">
          That code didn’t work. Double-check it and try again.
        </p>
      )}

      <div className="mt-3 min-h-6 text-center text-sm text-muted-foreground">
        {resendContent}
      </div>

      <Button
        type="submit"
        variant="primary"
        disabled={!isComplete || isBusy || blockedSeconds > 0}
        aria-busy={isBusy}
        className="mt-4 h-11 w-full"
      >
        {isVerifying ? 'Verifying...' : 'Submit OTP'}
      </Button>
    </form>
  )
}

export function EmailOtpDialog({
  open,
  returnFocusRef,
  maskedEmail,
  isBusy,
  isVerifying,
  blockedSeconds,
  cooldownSeconds,
  canResend,
  invalid,
  focusRequestKey,
  resetCodeKey,
  onSubmit,
  onResend,
  onCancel,
  onEdit,
}: Readonly<EmailOtpDialogProps>) {
  return (
    <Dialog
      open={open}
      modal
      disablePointerDismissal
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel()
      }}
    >
      <DialogContent
        size="default"
        finalFocus={returnFocusRef}
        className="rounded-lg bg-card text-card-foreground"
        aria-describedby="email-otp-description"
      >
        <div className="relative px-6 pb-4 pt-8 sm:px-8">
          <Button
            type="button"
            variant="tertiary"
            size="icon-small"
            aria-label="Close verification dialog"
            className="absolute right-3 top-3 text-muted-foreground"
            onClick={onCancel}
          >
            <X aria-hidden="true" size={16} />
          </Button>

          <DialogHeader showCloseButton={false} className="gap-4 p-0">
            <div className="flex w-full flex-col items-center gap-4 text-center">
              <div
                aria-hidden="true"
                className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <Mail size={24} strokeWidth={1.8} />
              </div>
              <DialogTitle className="text-lg font-semibold">
                Input Verification Code
              </DialogTitle>
              <DialogDescription
                id="email-otp-description"
                className="mx-auto max-w-[24rem] text-sm"
              >
                Please enter the 6-digit code sent to
                <br />
                <span className="font-medium text-foreground">
                  {maskedEmail}
                </span>
              </DialogDescription>
            </div>
          </DialogHeader>

          {open && (
            <OtpCodeForm
              key={resetCodeKey}
              open={open}
              isBusy={isBusy}
              isVerifying={isVerifying}
              blockedSeconds={blockedSeconds}
              cooldownSeconds={cooldownSeconds}
              canResend={canResend}
              invalid={invalid}
              focusRequestKey={focusRequestKey}
              onSubmit={onSubmit}
              onResend={onResend}
              onEdit={onEdit}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

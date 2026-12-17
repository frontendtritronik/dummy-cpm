import { RefreshCw, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

interface SessionValidationStateProps {
  status: 'loading' | 'error'
  onRetry: () => void
}

export function SessionValidationState({
  status,
  onRetry,
}: Readonly<SessionValidationStateProps>) {
  const { t } = useTranslation()

  if (status === 'loading') {
    return (
      <output
        aria-busy="true"
        aria-label={t('shell.sessionRecovery.loadingLabel')}
        className="mx-auto my-8 flex w-full max-w-[28rem] flex-col gap-3"
      >
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-9 w-40" />
      </output>
    )
  }

  return (
    <section
      role="alert"
      className="border-error-border bg-card mx-auto my-8 flex w-full max-w-[28rem] flex-col items-center gap-4 rounded-xl border p-6 text-center shadow-xs"
    >
      <div className="bg-error text-error-foreground border-error-border flex size-12 items-center justify-center rounded-full border">
        <ShieldAlert className="size-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-foreground text-lg font-semibold">
          {t('shell.sessionRecovery.errorTitle')}
        </h2>
        <p className="text-muted-foreground text-sm">
          {t('shell.sessionRecovery.errorDescription')}
        </p>
      </div>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RefreshCw className="size-4" />
        <span>{t('shell.sessionRecovery.retry')}</span>
      </Button>
    </section>
  )
}

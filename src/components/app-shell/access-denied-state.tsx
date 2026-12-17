import { Link } from '@tanstack/react-router'
import { LockIcon, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export interface AccessDeniedStateProps {
  variant?: 'default' | 'restricted'
  title?: string
  description?: string
  actionLabel?: string
  actionTo?:
    '/' | '/users' | '/roles' | '/monitoring/jobs' | '/monitoring/instances'
}

export function AccessDeniedState({
  variant = 'default',
  title,
  description,
  actionLabel,
  actionTo = '/',
}: Readonly<AccessDeniedStateProps> = {}) {
  const { t } = useTranslation()

  if (variant === 'restricted') {
    return (
      <section
        role="alert"
        data-slot="access-denied-restricted"
        className="border-border bg-background flex w-full flex-col items-center justify-center rounded-xl border px-6 py-12 text-center"
      >
        <Empty className="w-full max-w-md">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LockIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {title ?? t('shell.accessDenied.restrictedTitle')}
            </EmptyTitle>
            <EmptyDescription>
              {description ?? t('shell.accessDenied.restrictedDescription')}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to={actionTo} />}
            >
              {actionLabel ?? t('shell.accessDenied.backToDashboard')}
            </Button>
          </EmptyContent>
        </Empty>
      </section>
    )
  }

  return (
    <section
      role="alert"
      className="border-border bg-card mx-auto my-8 flex w-full max-w-[28rem] flex-col items-center gap-4 rounded-xl border p-6 text-center shadow-xs"
    >
      <div className="bg-error text-error-foreground border-error-border flex size-12 items-center justify-center rounded-full border">
        <ShieldAlert className="size-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-foreground text-lg font-semibold">
          {title ?? t('shell.accessDenied.title')}
        </h2>
        <p className="text-muted-foreground text-sm">
          {description ?? t('shell.accessDenied.description')}
        </p>
      </div>
      <Button
        variant="outline"
        nativeButton={false}
        render={<Link to={actionTo} />}
      >
        {actionLabel ?? t('shell.accessDenied.backHome')}
      </Button>
    </section>
  )
}

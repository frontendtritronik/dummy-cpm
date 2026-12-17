import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

export const Route = createFileRoute('/_protected/')({
  component: ProtectedHomePage,
})

function ProtectedHomePage() {
  const { t } = useTranslation()

  return (
    <section className="space-y-2">
      <h1 className="text-foreground text-xl font-semibold tracking-tight">
        {t('shell.home.title')}
      </h1>
      <p className="text-muted-foreground text-sm">
        {t('shell.home.description')}
      </p>
    </section>
  )
}

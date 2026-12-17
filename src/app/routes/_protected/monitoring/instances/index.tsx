import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { InstancesPage, instancesSearchSchema } from '@/features/instances'

export const Route = createFileRoute('/_protected/monitoring/instances/')({
  validateSearch: instancesSearchSchema,
  component: InstancesRoutePage,
})

function InstancesRoutePage() {
  const canReadMonitoring = useCan('monitoring.read')
  const router = useRouter()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [historySyncKey, setHistorySyncKey] = useState(0)

  useEffect(() => {
    return router.history.subscribe(({ action }) => {
      if (
        action.type === 'BACK' ||
        action.type === 'FORWARD' ||
        action.type === 'GO'
      ) {
        setHistorySyncKey((prev) => prev + 1)
      }
    })
  }, [router])

  if (!canReadMonitoring) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }

  return (
    <InstancesPage
      search={search}
      searchSyncKey={historySyncKey}
      onSearchChange={(updater, options) => {
        void navigate({
          search: (prev) => updater(prev),
          replace: options?.replace ?? false,
        })
      }}
    />
  )
}

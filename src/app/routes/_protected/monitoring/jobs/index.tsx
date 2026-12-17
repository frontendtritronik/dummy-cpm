import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import { JobsPage, jobsRouteValidateSearch } from '@/features/jobs'

export const Route = createFileRoute('/_protected/monitoring/jobs/')({
  validateSearch: jobsRouteValidateSearch,
  component: JobsRoutePage,
})

function JobsRoutePage() {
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
    <JobsPage
      search={search}
      searchSyncKey={historySyncKey}
      onSearchChange={(updater, options) => {
        void navigate({
          search: (prev) => updater(prev),
          replace: options?.replace ?? false,
        })
      }}
      onViewInstances={(job) => {
        void navigate({
          to: '/monitoring/instances',
          search: {
            page: 1,
            jobNameContains: job.jobName,
            q: undefined,
          },
        })
      }}
      onViewDetail={(job) => {
        void navigate({
          to: '/monitoring/jobs/$jobId',
          params: { jobId: job.jobId },
          search: {
            page: search.page,
            pageSize: search.pageSize,
            q: search.q,
            ownerNameContains: search.ownerNameContains,
            scheduleStatus: search.scheduleStatus,
            nextRunAtStart: search.nextRunAtStart,
            nextRunAtEnd: search.nextRunAtEnd,
            sort: search.sort,
          },
        })
      }}
    />
  )
}

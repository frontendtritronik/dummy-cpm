import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'
import { AccessDeniedState } from '@/components/app-shell'
import { useCan } from '@/features/auth'
import {
  JobDetailPage,
  jobDetailRouteValidateSearch,
  jobsRouteValidateSearch,
  toJobsReturnSearchParams,
} from '@/features/jobs'

export const Route = createFileRoute('/_protected/monitoring/jobs/$jobId')({
  validateSearch: jobDetailRouteValidateSearch,
  component: JobDetailRoutePage,
})

function JobDetailRoutePage() {
  const canReadMonitoring = useCan('monitoring.read')
  const { jobId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleBackToJobList = useCallback(() => {
    void navigate({
      to: '/monitoring/jobs',
      search: jobsRouteValidateSearch(toJobsReturnSearchParams(search) ?? {}),
    })
  }, [navigate, search])

  if (!canReadMonitoring) {
    return <AccessDeniedState variant="restricted" actionTo="/" />
  }

  return <JobDetailPage jobId={jobId} onBackToJobList={handleBackToJobList} />
}

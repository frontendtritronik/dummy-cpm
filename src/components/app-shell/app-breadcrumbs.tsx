import { Fragment } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { resolveBreadcrumbs, type BreadcrumbSegment } from '@/app/navigation'
import { useAuthSession } from '@/features/auth'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'

interface AppBreadcrumbsProps {
  detailLabel?: string
}

function getSegmentLabel(
  segment: BreadcrumbSegment,
  t: (key: string) => string,
): string {
  if (segment.label) return segment.label
  if (segment.labelKey) return t(segment.labelKey)
  return ''
}

const JOB_LIST_RETURN_SEARCH_KEYS = [
  'page',
  'pageSize',
  'q',
  'ownerNameContains',
  'scheduleStatus',
  'nextRunAtStart',
  'nextRunAtEnd',
  'sort',
] as const

function resolveMonitoringJobsReturnSearch(
  pathname: string,
  search: unknown,
): Record<string, unknown> | undefined {
  if (!pathname.startsWith('/monitoring/jobs/')) return undefined
  if (!search || typeof search !== 'object' || Array.isArray(search)) {
    return undefined
  }

  const record = search as Record<string, unknown>
  const extracted: Record<string, unknown> = {}
  for (const key of JOB_LIST_RETURN_SEARCH_KEYS) {
    const value = record[key]
    if (value !== undefined) {
      extracted[key] = value
    }
  }

  return Object.keys(extracted).length > 0 ? extracted : undefined
}

function renderBreadcrumbEntry(
  segment: BreadcrumbSegment,
  t: (key: string) => string,
  monitoringJobsReturnSearch?: Record<string, unknown>,
) {
  const label = getSegmentLabel(segment, t)

  if (segment.isCurrent) {
    return (
      <BreadcrumbPage className="text-foreground max-w-44 truncate sm:max-w-none">
        {label}
      </BreadcrumbPage>
    )
  }

  if (segment.to) {
    const linkSearch =
      segment.to === '/monitoring/jobs' ? monitoringJobsReturnSearch : undefined
    return (
      <BreadcrumbLink
        render={<Link to={segment.to} search={linkSearch} />}
        className="max-w-32 truncate sm:max-w-none"
      >
        {label}
      </BreadcrumbLink>
    )
  }

  return (
    <span className="text-muted-foreground max-w-36 truncate sm:max-w-none">
      {label}
    </span>
  )
}

export function AppBreadcrumbs({ detailLabel }: Readonly<AppBreadcrumbsProps>) {
  const { t } = useTranslation()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const locationSearch = useRouterState({
    select: (state) => state.location.search,
  })
  const featureGrants = useAuthSession((state) => state.featureGrants)

  const monitoringJobsReturnSearch = resolveMonitoringJobsReturnSearch(
    pathname,
    locationSearch,
  )

  const segments = resolveBreadcrumbs(pathname, {
    activeBackendCodes: featureGrants,
    detailLabel,
  })

  const hasCollapsibleMiddle = segments.length > 2
  const firstSegment = segments[0]
  const middleSegments = hasCollapsibleMiddle ? segments.slice(1, -1) : []
  const lastSegment = segments.at(-1)

  return (
    <Breadcrumb
      aria-label={t('shell.breadcrumb.ariaLabel')}
      className="min-w-0"
    >
      <BreadcrumbList className="flex-nowrap">
        {firstSegment && (
          <BreadcrumbItem className="shrink-0">
            {renderBreadcrumbEntry(firstSegment, t, monitoringJobsReturnSearch)}
          </BreadcrumbItem>
        )}

        {hasCollapsibleMiddle && (
          <>
            <BreadcrumbSeparator className="sm:hidden" />
            <BreadcrumbItem className="sm:hidden">
              <BreadcrumbEllipsis
                aria-label={t('shell.breadcrumb.morePages')}
                className="relative"
              />
            </BreadcrumbItem>
            {middleSegments.map((segment) => (
              <Fragment key={segment.id}>
                <BreadcrumbSeparator className="hidden sm:inline-flex" />
                <BreadcrumbItem className="hidden sm:inline-flex">
                  {renderBreadcrumbEntry(
                    segment,
                    t,
                    monitoringJobsReturnSearch,
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </>
        )}

        {segments.length > 1 && lastSegment && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              {renderBreadcrumbEntry(
                lastSegment,
                t,
                monitoringJobsReturnSearch,
              )}
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

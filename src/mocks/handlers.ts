import type { RequestHandler } from 'msw'
import { HttpResponse, http } from 'msw/http'
import type { MswFeatureId } from '@/app/env'
import { authHandlers } from '@/features/auth/mocks/auth.handlers'
import { monitoringInstancesHandlers } from '@/features/instances/mocks/instances.handlers'
import { monitoringJobsHandlers } from '@/features/jobs/mocks/jobs.handlers'
import { roleHandlers } from '@/features/roles/mocks/roles.handlers'
import { userHandlers } from '@/features/users/mocks/users.handlers'
import { baselineResponse } from './fixtures'

const baselineHandler = http.get('*/__mocks__/baseline', () =>
  HttpResponse.json(baselineResponse),
)

export const featureHandlerRegistry: Record<
  MswFeatureId,
  readonly RequestHandler[]
> = {
  auth: authHandlers,
  roles: roleHandlers,
  users: userHandlers,
  jobs: monitoringJobsHandlers,
  instances: monitoringInstancesHandlers,
}

export function selectBrowserHandlers(
  features: readonly MswFeatureId[],
): RequestHandler[] {
  const selected: RequestHandler[] = [baselineHandler]
  const seen = new Set<MswFeatureId>()

  for (const feature of features) {
    if (seen.has(feature)) continue
    seen.add(feature)
    selected.push(...featureHandlerRegistry[feature])
  }

  return selected
}

export const handlers: RequestHandler[] = [
  baselineHandler,
  ...authHandlers,
  ...roleHandlers,
  ...userHandlers,
  ...monitoringJobsHandlers,
  ...monitoringInstancesHandlers,
]

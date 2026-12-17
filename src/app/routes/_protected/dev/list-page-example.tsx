import { createFileRoute, notFound } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { z } from 'zod'

import {
  createListSearchSchema,
  createMultiEnumSearchSchema,
  optionalBooleanFlagSearchSchema,
} from '@/components/list-page'

const exampleSearchSchema = createListSearchSchema({
  pageSizeOptions: [10, 25, 50],
  defaultPageSize: 10,
  sortableFields: ['fullName', 'username', 'role', 'status', 'lastLoginAt'],
  filtersSchema: {
    roles: createMultiEnumSearchSchema(['Administrator', 'Analyst', 'Viewer']),
    loginMethods: createMultiEnumSearchSchema(['LDAP', 'LOCAL']),
    activeOnly: optionalBooleanFlagSearchSchema,
    simulation: z
      .enum(['normal', 'slow', 'empty', 'error'])
      .optional()
      .catch(undefined),
  },
})

const DevListPageExample = import.meta.env.DEV
  ? lazy(() =>
      import('@/features/list-page-example').then((module) => ({
        default: module.ListPageExamplePage,
      })),
    )
  : () => null

export const Route = createFileRoute('/_protected/dev/list-page-example')({
  validateSearch: (search) => exampleSearchSchema.parse(search),
  beforeLoad: () => {
    if (!import.meta.env.DEV) {
      throw notFound()
    }
  },
  component: DevListPageExampleRoute,
})

function DevListPageExampleRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  if (!import.meta.env.DEV) {
    return null
  }

  return (
    <Suspense
      fallback={
        <div className="text-muted-foreground p-6 text-sm">
          Loading list-page example...
        </div>
      }
    >
      <DevListPageExample
        search={search}
        onSearchChange={(updater, options) => {
          void navigate({
            search: (prev) => updater(prev),
            replace: options?.replace ?? false,
          })
        }}
      />
    </Suspense>
  )
}

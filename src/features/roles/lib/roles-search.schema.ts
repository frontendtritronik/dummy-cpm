import { z } from 'zod'
import { DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tanstack-table'
import type { RolesRouteSearchState } from '../pages/roles-page'

const allowedPageSizes = new Set<number>(DEFAULT_DATA_TABLE_PAGE_SIZE_OPTIONS)

export const rolesSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((value) => allowedPageSizes.has(value))
    .catch(10),
  q: z
    .unknown()
    .transform((value) => {
      if (typeof value !== 'string') return undefined
      const trimmed = value.trim()
      return trimmed.length > 0 ? trimmed : undefined
    })
    .optional()
    .catch(undefined),
  status: z
    .unknown()
    .transform((value) => {
      if (typeof value !== 'string') return undefined
      const normalized = value.trim().toUpperCase()
      return normalized === 'ACTIVE' || normalized === 'INACTIVE'
        ? normalized
        : undefined
    })
    .optional()
    .catch(undefined),
})

export const rolesRouteValidateSearch = {
  types: {
    input: {} as Partial<RolesRouteSearchState>,
    output: {} as RolesRouteSearchState,
  },
  parse: (search: unknown): RolesRouteSearchState =>
    rolesSearchSchema.parse(search),
}

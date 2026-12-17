import { z } from 'zod'
import {
  formatSortParamValue,
  parseSortParamValue,
} from '@/components/list-page'
import type { UsersRouteSearchState } from '../pages/users-page'
import { USER_SORTABLE_FIELDS } from '../types/domain.type'

const allowedPageSizes = new Set<number>([10, 25, 50])

export const usersSearchSchema = z.object({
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
  role: z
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
      return normalized.length > 0 ? normalized : undefined
    })
    .optional()
    .catch(undefined),
  sort: z
    .unknown()
    .transform((value) => {
      if (typeof value !== 'string') return undefined
      const parsed = parseSortParamValue(value.trim(), USER_SORTABLE_FIELDS)
      return parsed ? formatSortParamValue(parsed) : undefined
    })
    .optional()
    .catch(undefined),
})

export const usersRouteValidateSearch = {
  types: {
    input: {} as Partial<UsersRouteSearchState>,
    output: {} as UsersRouteSearchState,
  },
  parse: (search: unknown): UsersRouteSearchState =>
    usersSearchSchema.parse(search),
}

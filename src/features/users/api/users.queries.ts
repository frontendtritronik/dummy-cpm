import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { rolesKeys } from '@/features/roles'
import type { UserListItemDTO, UserListResponseDTO } from '../types/api.type'
import type {
  CreateUserInput,
  DeleteUserInput,
  UpdateUserInput,
  UserListQueryParams,
  UserSummary,
} from '../types/domain.type'
import {
  parsePositiveRoleId,
  toCreatedUserModel,
  toCreateUserRequestDto,
  toDeleteUserResultModel,
  toToggleUserStatusResultModel,
  toUpdatedUserModel,
  toUpdateUserRequestDto,
  toUserDetailModel,
  toUserFilterOptionsModel,
  toUserListModel,
  toUserRoleAccessModel,
  toUserSummaryItem,
} from './users.adapter'
import {
  createUser,
  deleteUser,
  fetchUserDetail,
  fetchUserFilters,
  fetchUserRoleAccess,
  fetchUsersList,
  toggleUserStatus,
  updateUser,
} from './users.api'

export const usersKeys = {
  all: ['users'] as const,
  lists: () => [...usersKeys.all, 'list'] as const,
  list: (params: UserListQueryParams) =>
    [...usersKeys.all, 'list', params] as const,
  filters: () => [...usersKeys.all, 'filters'] as const,
  detail: (userId: string) => [...usersKeys.all, 'detail', userId] as const,
  roleAccess: (userId: string) =>
    [...usersKeys.all, 'role-access', userId] as const,
  summaryLookup: (userId: string) =>
    [...usersKeys.all, 'summary-lookup', userId] as const,
}

const MAX_SUMMARY_LOOKUP_PAGES = 20

function toOptionalUserSummaryModel(
  dto: UserListItemDTO | null,
): UserSummary | null {
  return dto ? toUserSummaryItem(dto) : null
}

function hasMatchingUserId(
  item: UserListItemDTO | undefined,
  targetId: string,
): boolean {
  const rawId = item?.id
  return (
    rawId !== undefined && rawId !== null && String(rawId).trim() === targetId
  )
}

/**
 * Reads cached user list pages and returns the newest non-invalidated valid
 * row summary for `userId` without replacing missing fields with empty defaults.
 */
export function findUserSummaryInListCache(
  queryClient: QueryClient,
  userId: string,
): UserSummary | null {
  const normalizedId = userId.trim()
  if (!normalizedId) return null

  const candidates = queryClient
    .getQueryCache()
    .findAll({ queryKey: usersKeys.lists() })
    .filter((query) => {
      const { state } = query
      return (
        state.status === 'success' &&
        !state.isInvalidated &&
        state.dataUpdatedAt > 0
      )
    })
    .reverse()
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)

  for (const query of candidates) {
    const dto = query.state.data as UserListResponseDTO | undefined
    const content = dto?.data?.content
    if (!Array.isArray(content)) continue
    for (const item of content) {
      if (!hasMatchingUserId(item, normalizedId)) continue
      try {
        return toUserSummaryItem(item)
      } catch {
        break
      }
    }
  }

  return null
}

async function fetchMatchingUserSummaryItem(
  userId: string,
  username: string | null | undefined,
  signal?: AbortSignal,
): Promise<UserListItemDTO | null> {
  const trimmedId = userId.trim()
  if (!trimmedId) return null

  const normalizedSearch = username?.trim()
  if (normalizedSearch) {
    const searched = await fetchUsersList(
      { page: 1, pageSize: 50, q: normalizedSearch },
      signal,
    )
    const searchContent = searched?.data?.content
    if (Array.isArray(searchContent)) {
      const matched = searchContent.find((item) =>
        hasMatchingUserId(item, trimmedId),
      )
      if (matched) return matched
    }
  }

  for (let page = 1; page <= MAX_SUMMARY_LOOKUP_PAGES; page += 1) {
    const response = await fetchUsersList({ page, pageSize: 50 }, signal)
    const content = response?.data?.content
    if (!Array.isArray(content)) {
      throw new TypeError('Invalid user list response while resolving user')
    }
    const matched = content.find((item) => hasMatchingUserId(item, trimmedId))
    if (matched) return matched

    const totalPages = response.data.pageMeta?.totalPages
    if (
      content.length === 0 ||
      (typeof totalPages === 'number' && page >= totalPages)
    ) {
      break
    }
  }

  return null
}

export function useUsersListQuery(params: UserListQueryParams) {
  return useQuery({
    queryKey: usersKeys.list(params),
    queryFn: ({ signal }) => fetchUsersList(params, signal),
    placeholderData: keepPreviousData,
    select: (dto) => toUserListModel(dto, params.page, params.pageSize),
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useUserFiltersQuery() {
  return useQuery({
    queryKey: usersKeys.filters(),
    queryFn: ({ signal }) => fetchUserFilters(signal),
    select: toUserFilterOptionsModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useUserDetailQuery(
  userId: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: usersKeys.detail(userId ?? ''),
    queryFn: ({ signal }) => fetchUserDetail(userId!, signal),
    enabled: Boolean(userId) && (options?.enabled ?? true),
    select: toUserDetailModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useUserRoleAccessQuery(
  userId: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: usersKeys.roleAccess(userId ?? ''),
    queryFn: ({ signal }) => fetchUserRoleAccess(userId!, signal),
    enabled: Boolean(userId) && (options?.enabled ?? true),
    select: toUserRoleAccessModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useUserSummaryLookupQuery(
  userId: string | null,
  username: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const normalizedId = userId?.trim() ?? ''
  return useQuery({
    queryKey: usersKeys.summaryLookup(normalizedId),
    queryFn: ({ signal }) =>
      fetchMatchingUserSummaryItem(normalizedId, username, signal),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    select: toOptionalUserSummaryModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

function tryNormalizeRoleId(
  rawRoleId: string | null | undefined,
): string | null {
  if (!rawRoleId) return null
  try {
    return String(parsePositiveRoleId(rawRoleId))
  } catch {
    return null
  }
}

function collectAffectedRoleInvalidations(
  queryClient: ReturnType<typeof useQueryClient>,
  roleIds: readonly (string | null | undefined)[],
) {
  const uniqueRoleIds = new Set<string>()
  for (const candidate of roleIds) {
    const normalized = tryNormalizeRoleId(candidate)
    if (normalized) {
      uniqueRoleIds.add(normalized)
    }
  }

  const invalidations = [
    queryClient.invalidateQueries({ queryKey: rolesKeys.lists() }),
  ]
  for (const roleId of uniqueRoleIds) {
    invalidations.push(
      queryClient.invalidateQueries({ queryKey: rolesKeys.detail(roleId) }),
      queryClient.invalidateQueries({
        queryKey: rolesKeys.assignedUsersForRole(roleId),
      }),
    )
  }
  return invalidations
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreateUserInput) =>
      toCreatedUserModel(await createUser(toCreateUserRequestDto(input))),
    retry: false,
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, variables) => {
      const canonicalRoleId = String(parsePositiveRoleId(variables.roleId))

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: usersKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: usersKeys.filters() }),
        ...collectAffectedRoleInvalidations(queryClient, [canonicalRoleId]),
      ])
    },
  })
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: UpdateUserInput) =>
      toUpdatedUserModel(
        await updateUser(input.userId, toUpdateUserRequestDto(input)),
      ),
    retry: false,
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, variables) => {
      const canonicalRoleId = String(parsePositiveRoleId(variables.roleId))

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: usersKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: usersKeys.filters() }),
        queryClient.invalidateQueries({
          queryKey: usersKeys.detail(variables.userId),
        }),
        queryClient.invalidateQueries({
          queryKey: usersKeys.roleAccess(variables.userId),
        }),
        queryClient.invalidateQueries({
          queryKey: usersKeys.summaryLookup(variables.userId),
        }),
        ...collectAffectedRoleInvalidations(queryClient, [
          canonicalRoleId,
          variables.previousRoleId,
        ]),
      ])
    },
  })
}

export function useToggleUserStatusMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (userId: string) =>
      toToggleUserStatusResultModel(userId, await toggleUserStatus(userId)),
    retry: false,
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, userId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: usersKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: usersKeys.filters() }),
        queryClient.invalidateQueries({
          queryKey: usersKeys.detail(userId),
        }),
        queryClient.invalidateQueries({
          queryKey: usersKeys.summaryLookup(userId),
        }),
      ])
    },
  })
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId }: DeleteUserInput) =>
      toDeleteUserResultModel(userId, await deleteUser(userId)),
    retry: false,
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, variables) => {
      const { userId, roleId } = variables
      await Promise.all([
        queryClient.cancelQueries({ queryKey: usersKeys.detail(userId) }),
        queryClient.cancelQueries({ queryKey: usersKeys.roleAccess(userId) }),
        queryClient.cancelQueries({
          queryKey: usersKeys.summaryLookup(userId),
        }),
      ])
      queryClient.removeQueries({ queryKey: usersKeys.detail(userId) })
      queryClient.removeQueries({ queryKey: usersKeys.roleAccess(userId) })
      queryClient.removeQueries({ queryKey: usersKeys.summaryLookup(userId) })

      const canonicalRoleId = tryNormalizeRoleId(roleId)
      const roleInvalidations = canonicalRoleId
        ? collectAffectedRoleInvalidations(queryClient, [canonicalRoleId])
        : [queryClient.invalidateQueries({ queryKey: rolesKeys.all })]

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: usersKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: usersKeys.filters() }),
        ...roleInvalidations,
      ])
    },
  })
}

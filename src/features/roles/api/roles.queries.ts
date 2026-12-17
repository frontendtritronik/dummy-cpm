import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { trimToUndefined } from '@/lib/utils'
import type {
  CreateRoleInput,
  RoleAssignedUsersQueryParams,
  RoleListQueryParams,
  RoleLookupQueryParams,
  UpdateRoleInput,
} from '../types/domain.type'
import {
  toCreateRoleRequestDto,
  toDeleteRoleResultModel,
  toGroupedFeatureCategories,
  toRoleAssignedUsersModel,
  toRoleDetailModel,
  toRoleEditFeaturesModel,
  toRoleFilterOptionsModel,
  toRoleListModel,
  toRoleLookupModel,
  toRoleMutationDetailModel,
  toRolePrivilegesMatrix,
  toUpdateRoleRequestDto,
} from './roles.adapter'
import {
  createRole,
  deleteRole,
  fetchGroupedFeatures,
  fetchRoleAssignedUsers,
  fetchRoleDetail,
  fetchRoleFeatures,
  fetchRoleFilters,
  fetchRolesList,
  updateRole,
} from './roles.api'

export const rolesKeys = {
  all: ['roles'] as const,
  lists: () => [...rolesKeys.all, 'list'] as const,
  list: (params: RoleListQueryParams) =>
    [...rolesKeys.all, 'list', params] as const,
  lookups: () => [...rolesKeys.all, 'lookup'] as const,
  lookup: (params: RoleLookupQueryParams) =>
    [
      ...rolesKeys.all,
      'lookup',
      {
        page: params.page,
        pageSize: params.pageSize,
        q: trimToUndefined(params.q),
      },
    ] as const,
  filters: () => [...rolesKeys.all, 'filters'] as const,
  groupedFeatures: () => [...rolesKeys.all, 'grouped-features'] as const,
  detail: (roleId: string) => [...rolesKeys.all, 'detail', roleId] as const,
  roleFeatures: (roleId: string) =>
    [...rolesKeys.all, 'role-features', roleId] as const,
  assignedUsers: (params: RoleAssignedUsersQueryParams) =>
    [...rolesKeys.all, 'users', params] as const,
  assignedUsersForRole: (roleId: string) =>
    [...rolesKeys.all, 'users', { roleId }] as const,
}

export function useRolesListQuery(params: RoleListQueryParams) {
  return useQuery({
    queryKey: rolesKeys.list(params),
    queryFn: ({ signal }) => fetchRolesList(params, signal),
    placeholderData: keepPreviousData,
    select: (dto) => toRoleListModel(dto, params.page, params.pageSize),
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleLookupQuery(
  params: RoleLookupQueryParams,
  options?: { enabled?: boolean },
) {
  const normalizedParams: RoleLookupQueryParams = {
    page: Math.max(1, Math.trunc(params.page)),
    pageSize: Math.max(1, Math.trunc(params.pageSize)),
    q: trimToUndefined(params.q),
  }

  return useQuery({
    queryKey: rolesKeys.lookup(normalizedParams),
    queryFn: ({ signal }) => fetchRolesList(normalizedParams, signal),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    select: toRoleLookupModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleFiltersQuery() {
  return useQuery({
    queryKey: rolesKeys.filters(),
    queryFn: ({ signal }) => fetchRoleFilters(signal),
    select: toRoleFilterOptionsModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleDetailQuery(roleId: string | null) {
  return useQuery({
    queryKey: rolesKeys.detail(roleId ?? ''),
    queryFn: ({ signal }) => fetchRoleDetail(roleId!, signal),
    enabled: Boolean(roleId),
    select: toRoleDetailModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleFeaturesQuery(roleId: string | null) {
  return useQuery({
    queryKey: rolesKeys.roleFeatures(roleId ?? ''),
    queryFn: ({ signal }) => fetchRoleFeatures(roleId!, signal),
    enabled: Boolean(roleId),
    select: toRolePrivilegesMatrix,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleAssignedUsersQuery(
  params: RoleAssignedUsersQueryParams | null,
) {
  return useQuery({
    queryKey: rolesKeys.assignedUsers(
      params ?? { roleId: '', page: 1, pageSize: 10 },
    ),
    queryFn: ({ signal }) => fetchRoleAssignedUsers(params!, signal),
    enabled: Boolean(params?.roleId),
    placeholderData: keepPreviousData,
    select: (dto) =>
      toRoleAssignedUsersModel(dto, params?.page ?? 1, params?.pageSize ?? 10),
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useGroupedFeaturesQuery() {
  return useQuery({
    queryKey: rolesKeys.groupedFeatures(),
    queryFn: ({ signal }) => fetchGroupedFeatures(signal),
    select: toGroupedFeatureCategories,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useRoleEditFeaturesQuery(roleId: string | null) {
  return useQuery({
    queryKey: rolesKeys.roleFeatures(roleId ?? ''),
    queryFn: ({ signal }) => fetchRoleFeatures(roleId!, signal),
    enabled: Boolean(roleId),
    select: toRoleEditFeaturesModel,
    meta: {
      suppressErrorToast: true,
    },
  })
}

export function useCreateRoleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreateRoleInput) =>
      toRoleMutationDetailModel(
        await createRole(toCreateRoleRequestDto(input)),
      ),
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rolesKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: rolesKeys.lookups() }),
      ])
    },
  })
}

export function useUpdateRoleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: UpdateRoleInput) =>
      toRoleMutationDetailModel(
        await updateRole(input.roleId, toUpdateRoleRequestDto(input)),
      ),
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rolesKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: rolesKeys.lookups() }),
        queryClient.invalidateQueries({
          queryKey: rolesKeys.detail(variables.roleId),
        }),
        queryClient.invalidateQueries({
          queryKey: rolesKeys.roleFeatures(variables.roleId),
        }),
      ])
    },
  })
}

export function useDeleteRoleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (roleId: string) =>
      toDeleteRoleResultModel(await deleteRole(roleId)),
    meta: {
      suppressErrorToast: true,
    },
    onSuccess: async (_data, roleId) => {
      queryClient.removeQueries({ queryKey: rolesKeys.detail(roleId) })
      queryClient.removeQueries({ queryKey: rolesKeys.roleFeatures(roleId) })
      queryClient.removeQueries({
        predicate: (query) => {
          const [root, scope, params] = query.queryKey
          return (
            root === rolesKeys.all[0] &&
            scope === 'users' &&
            typeof params === 'object' &&
            params !== null &&
            'roleId' in params &&
            (params as { roleId?: unknown }).roleId === roleId
          )
        },
      })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rolesKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: rolesKeys.lookups() }),
      ])
    },
  })
}

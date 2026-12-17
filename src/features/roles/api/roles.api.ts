import { apiClient } from '@/lib/axios'
import type {
  GroupedFeaturesResponseDTO,
  RoleAssignedUsersQueryParamsDTO,
  RoleAssignedUsersResponseDTO,
  RoleDeleteResponseDTO,
  RoleDetailResponseDTO,
  RoleFeaturesResponseDTO,
  RoleFiltersResponseDTO,
  RoleListQueryParamsDTO,
  RoleListResponseDTO,
  RoleMutationRequestDTO,
} from '../types/api.type'
import type {
  RoleAssignedUsersQueryParams,
  RoleListQueryParams,
} from '../types/domain.type'

export function fetchRolesList(
  params: RoleListQueryParams,
  signal?: AbortSignal,
): Promise<RoleListResponseDTO> {
  const queryParams: RoleListQueryParamsDTO = {
    page: Math.max(0, params.page - 1),
    size: params.pageSize,
  }

  const trimmedSearch = params.q?.trim()
  if (trimmedSearch) {
    queryParams.search = trimmedSearch
  }

  const trimmedStatus = params.status?.trim()
  if (trimmedStatus) {
    queryParams.status = trimmedStatus
  }

  return apiClient.get<never, RoleListResponseDTO>(
    '/v2/user-management/roles',
    {
      params: queryParams,
      signal,
    },
  )
}

export function fetchRoleFilters(
  signal?: AbortSignal,
): Promise<RoleFiltersResponseDTO> {
  return apiClient.get<never, RoleFiltersResponseDTO>(
    '/v2/user-management/roles/filters',
    { signal },
  )
}

export function fetchRoleDetail(
  roleId: string,
  signal?: AbortSignal,
): Promise<RoleDetailResponseDTO> {
  return apiClient.get<never, RoleDetailResponseDTO>(
    `/v2/user-management/roles/${encodeURIComponent(roleId)}`,
    { signal },
  )
}

export function fetchRoleFeatures(
  roleId: string,
  signal?: AbortSignal,
): Promise<RoleFeaturesResponseDTO> {
  return apiClient.get<never, RoleFeaturesResponseDTO>(
    `/v2/user-management/roles/features/${encodeURIComponent(roleId)}`,
    { signal },
  )
}

export function fetchRoleAssignedUsers(
  params: RoleAssignedUsersQueryParams,
  signal?: AbortSignal,
): Promise<RoleAssignedUsersResponseDTO> {
  const queryParams: RoleAssignedUsersQueryParamsDTO = {
    page: Math.max(0, params.page - 1),
    size: params.pageSize,
  }

  return apiClient.get<never, RoleAssignedUsersResponseDTO>(
    `/v2/user-management/roles/users/${encodeURIComponent(params.roleId)}`,
    {
      params: queryParams,
      signal,
    },
  )
}

export function fetchGroupedFeatures(
  signal?: AbortSignal,
): Promise<GroupedFeaturesResponseDTO> {
  return apiClient.get<never, GroupedFeaturesResponseDTO>(
    '/v2/user-management/features/grouped',
    { signal },
  )
}

export function createRole(
  payload: RoleMutationRequestDTO,
): Promise<RoleDetailResponseDTO> {
  return apiClient.post<never, RoleDetailResponseDTO>(
    '/v2/user-management/roles',
    payload,
  )
}

export function updateRole(
  roleId: string,
  payload: RoleMutationRequestDTO,
): Promise<RoleDetailResponseDTO> {
  return apiClient.put<never, RoleDetailResponseDTO>(
    `/v2/user-management/roles/${encodeURIComponent(roleId)}`,
    payload,
  )
}

export function deleteRole(roleId: string): Promise<RoleDeleteResponseDTO> {
  return apiClient.delete<never, RoleDeleteResponseDTO>(
    `/v2/user-management/roles/${encodeURIComponent(roleId)}`,
  )
}

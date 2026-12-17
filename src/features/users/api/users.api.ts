import { apiClient } from '@/lib/axios'
import type {
  CreateUserRequestDTO,
  CreateUserResponseDTO,
  DeleteUserResponseDTO,
  ToggleUserStatusResponseDTO,
  UpdateUserRequestDTO,
  UpdateUserResponseDTO,
  UserDetailResponseDTO,
  UserFiltersResponseDTO,
  UserListQueryParamsDTO,
  UserListResponseDTO,
  UserRoleAccessResponseDTO,
} from '../types/api.type'
import type { UserListQueryParams } from '../types/domain.type'
import { mapUserSortFieldToApi } from './users.adapter'

export function fetchUsersList(
  params: UserListQueryParams,
  signal?: AbortSignal,
): Promise<UserListResponseDTO> {
  const queryParams: UserListQueryParamsDTO = {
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

  const trimmedRole = params.role?.trim()
  if (trimmedRole) {
    queryParams.role = trimmedRole
  }

  const apiSortBy = mapUserSortFieldToApi(params.sortField)
  if (apiSortBy) {
    queryParams.sortBy = apiSortBy
    queryParams.sortDir = params.sortDir === 'desc' ? 'DESC' : 'ASC'
  }

  return apiClient.get<never, UserListResponseDTO>(
    '/v2/user-management/users',
    {
      params: queryParams,
      signal,
    },
  )
}

export function fetchUserFilters(
  signal?: AbortSignal,
): Promise<UserFiltersResponseDTO> {
  return apiClient.get<never, UserFiltersResponseDTO>(
    '/v2/user-management/users/filters',
    { signal },
  )
}

export function fetchUserDetail(
  userId: string,
  signal?: AbortSignal,
): Promise<UserDetailResponseDTO> {
  return apiClient.get<never, UserDetailResponseDTO>(
    `/v2/user-management/users/${encodeURIComponent(userId)}`,
    { signal },
  )
}

export function fetchUserRoleAccess(
  userId: string,
  signal?: AbortSignal,
): Promise<UserRoleAccessResponseDTO> {
  return apiClient.get<never, UserRoleAccessResponseDTO>(
    `/v2/user-management/users/role/${encodeURIComponent(userId)}`,
    { signal },
  )
}

export function createUser(
  payload: CreateUserRequestDTO,
): Promise<CreateUserResponseDTO> {
  return apiClient.post<never, CreateUserResponseDTO>(
    '/v2/user-management/users',
    payload,
  )
}

export function updateUser(
  userId: string,
  payload: UpdateUserRequestDTO,
): Promise<UpdateUserResponseDTO> {
  return apiClient.put<never, UpdateUserResponseDTO>(
    `/v2/user-management/users/${encodeURIComponent(userId)}`,
    payload,
  )
}

export function toggleUserStatus(
  userId: string,
): Promise<ToggleUserStatusResponseDTO> {
  return apiClient.put<never, ToggleUserStatusResponseDTO>(
    `/v2/user-management/users/status/${encodeURIComponent(userId)}`,
  )
}

export function deleteUser(userId: string): Promise<DeleteUserResponseDTO> {
  return apiClient.delete<never, DeleteUserResponseDTO>(
    `/v2/user-management/users/${encodeURIComponent(userId)}`,
  )
}

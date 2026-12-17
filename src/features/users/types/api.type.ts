export type ApiEntityIdDTO = string | number

export type ApiNullableIdDTO = ApiEntityIdDTO | null

export interface ApiPageMetaDTO {
  page?: number | null
  size?: number | null
  totalElements?: number | null
  totalPages?: number | null
}

export interface ApiEnvelopeDTO<TData> {
  status?: number
  message?: string | null
  meta?: {
    timestamp?: string | null
    requestId?: string | null
  } | null
  data: TData
}

export interface UserListItemDTO {
  id: string | number
  fullName?: string | null
  username?: string | null
  email?: string | null
  role?: string | null
  status?: string | null
  loginMethod?: string | null
  enabled?: boolean | null
  phone?: string | null
  lastLoggedIn?: string | null
  organization?: string | null
  department?: string | null
  position?: string | null
  createdBy?: string | null
  createdDate?: string | null
  lastUpdatedBy?: string | null
  lastUpdatedDate?: string | null
  pictFileName?: string | null
  pictUrl?: string | null
}

export interface UserListPageDataDTO {
  content?: UserListItemDTO[] | null
  pageMeta?: ApiPageMetaDTO | null
}

export type UserListResponseDTO = ApiEnvelopeDTO<UserListPageDataDTO>

export type UserListSortByDTO =
  'fullName' | 'user' | 'role' | 'status' | 'lastLoggedIn'

export type UserSortDirDTO = 'ASC' | 'DESC'

export interface UserListQueryParamsDTO {
  page: number
  size: number
  search?: string
  status?: string
  role?: string
  sortBy?: UserListSortByDTO
  sortDir?: UserSortDirDTO
}

export interface UserFiltersDataDTO {
  status?: (string | null)[] | null
  role?: (string | null)[] | null
}

export type UserFiltersResponseDTO = ApiEnvelopeDTO<UserFiltersDataDTO>

export interface UserDetailDataDTO {
  id: string | number
  fullName?: string | null
  username?: string | null
  email?: string | null
  phone?: string | null
  status?: string | null
  isEnabled?: string | boolean | null
}

export type UserDetailResponseDTO = ApiEnvelopeDTO<UserDetailDataDTO>

export interface UserRoleFeatureItemDTO {
  featureId?: ApiNullableIdDTO
  featureName?: string | null
  isGranted?: boolean | null
}

export type UserRoleCategoryMapDTO = Record<
  string,
  UserRoleFeatureItemDTO[] | null | undefined
>

export interface UserRoleAccessDataDTO {
  roleId?: ApiNullableIdDTO
  roleName?: string | null
  userRoleAccess?: UserRoleCategoryMapDTO[] | null
}

export type UserRoleAccessResponseDTO = ApiEnvelopeDTO<UserRoleAccessDataDTO>

export type UserLoginMethodDTO = 'LDAP' | 'LOCAL'

export interface CreateUserRequestDTO {
  username: string
  loginMethod: UserLoginMethodDTO
  role: number
  fullName: string
  email: string
  phone: string
  organization: string
  department: string
  position: string
  isSendActivationLink: boolean
}

export interface CreateUserDataDTO {
  id?: ApiNullableIdDTO
  fullName?: string | null
  username?: string | null
  email?: string | null
  phone?: string | null
  status?: string | null
  isEnabled?: string | boolean | null
}

export type CreateUserResponseDTO = ApiEnvelopeDTO<CreateUserDataDTO>

export interface UpdateUserRequestDTO {
  role: number
  email: string
  phone: string
  organization: string
  department: string
  position: string
}

export type UpdateUserResponseDTO = ApiEnvelopeDTO<CreateUserDataDTO>

export interface ToggleUserStatusResponseDTO {
  status?: number
  message?: string | null
  meta?: {
    timestamp?: string | null
    requestId?: string | null
  } | null
  data: string
}

export type DeleteUserResponseDTO =
  | ApiEnvelopeDTO<unknown>
  | {
      status?: number
      message?: string | null
      meta?: {
        timestamp?: string | null
        requestId?: string | null
      } | null
      data?: unknown
    }
  | string
  | null

export interface UserInvalidParamDTO {
  field?: string | null
  message?: string | null
}

export interface UserProblemDetailsDTO {
  type?: string | null
  title?: string | null
  status?: number | null
  detail?: string | null
  instance?: string | null
  code?: ApiNullableIdDTO
  message?: string | null
  meta?: Record<string, unknown> | null
  invalidParams?: UserInvalidParamDTO[] | null
}

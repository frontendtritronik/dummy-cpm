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
  } | null
  data: TData
}

export type ApiBooleanOrStringFlag = boolean | string | null
export type ApiNullableStringOrNumber = string | number | null

export interface RoleListItemDTO {
  id: string | number
  name?: string | null
  description?: string | null
  assignedUsers?: number | null
  featureCount?: number | null
  status?: ApiBooleanOrStringFlag
  lastModifiedDate?: string | null
}

export interface RoleListPageDataDTO {
  content?: RoleListItemDTO[] | null
  pageMeta?: ApiPageMetaDTO | null
}

export type RoleListResponseDTO = ApiEnvelopeDTO<RoleListPageDataDTO>

export interface RoleListQueryParamsDTO {
  page: number
  size: number
  search?: string
  status?: string
}

export interface RoleFiltersDataDTO {
  status?: (string | null)[] | null
}

export type RoleFiltersResponseDTO = ApiEnvelopeDTO<RoleFiltersDataDTO>

export interface RoleDetailDataDTO {
  id: string | number
  name?: string | null
  description?: string | null
  createdBy?: string | null
  createdDate?: string | null
  modifiedBy?: string | null
  lastModifiedDate?: string | null
  isActive?: ApiBooleanOrStringFlag
  userCount?: number | null
  featureCount?: number | null
}

export type RoleDetailResponseDTO = ApiEnvelopeDTO<RoleDetailDataDTO>

export interface RoleFeatureCategoryItemDTO {
  featureId?: ApiNullableStringOrNumber
  featureName?: string | null
  isGranted?: boolean | null
}

export type RoleFeatureCategoryMapDTO = Record<
  string,
  RoleFeatureCategoryItemDTO[] | null | undefined
>

export type RoleFeaturesResponseDTO = ApiEnvelopeDTO<
  RoleFeatureCategoryMapDTO[] | null
>

export interface GroupedFeatureItemDTO {
  id?: ApiNullableStringOrNumber
  featureName?: string | null
  description?: string | null
  category?: string | null
}

export interface GroupedFeatureCategoryDTO {
  category?: string | null
  features?: GroupedFeatureItemDTO[] | null
}

export type GroupedFeaturesResponseDTO = ApiEnvelopeDTO<
  GroupedFeatureCategoryDTO[] | null
>

export interface RoleAssignedUserDTO {
  id: string | number
  fullName?: string | null
  username?: string | null
  email?: string | null
  phone?: string | null
  status?: string | null
  isEnabled?: ApiBooleanOrStringFlag
}

export interface RoleAssignedUsersPageDataDTO {
  content?: RoleAssignedUserDTO[] | null
  pageMeta?: ApiPageMetaDTO | null
}

export type RoleAssignedUsersResponseDTO =
  ApiEnvelopeDTO<RoleAssignedUsersPageDataDTO>

export interface RoleAssignedUsersQueryParamsDTO {
  page: number
  size: number
}

export interface RoleMutationRequestDTO {
  name: string
  description: string
  featuresId: number[]
  isActive?: boolean
}

export type RoleDeleteResponseDTO = ApiEnvelopeDTO<string | null>

export interface RoleProblemDetailsDTO {
  detail?: string | null
  instance?: string | null
  status?: number | null
  title?: string | null
  type?: string | null
  code?: ApiNullableStringOrNumber
  message?: string | null
  meta?: Record<string, unknown> | null
}

export interface PageMeta {
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface RoleSummary {
  id: string
  name: string
  description: string | null
  featureCount: number
  userCount: number
  status: string | null
  updatedAt: string | null
}

export interface RoleListQueryParams {
  page: number
  pageSize: number
  q?: string
  status?: 'ACTIVE' | 'INACTIVE'
}

export interface RoleListResult {
  items: RoleSummary[]
  pageMeta: PageMeta
}

export interface RoleLookupOption {
  id: string
  name: string
  status: string | null
}

export interface RoleLookupQueryParams {
  page: number
  pageSize: number
  q?: string
}

export interface RoleLookupResult {
  items: RoleLookupOption[]
  pageMeta: PageMeta
}

export interface RoleFilterOptions {
  statuses: string[]
}

export interface RoleDetail {
  id: string
  name: string
  description: string | null
  userCount: number
  featureCount: number | null
  status: string | null
  createdAt: string | null
  createdBy: string | null
  updatedAt: string | null
  updatedBy: string | null
}

export interface RolePrivilegeItem {
  id: string
  name: string
  isGranted: boolean
}

export interface RolePrivilegeGroup {
  id: string
  name: string
  grantedCount: number
  totalCount: number
  items: RolePrivilegeItem[]
}

export interface RolePrivilegesMatrix {
  groups: RolePrivilegeGroup[]
  grantedCount: number
  totalCount: number
}

export interface RoleAssignedUser {
  id: string
  fullName: string | null
  username: string | null
  email: string | null
  phone: string | null
  status: string | null
}

export interface RoleAssignedUsersQueryParams {
  roleId: string
  page: number
  pageSize: number
}

export interface RoleAssignedUsersResult {
  items: RoleAssignedUser[]
  pageMeta: PageMeta
}

export interface RoleFeatureOption {
  id: number
  name: string
  description: string | null
  category: string
}

export interface RoleFeatureCategory {
  id: string
  name: string
  features: RoleFeatureOption[]
}

export interface RoleFormValues {
  name: string
  description: string
  featuresId: number[]
}

export type CreateRoleInput = RoleFormValues

export interface UpdateRoleInput extends RoleFormValues {
  roleId: string
  isActive: boolean | null
}

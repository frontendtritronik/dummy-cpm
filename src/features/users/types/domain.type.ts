export const USER_SORTABLE_FIELDS = [
  'fullName',
  'username',
  'role',
  'status',
  'lastLoggedIn',
] as const

export type UserSortableField = (typeof USER_SORTABLE_FIELDS)[number]

export interface UserPageMeta {
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface UserSummary {
  id: string
  fullName: string | null
  username: string | null
  email: string | null
  role: string | null
  status: string | null
  loginMethod: string | null
  phone: string | null
  organization?: string | null
  department?: string | null
  position?: string | null
  lastLoggedIn: string | null
  createdBy: string | null
  createdAt: string | null
  updatedBy: string | null
  updatedAt: string | null
}

export interface UserListQueryParams {
  page: number
  pageSize: number
  q?: string
  role?: string
  status?: string
  sortField?: UserSortableField
  sortDir?: 'asc' | 'desc'
}

export interface UserListResult {
  items: UserSummary[]
  pageMeta: UserPageMeta
}

export interface UserFilterOptions {
  roles: string[]
  statuses: string[]
}

export interface UserDetail {
  id: string
  fullName: string | null
  username: string | null
  email: string | null
  phone: string | null
  status: string | null
}

export interface UserRoleFeatureItem {
  id: string
  name: string
  isGranted: boolean
}

export interface UserRoleAccessCategory {
  id: string
  name: string
  grantedCount: number
  totalCount: number
  items: UserRoleFeatureItem[]
}

export interface UserRoleAccess {
  roleId: string | null
  roleName: string | null
  categories: UserRoleAccessCategory[]
  grantedCount: number
  totalCount: number
}

export const USER_LOGIN_METHODS = ['LDAP', 'LOCAL'] as const

export type UserLoginMethod = (typeof USER_LOGIN_METHODS)[number]

export interface UserFormValues {
  username: string
  loginMethod: UserLoginMethod | ''
  roleId: string
  fullName: string
  email: string
  phone: string
  organization: string
  department: string
  position: string
}

export interface CreateUserInput {
  username: string
  loginMethod: UserLoginMethod
  roleId: string
  fullName: string
  email: string
  phone: string
  organization: string
  department: string
  position: string
}

export interface CreatedUser {
  id: string | null
  fullName: string | null
  username: string | null
  email: string | null
  phone: string | null
  status: string | null
}

export type UpdatedUser = CreatedUser

export interface UpdateUserInput {
  userId: string
  roleId: string
  previousRoleId?: string | null
  email: string
  phone: string
  organization: string
  department: string
  position: string
}

export type UserStatusActionKind = 'activate' | 'deactivate' | 'reactivate'
export type UserAccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING'

export interface UserStatusActionMeta {
  action: UserStatusActionKind
  targetStatus: UserAccountStatus
}

export interface ToggleUserStatusResult {
  userId: string
  message: string
  emailSent: boolean
}

export interface DeleteUserInput {
  userId: string
  roleId?: string | null
}

export interface DeleteUserResult {
  userId: string
}

export interface CurrentUserIdentity {
  id?: string | null
  username?: string | null
}

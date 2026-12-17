export {
  RoleCreatePage,
  type RoleCreatePageProps,
} from './pages/role-create-page'
export { RoleEditPage, type RoleEditPageProps } from './pages/role-edit-page'
export {
  RolesPage,
  type RolesPageProps,
  type RolesRouteSearchState,
  type RolesSearchNavigationOptions,
} from './pages/roles-page'
export {
  rolesRouteValidateSearch,
  rolesSearchSchema,
} from './lib/roles-search.schema'
export {
  rolesKeys,
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useGroupedFeaturesQuery,
  useRoleAssignedUsersQuery,
  useRoleDetailQuery,
  useRoleFeaturesQuery,
  useRoleFiltersQuery,
  useRoleLookupQuery,
  useRolesListQuery,
  useUpdateRoleMutation,
} from './api/roles.queries'
export type {
  CreateRoleInput,
  PageMeta,
  RoleAssignedUser,
  RoleAssignedUsersQueryParams,
  RoleAssignedUsersResult,
  RoleDetail,
  RoleFeatureCategory,
  RoleFeatureOption,
  RoleFilterOptions,
  RoleFormValues,
  RoleListQueryParams,
  RoleListResult,
  RoleLookupOption,
  RoleLookupQueryParams,
  RoleLookupResult,
  RolePrivilegeGroup,
  RolePrivilegeItem,
  RolePrivilegesMatrix,
  RoleSummary,
  UpdateRoleInput,
} from './types/domain.type'

import type {
  ApiPageMetaDTO,
  CreateUserRequestDTO,
  CreateUserResponseDTO,
  DeleteUserResponseDTO,
  ToggleUserStatusResponseDTO,
  UpdateUserRequestDTO,
  UpdateUserResponseDTO,
  UserDetailResponseDTO,
  UserFiltersResponseDTO,
  UserListItemDTO,
  UserListResponseDTO,
  UserListSortByDTO,
  UserRoleAccessResponseDTO,
  UserRoleFeatureItemDTO,
} from '../types/api.type'
import type {
  CreatedUser,
  CreateUserInput,
  CurrentUserIdentity,
  DeleteUserResult,
  ToggleUserStatusResult,
  UpdatedUser,
  UpdateUserInput,
  UserDetail,
  UserFilterOptions,
  UserListResult,
  UserPageMeta,
  UserRoleAccess,
  UserRoleAccessCategory,
  UserRoleFeatureItem,
  UserSortableField,
  UserStatusActionMeta,
  UserSummary,
} from '../types/domain.type'

const USER_SORT_FIELD_TO_API: Record<UserSortableField, UserListSortByDTO> = {
  fullName: 'fullName',
  username: 'user',
  role: 'role',
  status: 'status',
  lastLoggedIn: 'lastLoggedIn',
}

function isPlainObject<T extends object>(
  value: T | null | undefined,
): value is T {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeNullableText(value?: string | null): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeUpperCode(value?: string | null): string | null {
  const normalized = normalizeNullableText(value)
  return normalized ? normalized.toUpperCase() : null
}

function normalizeOptionList(values?: (string | null)[] | null): string[] {
  if (!Array.isArray(values)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of values) {
    const normalized = normalizeNullableText(entry)
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }
  return result
}

export function mapUserSortFieldToApi(
  field?: UserSortableField,
): UserListSortByDTO | undefined {
  if (!field) return undefined
  return USER_SORT_FIELD_TO_API[field]
}

export function toUserPageMetaModel(
  meta: ApiPageMetaDTO | null | undefined,
  fallbackPage: number,
  fallbackSize: number,
  itemCount: number,
): UserPageMeta {
  const safeSize =
    typeof meta?.size === 'number' &&
    Number.isFinite(meta.size) &&
    meta.size > 0
      ? Math.trunc(meta.size)
      : Math.max(1, fallbackSize)
  const safePage =
    typeof meta?.page === 'number' &&
    Number.isFinite(meta.page) &&
    meta.page >= 0
      ? Math.trunc(meta.page) + 1
      : Math.max(1, fallbackPage)
  const safeTotalElements =
    typeof meta?.totalElements === 'number' &&
    Number.isFinite(meta.totalElements) &&
    meta.totalElements >= 0
      ? Math.trunc(meta.totalElements)
      : Math.max(0, itemCount)
  const computedTotalPages =
    safeTotalElements === 0 ? 0 : Math.ceil(safeTotalElements / safeSize)
  const safeTotalPages =
    typeof meta?.totalPages === 'number' &&
    Number.isFinite(meta.totalPages) &&
    meta.totalPages >= 0
      ? Math.trunc(meta.totalPages)
      : computedTotalPages

  return {
    page: safePage,
    size: safeSize,
    totalElements: safeTotalElements,
    totalPages: safeTotalPages,
  }
}

export function toUserSummaryItem(item: UserListItemDTO): UserSummary {
  if (
    !isPlainObject(item) ||
    item.id === undefined ||
    item.id === null ||
    String(item.id).trim() === ''
  ) {
    throw new TypeError('Invalid user list item payload')
  }

  return {
    id: String(item.id),
    fullName: normalizeNullableText(item.fullName),
    username: normalizeNullableText(item.username),
    email: normalizeNullableText(item.email),
    role: normalizeNullableText(item.role),
    status: normalizeUpperCode(item.status),
    loginMethod: normalizeUpperCode(item.loginMethod),
    phone: normalizeNullableText(item.phone),
    organization: normalizeNullableText(item.organization),
    department: normalizeNullableText(item.department),
    position: normalizeNullableText(item.position),
    lastLoggedIn: normalizeNullableText(item.lastLoggedIn),
    createdBy: normalizeNullableText(item.createdBy),
    createdAt: normalizeNullableText(item.createdDate),
    updatedBy: normalizeNullableText(item.lastUpdatedBy),
    updatedAt: normalizeNullableText(item.lastUpdatedDate),
  }
}

export function toUserListModel(
  dto: UserListResponseDTO,
  fallbackPage = 1,
  fallbackSize = 10,
): UserListResult {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid user list response envelope')
  }
  if (!Array.isArray(dto.data.content)) {
    throw new TypeError('Invalid user list content payload')
  }

  const items: UserSummary[] = dto.data.content.map(toUserSummaryItem)

  return {
    items,
    pageMeta: toUserPageMetaModel(
      dto.data.pageMeta,
      fallbackPage,
      fallbackSize,
      items.length,
    ),
  }
}

export function toUserFilterOptionsModel(
  dto: UserFiltersResponseDTO,
): UserFilterOptions {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid user filters response envelope')
  }
  if (!Array.isArray(dto.data.status) || !Array.isArray(dto.data.role)) {
    throw new TypeError('Invalid user filters payload')
  }

  return {
    statuses: normalizeOptionList(dto.data.status),
    roles: normalizeOptionList(dto.data.role),
  }
}

export function toUserDetailModel(dto: UserDetailResponseDTO): UserDetail {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid user detail response envelope')
  }
  const data = dto.data
  if (
    data.id === undefined ||
    data.id === null ||
    String(data.id).trim() === ''
  ) {
    throw new TypeError('Invalid user detail record')
  }

  return {
    id: String(data.id),
    fullName: normalizeNullableText(data.fullName),
    username: normalizeNullableText(data.username),
    email: normalizeNullableText(data.email),
    phone: normalizeNullableText(data.phone),
    status: normalizeUpperCode(data.status),
  }
}

function toUserRoleFeatureItem(
  item: UserRoleFeatureItemDTO,
  fallbackId: string,
): UserRoleFeatureItem {
  if (!isPlainObject(item)) {
    throw new TypeError('Invalid user role feature item payload')
  }

  const rawId =
    item.featureId !== undefined &&
    item.featureId !== null &&
    String(item.featureId).trim() !== ''
      ? String(item.featureId).trim()
      : fallbackId

  return {
    id: rawId,
    name: normalizeNullableText(item.featureName) ?? rawId,
    isGranted: item.isGranted === true,
  }
}

function normalizeOptionalId(
  value: string | number | null | undefined,
): string | null {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  return trimmed.length > 0 ? trimmed : null
}

function mergeRoleAccessCategoryEntry(
  categoryMap: Map<string, UserRoleAccessCategory>,
  categoryObj: Record<string, UserRoleFeatureItemDTO[] | null | undefined>,
): void {
  if (!isPlainObject(categoryObj)) {
    throw new TypeError('Invalid user role access category entry')
  }

  for (const [rawCategoryName, rawItems] of Object.entries(categoryObj)) {
    if (!Array.isArray(rawItems)) {
      throw new TypeError(
        `Invalid feature list for category ${rawCategoryName}`,
      )
    }

    const categoryName = normalizeNullableText(rawCategoryName) ?? 'General'
    const mappedItems = rawItems.map((item, index) =>
      toUserRoleFeatureItem(item, `${categoryName}-${index + 1}`),
    )

    const existing = categoryMap.get(categoryName)
    if (existing) {
      const merged = [...existing.items, ...mappedItems]
      existing.items = merged
      existing.grantedCount = merged.filter((item) => item.isGranted).length
      existing.totalCount = merged.length
    } else {
      categoryMap.set(categoryName, {
        id: categoryName,
        name: categoryName,
        grantedCount: mappedItems.filter((item) => item.isGranted).length,
        totalCount: mappedItems.length,
        items: mappedItems,
      })
    }
  }
}

export function toUserRoleAccessModel(
  dto: UserRoleAccessResponseDTO,
): UserRoleAccess {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid user role access response envelope')
  }

  const { data } = dto
  if (!Array.isArray(data.userRoleAccess)) {
    throw new TypeError('Invalid user role access category list')
  }

  const categoryMap = new Map<string, UserRoleAccessCategory>()
  for (const categoryObj of data.userRoleAccess) {
    mergeRoleAccessCategoryEntry(categoryMap, categoryObj)
  }

  const categories = Array.from(categoryMap.values())
  const grantedCount = categories.reduce(
    (sum, category) => sum + category.grantedCount,
    0,
  )
  const totalCount = categories.reduce(
    (sum, category) => sum + category.totalCount,
    0,
  )

  return {
    roleId: normalizeOptionalId(data.roleId),
    roleName: normalizeNullableText(data.roleName),
    categories,
    grantedCount,
    totalCount,
  }
}

export function parsePositiveRoleId(rawId: unknown): number {
  if (typeof rawId === 'number') {
    if (Number.isSafeInteger(rawId) && rawId > 0) {
      return rawId
    }
    throw new TypeError('Role ID must be a positive safe integer')
  }

  if (typeof rawId === 'string') {
    const trimmed = rawId.trim()
    if (/^[1-9]\d*$/.test(trimmed)) {
      const parsed = Number(trimmed)
      if (
        Number.isSafeInteger(parsed) &&
        parsed > 0 &&
        String(parsed) === trimmed
      ) {
        return parsed
      }
    }
  }

  throw new TypeError('Invalid role ID')
}

export function parseIndonesianPhoneDigits(rawPhone: string): string | null {
  if (typeof rawPhone !== 'string') return null
  const trimmed = rawPhone.trim()
  if (!trimmed) return null
  const withoutPrefix = trimmed.replace(/^\+62[\s-]*/, '')
  const compactDigits = withoutPrefix.replace(/[\s-]+/g, '')
  if (!/^\d{7,15}$/.test(compactDigits)) {
    return null
  }
  return compactDigits
}

export function normalizePhoneWithCountryCode(rawPhone: string): string {
  const digits = parseIndonesianPhoneDigits(rawPhone)
  if (!digits) {
    throw new TypeError('Invalid Indonesian phone number')
  }
  return `+62${digits}`
}

function requireTrimmedField(value: string, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`Invalid ${fieldName}`)
  }
  const trimmed = value.trim()
  if (!trimmed) {
    throw new TypeError(`${fieldName} is required`)
  }
  return trimmed
}

export function stripIndonesianCountryCodePrefix(
  rawPhone?: string | null,
): string {
  const normalized = normalizeNullableText(rawPhone)
  if (!normalized) return ''
  return normalized.replace(/^\+62[\s-]*/, '').trim()
}

function toEditableUserFieldsDto(input: {
  roleId: string
  email: string
  phone: string
  organization: string
  department: string
  position: string
}): UpdateUserRequestDTO {
  return {
    role: parsePositiveRoleId(input.roleId),
    email: requireTrimmedField(input.email, 'email'),
    phone: normalizePhoneWithCountryCode(input.phone),
    organization: requireTrimmedField(input.organization, 'organization'),
    department: requireTrimmedField(input.department, 'department'),
    position: requireTrimmedField(input.position, 'position'),
  }
}

export function toCreateUserRequestDto(
  input: CreateUserInput,
): CreateUserRequestDTO {
  if (input.loginMethod !== 'LDAP' && input.loginMethod !== 'LOCAL') {
    throw new TypeError('Invalid loginMethod')
  }

  return {
    username: requireTrimmedField(input.username, 'username'),
    loginMethod: input.loginMethod,
    ...toEditableUserFieldsDto(input),
    fullName: requireTrimmedField(input.fullName, 'fullName'),
    isSendActivationLink: input.loginMethod === 'LOCAL',
  }
}

export function toUpdateUserRequestDto(
  input: Omit<UpdateUserInput, 'userId' | 'previousRoleId'>,
): UpdateUserRequestDTO {
  return toEditableUserFieldsDto(input)
}

function assertOptionalStringField(
  value: unknown,
  fieldName: string,
): string | null {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw new TypeError(`Invalid create user field: ${fieldName}`)
  }
  return normalizeNullableText(value)
}

function assertOptionalIdField(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) {
      throw new TypeError('Invalid create user id')
    }
    return trimmed
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }
  throw new TypeError('Invalid create user id')
}

function assertOptionalStatusField(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null
  }
  if (typeof value !== 'string') {
    throw new TypeError('Invalid create user status')
  }
  const normalized = value.trim().toUpperCase()
  if (!normalized) {
    return null
  }
  if (
    normalized !== 'ACTIVE' &&
    normalized !== 'INACTIVE' &&
    normalized !== 'PENDING'
  ) {
    throw new TypeError('Unsupported create user status')
  }
  return normalized
}

function assertOptionalIsEnabledField(value: unknown): void {
  if (value === undefined || value === null || typeof value === 'boolean') {
    return
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase()
    if (trimmed === 'true' || trimmed === 'false') {
      return
    }
  }
  throw new TypeError('Invalid create user isEnabled flag')
}

export function toCreatedUserModel(dto: CreateUserResponseDTO): CreatedUser {
  if (
    !isPlainObject(dto) ||
    !isPlainObject(dto.data) ||
    !isPlainObject(dto.meta)
  ) {
    throw new TypeError('Invalid create user response envelope')
  }

  assertOptionalStringField(dto.meta.timestamp, 'meta.timestamp')
  assertOptionalStringField(dto.meta.requestId, 'meta.requestId')

  const { data } = dto
  assertOptionalIsEnabledField(data.isEnabled)

  return {
    id: assertOptionalIdField(data.id),
    fullName: assertOptionalStringField(data.fullName, 'fullName'),
    username: assertOptionalStringField(data.username, 'username'),
    email: assertOptionalStringField(data.email, 'email'),
    phone: assertOptionalStringField(data.phone, 'phone'),
    status: assertOptionalStatusField(data.status),
  }
}

export function toUpdatedUserModel(dto: UpdateUserResponseDTO): UpdatedUser {
  return toCreatedUserModel(dto)
}

export function toToggleUserStatusResultModel(
  userId: string,
  dto: ToggleUserStatusResponseDTO,
): ToggleUserStatusResult {
  if (
    !isPlainObject(dto) ||
    typeof dto.data !== 'string' ||
    !isPlainObject(dto.meta)
  ) {
    throw new TypeError('Invalid toggle user status response envelope')
  }

  assertOptionalStringField(dto.meta.timestamp, 'meta.timestamp')
  assertOptionalStringField(dto.meta.requestId, 'meta.requestId')

  const message = normalizeNullableText(dto.data)
  if (!message) {
    throw new TypeError('Invalid toggle user status response message')
  }

  return {
    userId,
    message,
    emailSent: /\be[- ]?mail\b/i.test(message),
  }
}

export function toDeleteUserResultModel(
  userId: string,
  dto?: DeleteUserResponseDTO | null,
): DeleteUserResult {
  if (dto === undefined || dto === null) {
    return { userId }
  }
  if (typeof dto === 'string') {
    if (dto.trim() === '') {
      return { userId }
    }
    throw new TypeError('Invalid delete user response payload')
  }
  if (!isPlainObject(dto)) {
    throw new TypeError('Invalid delete user response payload')
  }

  return { userId }
}

export function isOwnUserAccount(
  target: { id?: string | null; username?: string | null } | null | undefined,
  current: CurrentUserIdentity | null | undefined,
): boolean {
  if (!target || !current) return false

  const targetId = normalizeNullableText(target.id)
  const currentId = normalizeNullableText(current.id)
  if (targetId && currentId && targetId === currentId) {
    return true
  }

  const targetUsername = normalizeNullableText(target.username)?.toLowerCase()
  const currentUsername = normalizeNullableText(current.username)?.toLowerCase()
  return Boolean(
    targetUsername && currentUsername && targetUsername === currentUsername,
  )
}

export function resolveUserStatusAction(
  status: string | null | undefined,
  isOwnAccount: boolean,
): UserStatusActionMeta | null {
  if (isOwnAccount) return null

  switch (normalizeUpperCode(status)) {
    case 'PENDING':
      return { action: 'activate', targetStatus: 'ACTIVE' }
    case 'ACTIVE':
      return { action: 'deactivate', targetStatus: 'INACTIVE' }
    case 'INACTIVE':
      return { action: 'reactivate', targetStatus: 'ACTIVE' }
    default:
      return null
  }
}

export function formatUserTargetDisplay(
  user:
    | {
        id?: string | null
        fullName?: string | null
        username?: string | null
        email?: string | null
      }
    | null
    | undefined,
): string {
  if (!user) return ''
  const fullName = normalizeNullableText(user.fullName)
  const username = normalizeNullableText(user.username)
  if (fullName && username) {
    return `${fullName} (@${username})`
  }
  if (fullName) return fullName
  if (username) return username
  const email = normalizeNullableText(user.email)
  if (email) return email
  return normalizeNullableText(user.id) ?? ''
}

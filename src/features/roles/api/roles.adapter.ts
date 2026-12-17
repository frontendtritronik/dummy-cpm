import type {
  ApiPageMetaDTO,
  GroupedFeaturesResponseDTO,
  RoleAssignedUserDTO,
  RoleAssignedUsersResponseDTO,
  RoleDeleteResponseDTO,
  RoleDetailResponseDTO,
  RoleFeatureCategoryItemDTO,
  RoleFeaturesResponseDTO,
  RoleFiltersResponseDTO,
  RoleListResponseDTO,
  RoleMutationRequestDTO,
} from '../types/api.type'
import type {
  CreateRoleInput,
  PageMeta,
  RoleAssignedUser,
  RoleAssignedUsersResult,
  RoleDetail,
  RoleFeatureCategory,
  RoleFeatureOption,
  RoleFilterOptions,
  RoleListResult,
  RoleLookupOption,
  RoleLookupResult,
  RolePrivilegeGroup,
  RolePrivilegeItem,
  RolePrivilegesMatrix,
  RoleSummary,
  UpdateRoleInput,
} from '../types/domain.type'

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

function normalizeCount(value?: number | null): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0
  }
  return Math.trunc(value)
}

function normalizeRoleStatus(
  value: boolean | string | null | undefined,
): string | null {
  if (typeof value === 'boolean') {
    return value ? 'ACTIVE' : 'INACTIVE'
  }
  const normalized = normalizeNullableText(value)
  return normalized ? normalized.toUpperCase() : null
}

function normalizeUserStatus(value?: string | null): string | null {
  const normalized = normalizeNullableText(value)
  return normalized ? normalized.toUpperCase() : null
}

export function toPageMetaModel(
  meta: ApiPageMetaDTO | null | undefined,
  fallbackPage: number,
  fallbackSize: number,
  itemCount: number,
): PageMeta {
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

export function toRoleListModel(
  dto: RoleListResponseDTO,
  fallbackPage = 1,
  fallbackSize = 10,
): RoleListResult {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid role list response envelope')
  }
  if (!Array.isArray(dto.data.content)) {
    throw new TypeError('Invalid role list content payload')
  }

  const items: RoleSummary[] = dto.data.content.map((item) => {
    if (
      !isPlainObject(item) ||
      item.id === undefined ||
      item.id === null ||
      String(item.id).trim() === ''
    ) {
      throw new TypeError('Invalid role list item payload')
    }

    return {
      id: String(item.id),
      name: normalizeNullableText(item.name) ?? '—',
      description: normalizeNullableText(item.description),
      featureCount: normalizeCount(item.featureCount),
      userCount: normalizeCount(item.assignedUsers),
      status: normalizeRoleStatus(item.status),
      updatedAt: normalizeNullableText(item.lastModifiedDate),
    }
  })

  return {
    items,
    pageMeta: toPageMetaModel(
      dto.data.pageMeta,
      fallbackPage,
      fallbackSize,
      items.length,
    ),
  }
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function toStrictRoleLookupPageMeta(
  meta: ApiPageMetaDTO | null | undefined,
): PageMeta {
  if (!isPlainObject(meta)) {
    throw new TypeError('Invalid role lookup pagination metadata')
  }
  const { page, size, totalElements, totalPages } = meta
  if (
    !isNonNegativeSafeInt(page) ||
    !isNonNegativeSafeInt(size) ||
    size < 1 ||
    !isNonNegativeSafeInt(totalElements) ||
    !isNonNegativeSafeInt(totalPages)
  ) {
    throw new TypeError('Incomplete role lookup pagination metadata')
  }

  return {
    page: page + 1,
    size,
    totalElements,
    totalPages,
  }
}

export function toRoleLookupModel(dto: RoleListResponseDTO): RoleLookupResult {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid role lookup response envelope')
  }
  if (dto.meta !== undefined && dto.meta !== null && !isPlainObject(dto.meta)) {
    throw new TypeError('Invalid role lookup response metadata')
  }
  if (!Array.isArray(dto.data.content)) {
    throw new TypeError('Invalid role lookup content payload')
  }

  const pageMeta = toStrictRoleLookupPageMeta(dto.data.pageMeta)
  const items: RoleLookupOption[] = dto.data.content.map((item) => {
    if (!isPlainObject(item)) {
      throw new TypeError('Invalid role lookup item payload')
    }
    const rawId: unknown = item.id
    if (
      typeof rawId !== 'number' ||
      !Number.isSafeInteger(rawId) ||
      rawId <= 0
    ) {
      throw new TypeError('Role lookup item id must be a safe positive integer')
    }
    const name = normalizeNullableText(item.name)
    if (!name) {
      throw new TypeError('Role lookup item name must be non-empty')
    }

    return {
      id: String(rawId),
      name,
      status: normalizeRoleStatus(item.status),
    }
  })

  return {
    items,
    pageMeta,
  }
}

export function toRoleFilterOptionsModel(
  dto: RoleFiltersResponseDTO,
): RoleFilterOptions {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid role filters response envelope')
  }
  if (!Array.isArray(dto.data.status)) {
    throw new TypeError('Invalid role filters status list')
  }

  const seen = new Set<string>()
  const statuses: string[] = []

  for (const status of dto.data.status) {
    const normalized = normalizeNullableText(status)
    if (!normalized) continue
    if (!seen.has(normalized)) {
      seen.add(normalized)
      statuses.push(normalized)
    }
  }

  return { statuses }
}

export function toRoleDetailModel(dto: RoleDetailResponseDTO): RoleDetail {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid role detail response envelope')
  }
  const data = dto.data
  if (
    data.id === undefined ||
    data.id === null ||
    String(data.id).trim() === ''
  ) {
    throw new TypeError('Invalid role detail record')
  }

  const rawFeatureCount = data.featureCount

  return {
    id: String(data.id),
    name: normalizeNullableText(data.name) ?? '—',
    description: normalizeNullableText(data.description),
    userCount: normalizeCount(data.userCount),
    featureCount:
      typeof rawFeatureCount === 'number' &&
      Number.isFinite(rawFeatureCount) &&
      rawFeatureCount >= 0
        ? Math.trunc(rawFeatureCount)
        : null,
    status: normalizeRoleStatus(data.isActive),
    createdAt: normalizeNullableText(data.createdDate),
    createdBy: normalizeNullableText(data.createdBy),
    updatedAt: normalizeNullableText(data.lastModifiedDate),
    updatedBy: normalizeNullableText(data.modifiedBy),
  }
}

function toPrivilegeItemModel(
  item: RoleFeatureCategoryItemDTO,
  fallbackId: string,
): RolePrivilegeItem {
  if (!isPlainObject(item)) {
    throw new TypeError('Invalid role feature item payload')
  }
  const rawId =
    item.featureId !== undefined &&
    item.featureId !== null &&
    String(item.featureId).trim() !== ''
      ? String(item.featureId).trim()
      : fallbackId
  const name = normalizeNullableText(item.featureName) ?? rawId

  return {
    id: rawId,
    name,
    isGranted: item.isGranted === true,
  }
}

export function toRolePrivilegesMatrix(
  dto: RoleFeaturesResponseDTO,
): RolePrivilegesMatrix {
  if (!isPlainObject(dto) || !Array.isArray(dto.data)) {
    throw new TypeError('Invalid role privileges response envelope')
  }

  const groupMap = new Map<string, RolePrivilegeGroup>()

  for (const categoryObj of dto.data) {
    if (!isPlainObject(categoryObj)) {
      throw new TypeError('Invalid role privilege category entry')
    }

    for (const [rawCategoryName, rawItems] of Object.entries(categoryObj)) {
      if (!Array.isArray(rawItems)) {
        throw new TypeError(
          `Invalid privilege list for category ${rawCategoryName}`,
        )
      }

      const categoryName = normalizeNullableText(rawCategoryName) ?? 'General'
      const mappedItems = rawItems.map((item, idx) =>
        toPrivilegeItemModel(item, `${categoryName}-${idx + 1}`),
      )

      const existing = groupMap.get(categoryName)
      if (existing) {
        const mergedItems = [...existing.items, ...mappedItems]
        existing.items = mergedItems
        existing.grantedCount = mergedItems.filter((i) => i.isGranted).length
        existing.totalCount = mergedItems.length
      } else {
        groupMap.set(categoryName, {
          id: categoryName,
          name: categoryName,
          grantedCount: mappedItems.filter((i) => i.isGranted).length,
          totalCount: mappedItems.length,
          items: mappedItems,
        })
      }
    }
  }

  const groups = Array.from(groupMap.values())
  const grantedCount = groups.reduce(
    (sum, group) => sum + group.grantedCount,
    0,
  )
  const totalCount = groups.reduce((sum, group) => sum + group.totalCount, 0)

  return {
    groups,
    grantedCount,
    totalCount,
  }
}

function toAssignedUserModel(user: RoleAssignedUserDTO): RoleAssignedUser {
  if (
    !isPlainObject(user) ||
    user.id === undefined ||
    user.id === null ||
    String(user.id).trim() === ''
  ) {
    throw new TypeError('Invalid assigned user item payload')
  }

  return {
    id: String(user.id),
    fullName: normalizeNullableText(user.fullName),
    username: normalizeNullableText(user.username),
    email: normalizeNullableText(user.email),
    phone: normalizeNullableText(user.phone),
    status: normalizeUserStatus(user.status),
  }
}

export function toRoleAssignedUsersModel(
  dto: RoleAssignedUsersResponseDTO,
  fallbackPage = 1,
  fallbackSize = 10,
): RoleAssignedUsersResult {
  if (!isPlainObject(dto) || !isPlainObject(dto.data)) {
    throw new TypeError('Invalid assigned users response envelope')
  }
  if (!Array.isArray(dto.data.content)) {
    throw new TypeError('Invalid assigned users content payload')
  }

  const items = dto.data.content.map(toAssignedUserModel)

  return {
    items,
    pageMeta: toPageMetaModel(
      dto.data.pageMeta,
      fallbackPage,
      fallbackSize,
      items.length,
    ),
  }
}

function parsePositiveFeatureId(
  rawId: string | number | null | undefined,
): number {
  if (typeof rawId === 'number') {
    if (Number.isInteger(rawId) && rawId > 0) {
      return rawId
    }
    throw new TypeError('Invalid numeric feature ID')
  }

  if (typeof rawId === 'string') {
    const trimmed = rawId.trim()
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed)
      if (Number.isSafeInteger(parsed) && parsed > 0) {
        return parsed
      }
    }
  }

  throw new TypeError('Invalid feature ID')
}

function normalizeFeatureIds(featureIds: readonly number[]): number[] {
  const seen = new Set<number>()
  const normalized: number[] = []

  for (const id of featureIds) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new TypeError('Invalid feature ID')
    }
    if (seen.has(id)) {
      continue
    }
    seen.add(id)
    normalized.push(id)
  }

  return normalized
}

export function toGroupedFeatureCategories(
  dto: GroupedFeaturesResponseDTO,
): RoleFeatureCategory[] {
  if (!isPlainObject(dto) || !Array.isArray(dto.data)) {
    throw new TypeError('Invalid grouped features response envelope')
  }

  const categoryMap = new Map<string, RoleFeatureCategory>()

  for (const group of dto.data) {
    if (!isPlainObject(group) || !Array.isArray(group.features)) {
      throw new TypeError('Invalid grouped feature category entry')
    }

    const categoryName = normalizeNullableText(group.category) ?? 'General'
    const mappedFeatures: RoleFeatureOption[] = group.features.map((item) => {
      if (!isPlainObject(item)) {
        throw new TypeError('Invalid grouped feature item payload')
      }
      const id = parsePositiveFeatureId(item.id)
      const featureCategory =
        normalizeNullableText(item.category) ?? categoryName
      return {
        id,
        name: normalizeNullableText(item.featureName) ?? String(id),
        description: normalizeNullableText(item.description),
        category: featureCategory,
      }
    })

    const existing = categoryMap.get(categoryName)
    if (existing) {
      const existingIds = new Set(existing.features.map((f) => f.id))
      for (const feature of mappedFeatures) {
        if (!existingIds.has(feature.id)) {
          existingIds.add(feature.id)
          existing.features.push(feature)
        }
      }
    } else {
      categoryMap.set(categoryName, {
        id: categoryName,
        name: categoryName,
        features: mappedFeatures,
      })
    }
  }

  return Array.from(categoryMap.values())
}

export function toRoleFeatureCategoriesFromMatrix(
  matrix: RolePrivilegesMatrix,
): RoleFeatureCategory[] {
  return matrix.groups.map((group) => ({
    id: group.id,
    name: group.name,
    features: group.items.map((item) => ({
      id: parsePositiveFeatureId(item.id),
      name: item.name,
      description: null,
      category: group.name,
    })),
  }))
}

export function toRoleGrantedFeatureIds(
  matrix: RolePrivilegesMatrix,
): number[] {
  const grantedIds: number[] = []
  for (const group of matrix.groups) {
    for (const item of group.items) {
      if (item.isGranted) {
        grantedIds.push(parsePositiveFeatureId(item.id))
      }
    }
  }
  return normalizeFeatureIds(grantedIds)
}

export function toRoleEditFeaturesModel(dto: RoleFeaturesResponseDTO): {
  categories: RoleFeatureCategory[]
  grantedIds: number[]
} {
  const matrix = toRolePrivilegesMatrix(dto)
  return {
    categories: toRoleFeatureCategoriesFromMatrix(matrix),
    grantedIds: toRoleGrantedFeatureIds(matrix),
  }
}

export function toRoleMutationDetailModel(
  dto: RoleDetailResponseDTO,
): RoleDetail {
  return toRoleDetailModel(dto)
}

export function toDeleteRoleResultModel(dto: RoleDeleteResponseDTO): string {
  if (!isPlainObject(dto) || typeof dto.data !== 'string') {
    throw new TypeError('Invalid role delete response envelope')
  }
  const trimmed = dto.data.trim()
  if (trimmed.length === 0) {
    throw new TypeError('Invalid role delete response name')
  }
  return trimmed
}

export function resolveRoleIsActiveFlag(
  detail: RoleDetail | undefined,
): boolean | null {
  if (!detail) return null
  if (detail.status === 'ACTIVE') return true
  if (detail.status === 'INACTIVE') return false
  return null
}

export function toCreateRoleRequestDto(
  input: CreateRoleInput,
): RoleMutationRequestDTO {
  return {
    name: input.name.trim(),
    description: input.description.trim(),
    featuresId: normalizeFeatureIds(input.featuresId),
    isActive: true,
  }
}

export function toUpdateRoleRequestDto(
  input: UpdateRoleInput,
): RoleMutationRequestDTO {
  const payload: RoleMutationRequestDTO = {
    name: input.name.trim(),
    description: input.description.trim(),
    featuresId: normalizeFeatureIds(input.featuresId),
  }

  if (typeof input.isActive === 'boolean') {
    payload.isActive = input.isActive
  }

  return payload
}

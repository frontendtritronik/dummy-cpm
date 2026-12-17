import { HttpResponse, http } from 'msw/http'
import { roleFixtures } from './roles.fixtures'
import {
  findMockRoleById,
  getMockRoles,
  getMockUsersByRole,
  type MockRoleRecord,
  setMockRoles,
} from './roles.store'

export { resetMockRolesStore } from './roles.store'

function toMockRoleDetailData(role: MockRoleRecord) {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    createdBy: role.createdBy,
    createdDate: role.createdDate,
    modifiedBy: role.modifiedBy,
    lastModifiedDate: role.lastModifiedDate,
    isActive: role.status,
    userCount: role.assignedUsers,
    featureCount: role.featureCount,
  }
}

export const roleHandlers = [
  http.get('*/api/v2/user-management/roles/filters', () => {
    return HttpResponse.json(roleFixtures.filtersSuccess)
  }),
  http.get('*/api/v2/user-management/features/grouped', () => {
    return HttpResponse.json(roleFixtures.groupedFeaturesSuccess)
  }),
  http.get('*/api/v2/user-management/roles/features/:roleId', ({ params }) => {
    const roleId = String(params.roleId)
    const role = findMockRoleById(roleId)
    if (!role) {
      return HttpResponse.json(
        {
          status: 404,
          title: 'Not Found',
          code: 'ROLE_NOT_FOUND',
          detail: 'Role not found',
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const grantedSet = new Set(role.grantedFeatureIds)
    const categories = roleFixtures.groupedFeaturesSuccess.data.map(
      (group) => ({
        [group.category]: group.features.map((feature) => ({
          featureId: String(feature.id),
          featureName: feature.featureName,
          isGranted: grantedSet.has(String(feature.id)),
        })),
      }),
    )

    return HttpResponse.json({
      data: categories,
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
  http.get(
    '*/api/v2/user-management/roles/users/:roleId',
    ({ params, request }) => {
      const roleId = String(params.roleId)
      const url = new URL(request.url)
      const rawPage = Number(url.searchParams.get('page') ?? 0)
      const page =
        Number.isFinite(rawPage) && rawPage >= 0 ? Math.trunc(rawPage) : 0
      const rawSize = Number(url.searchParams.get('size') ?? 10)
      const size =
        Number.isFinite(rawSize) && rawSize > 0 ? Math.trunc(rawSize) : 10

      const allUsers = getMockUsersByRole(roleId)
      const totalElements = allUsers.length
      const totalPages =
        totalElements === 0 ? 0 : Math.ceil(totalElements / size)
      const startIndex = page * size
      const content = allUsers.slice(startIndex, startIndex + size)

      return HttpResponse.json({
        data: {
          content,
          pageMeta: {
            page,
            size,
            totalElements,
            totalPages,
          },
        },
        meta: { timestamp: '2026-11-24T02:00:00Z' },
      })
    },
  ),
  http.get('*/api/v2/user-management/roles/:roleId', ({ params }) => {
    const roleId = String(params.roleId)
    const role = findMockRoleById(roleId)
    if (!role) {
      return HttpResponse.json(
        {
          status: 404,
          title: 'Not Found',
          type: '/business-error',
          code: 404,
          instance: `/api/v2/user-management/roles/${roleId}`,
          detail: `Role with id ${roleId} is not exists`,
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    return HttpResponse.json({
      data: toMockRoleDetailData(role),
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
  http.post('*/api/v2/user-management/roles', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      name?: unknown
      description?: unknown
      featuresId?: unknown
      isActive?: unknown
    } | null
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const description =
      typeof body?.description === 'string' ? body.description.trim() : null
    const featuresId = Array.isArray(body?.featuresId)
      ? body.featuresId.map(String)
      : []

    if (!name || featuresId.length === 0) {
      return HttpResponse.json(
        {
          status: 400,
          title: 'Bad Request',
          code: 'INVALID_ROLE_PAYLOAD',
          detail: 'Role name and featuresId are required',
        },
        {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const mockRoles = getMockRoles()
    const duplicate = mockRoles.some(
      (role) => role.name.trim().toLowerCase() === name.toLowerCase(),
    )
    if (duplicate) {
      const now = new Date().toISOString()
      return HttpResponse.json(
        {
          detail: `Failed creating role, role already exists: ${name}`,
          instance: '/api/v2/user-management/roles',
          status: 400,
          title: 'Bad Request',
          type: '/business-error',
          code: 400,
          meta: { timestamp: now },
        },
        {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const nextId =
      mockRoles.reduce((max, role) => Math.max(max, Number(role.id)), 1000) + 1
    const now = new Date().toISOString()
    const created: MockRoleRecord = {
      id: nextId,
      name,
      description,
      assignedUsers: 0,
      featureCount: featuresId.length,
      status: typeof body?.isActive === 'boolean' ? body.isActive : true,
      createdDate: now,
      createdBy: 'actor.admin',
      lastModifiedDate: now,
      modifiedBy: 'actor.admin',
      grantedFeatureIds: featuresId,
    }
    setMockRoles([created, ...mockRoles])

    return HttpResponse.json({
      data: toMockRoleDetailData(created),
      meta: { timestamp: now },
    })
  }),
  http.put(
    '*/api/v2/user-management/roles/:roleId',
    async ({ params, request }) => {
      const roleId = String(params.roleId)
      const mockRoles = getMockRoles()
      const index = mockRoles.findIndex((item) => String(item.id) === roleId)
      if (index === -1) {
        return HttpResponse.json(
          {
            status: 404,
            title: 'Not Found',
            code: 'ROLE_NOT_FOUND',
            detail: 'Role not found',
          },
          {
            status: 404,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        )
      }

      const body = (await request.json().catch(() => null)) as {
        name?: unknown
        description?: unknown
        featuresId?: unknown
        isActive?: unknown
      } | null
      const name = typeof body?.name === 'string' ? body.name.trim() : ''
      const description =
        typeof body?.description === 'string' ? body.description.trim() : null
      const featuresId = Array.isArray(body?.featuresId)
        ? body.featuresId.map(String)
        : []

      const duplicate = mockRoles.some(
        (role) =>
          String(role.id) !== roleId &&
          role.name.trim().toLowerCase() === name.toLowerCase(),
      )
      if (duplicate) {
        return HttpResponse.json(
          {
            status: 400,
            title: 'Bad Request',
            code: 'DUPLICATE_ROLE_NAME',
            detail: 'Role name already exists',
          },
          {
            status: 400,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        )
      }

      const existing = mockRoles[index]
      const now = new Date().toISOString()
      const updated: MockRoleRecord = {
        ...existing,
        name: name || existing.name,
        description,
        featureCount: featuresId.length,
        grantedFeatureIds: featuresId,
        status:
          typeof body?.isActive === 'boolean' ? body.isActive : existing.status,
        lastModifiedDate: now,
        modifiedBy: 'actor.admin',
      }
      const nextRoles = [...mockRoles]
      nextRoles[index] = updated
      setMockRoles(nextRoles)

      return HttpResponse.json({
        data: toMockRoleDetailData(updated),
        meta: { timestamp: now },
      })
    },
  ),
  http.delete('*/api/v2/user-management/roles/:roleId', ({ params }) => {
    const roleId = String(params.roleId)
    const mockRoles = getMockRoles()
    const index = mockRoles.findIndex((item) => String(item.id) === roleId)
    if (index === -1) {
      return HttpResponse.json(
        {
          status: 404,
          title: 'Not Found',
          code: 'ROLE_NOT_FOUND',
          detail: 'Role not found',
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const removed = mockRoles[index]
    setMockRoles(mockRoles.filter((item) => String(item.id) !== roleId))

    return HttpResponse.json({
      data: removed.name,
      meta: { timestamp: new Date().toISOString() },
    })
  }),
  http.get('*/api/v2/user-management/roles', ({ request }) => {
    const url = new URL(request.url)
    const rawPage = Number(url.searchParams.get('page') ?? 0)
    const page =
      Number.isFinite(rawPage) && rawPage >= 0 ? Math.trunc(rawPage) : 0
    const rawSize = Number(url.searchParams.get('size') ?? 10)
    const size =
      Number.isFinite(rawSize) && rawSize > 0 ? Math.trunc(rawSize) : 10
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
    const status = (url.searchParams.get('status') ?? '').trim().toUpperCase()

    let filtered = [...getMockRoles()]
    if (search) {
      filtered = filtered.filter(
        (role) =>
          role.name.toLowerCase().includes(search) ||
          (role.description ?? '').toLowerCase().includes(search),
      )
    }
    if (status === 'ACTIVE') {
      filtered = filtered.filter((role) => role.status === true)
    } else if (status === 'INACTIVE') {
      filtered = filtered.filter((role) => role.status === false)
    }

    const totalElements = filtered.length
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size)
    const startIndex = page * size
    const content = filtered
      .slice(startIndex, startIndex + size)
      .map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        assignedUsers: role.assignedUsers,
        featureCount: role.featureCount,
        status: role.status,
        lastModifiedDate: role.lastModifiedDate,
      }))

    return HttpResponse.json({
      data: {
        content,
        pageMeta: {
          page,
          size,
          totalElements,
          totalPages,
        },
      },
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
]

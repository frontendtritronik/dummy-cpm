import { HttpResponse, http } from 'msw/http'
import { authFixtures } from '@/features/auth/mocks/auth.fixtures'
import {
  adjustMockRoleAssignedUsers,
  findMockRoleById,
  removeUserFromRoleAssignment,
  resetMockUsersByRoleStore,
  syncUserInRoleAssignment,
} from '@/features/roles/mocks/roles.store'
import { userFixtures } from './users.fixtures'

interface MockUserRecord {
  id: string
  fullName: string | null
  username: string
  email: string
  role: string
  status: string
  loginMethod: string
  enabled: boolean
  phone: string | null
  lastLoggedIn: string | null
  organization: string | null
  department: string | null
  position: string | null
  createdBy: string
  createdDate: string
  lastUpdatedBy: string
  lastUpdatedDate: string
  pictFileName: string | null
  pictUrl: string | null
  roleId: string
}

function cloneSeedUsers(): MockUserRecord[] {
  return userFixtures.users.map((user) => ({ ...user }))
}

let mockUsers: MockUserRecord[] = cloneSeedUsers()

export function resetMockUsersStore(): void {
  mockUsers = cloneSeedUsers()
  resetMockUsersByRoleStore()
}

function extractTrailingDigits(value: string): number {
  const end = value.length
  let start = end
  while (start > 0) {
    const code = value.codePointAt(start - 1) ?? 0
    if (code < 0x30 || code > 0x39) {
      break
    }
    start -= 1
  }
  if (start === end) return 0
  const parsed = Number(value.slice(start, end))
  return Number.isFinite(parsed) ? parsed : 0
}

function toUserListItemDto(
  record: MockUserRecord,
): Omit<MockUserRecord, 'roleId'> {
  const clone: Partial<MockUserRecord> & Omit<MockUserRecord, 'roleId'> = {
    ...record,
  }
  delete clone.roleId
  return clone
}

function readTrimmedStringField(
  body: Record<string, unknown> | null,
  key: string,
): string {
  const val = body?.[key]
  return typeof val === 'string' ? val.trim() : ''
}

function validateEditableUserPayload(
  body: Record<string, unknown> | null,
  excludeUserId?: string,
) {
  const email = readTrimmedStringField(body, 'email')
  const phone = readTrimmedStringField(body, 'phone')
  const organization = readTrimmedStringField(body, 'organization')
  const department = readTrimmedStringField(body, 'department')
  const position = readTrimmedStringField(body, 'position')
  const rawRole = body?.role

  const invalidParams: Array<{ field: string; message: string }> = []
  const matchedRole =
    typeof rawRole === 'number' && Number.isSafeInteger(rawRole) && rawRole > 0
      ? findMockRoleById(rawRole)
      : undefined
  if (!matchedRole) {
    invalidParams.push({
      field: 'role',
      message: 'Selected role does not exist',
    })
  }
  if (!email) {
    invalidParams.push({ field: 'email', message: 'Email is required' })
  }
  if (!phone || !/^\+62\d{7,15}$/.test(phone)) {
    invalidParams.push({
      field: 'phone',
      message: 'Phone number must start with +62 followed by digits',
    })
  }
  if (!organization) {
    invalidParams.push({
      field: 'organization',
      message: 'Organization is required',
    })
  }
  if (!department) {
    invalidParams.push({
      field: 'department',
      message: 'Department is required',
    })
  }
  if (!position) {
    invalidParams.push({
      field: 'position',
      message: 'Position is required',
    })
  }
  if (
    email &&
    mockUsers.some(
      (existing) =>
        existing.id !== excludeUserId &&
        existing.email.toLowerCase() === email.toLowerCase(),
    )
  ) {
    invalidParams.push({
      field: 'email',
      message: 'Email already exists.',
    })
  }

  return {
    email,
    phone,
    organization,
    department,
    position,
    matchedRole,
    invalidParams,
  }
}

function buildValidationProblemResponse(
  instance: string,
  invalidParams: Array<{ field: string; message: string }>,
  timestamp: string,
) {
  return HttpResponse.json(
    {
      type: '/validation-error',
      title: 'Bad Request',
      status: 400,
      detail: 'Invalid input',
      instance,
      code: 'INVALID_INPUT',
      meta: { timestamp },
      invalidParams,
    },
    {
      status: 400,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  )
}

function isMockOwnUser(user: MockUserRecord): boolean {
  return (
    user.id === authFixtures.profileSuccess.data.id ||
    user.username.toLowerCase() ===
      authFixtures.profileSuccess.data.username.toLowerCase()
  )
}

function syncUserToRoleStore(user: MockUserRecord): void {
  syncUserInRoleAssignment(user.roleId, {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone,
    status: user.status,
    isEnabled: String(user.enabled),
  })
}

export const userHandlers = [
  http.get('*/api/v2/user-management/users/filters', () => {
    return HttpResponse.json({
      data: userFixtures.filterOptions,
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
  http.get('*/api/v2/user-management/users/role/:userId', ({ params }) => {
    const userId = String(params.userId)
    const user = mockUsers.find((item) => item.id === userId)
    if (!user) {
      return HttpResponse.json(
        { code: 404, detail: 'User not found' },
        { status: 404 },
      )
    }

    const grantedOverrides: Record<string, boolean> =
      user.role === 'Administrator'
        ? {
            'f-act-2': true,
            'f-feat-2': true,
            'f-role-2': true,
            'f-role-3': true,
            'f-user-2': true,
            'f-user-3': true,
            'f-user-4': true,
          }
        : {}

    const userRoleAccess = userFixtures.roleAccessCatalog.map((categoryMap) => {
      const entries = Object.entries(categoryMap).map(([category, items]) => [
        category,
        items.map((item) => ({
          ...item,
          isGranted: grantedOverrides[item.featureId] ?? item.isGranted,
        })),
      ])
      return Object.fromEntries(entries)
    })

    return HttpResponse.json({
      data: {
        roleId: user.roleId,
        roleName: user.role,
        userRoleAccess,
      },
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
  http.get('*/api/v2/user-management/users/:userId', ({ params }) => {
    const userId = String(params.userId)
    const user = mockUsers.find((item) => item.id === userId)
    if (!user) {
      return HttpResponse.json(
        { code: 404, detail: 'User not found' },
        { status: 404 },
      )
    }

    return HttpResponse.json({
      data: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        status: user.status,
        isEnabled: String(user.enabled),
      },
      meta: { timestamp: '2026-11-24T02:00:00Z' },
    })
  }),
  http.post('*/api/v2/user-management/users', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null
    const now = new Date().toISOString()

    const username = readTrimmedStringField(body, 'username')
    const fullName = readTrimmedStringField(body, 'fullName')
    const loginMethod = readTrimmedStringField(body, 'loginMethod')
    const isSendActivationLink = body?.isSendActivationLink

    const {
      email,
      phone,
      organization,
      department,
      position,
      matchedRole,
      invalidParams,
    } = validateEditableUserPayload(body)

    if (!username) {
      invalidParams.push({ field: 'username', message: 'Username is required' })
    }
    if (loginMethod !== 'LDAP' && loginMethod !== 'LOCAL') {
      invalidParams.push({
        field: 'loginMethod',
        message: 'Login method must be LDAP or LOCAL',
      })
    }
    if (!fullName) {
      invalidParams.push({
        field: 'fullName',
        message: 'Full name is required',
      })
    }
    if (typeof isSendActivationLink !== 'boolean') {
      invalidParams.push({
        field: 'isSendActivationLink',
        message: 'isSendActivationLink must be boolean',
      })
    }

    if (
      username &&
      mockUsers.some(
        (existing) =>
          existing.username.toLowerCase() === username.toLowerCase(),
      )
    ) {
      invalidParams.push({
        field: 'username',
        message: 'Username already exists.',
      })
    }

    if (invalidParams.length > 0 || !matchedRole) {
      return buildValidationProblemResponse(
        '/api/v2/user-management/users',
        invalidParams,
        now,
      )
    }

    const nextIdNumber =
      mockUsers.reduce(
        (max, item) => Math.max(max, extractTrailingDigits(item.id)),
        2000,
      ) + 1
    const createdId = String(nextIdNumber)
    const status = isSendActivationLink ? 'PENDING' : 'ACTIVE'

    const createdUser: MockUserRecord = {
      id: createdId,
      fullName,
      username,
      email,
      role: matchedRole.name,
      status,
      loginMethod,
      enabled: true,
      phone,
      lastLoggedIn: null,
      organization,
      department,
      position,
      createdBy: 'actor.admin',
      createdDate: now,
      lastUpdatedBy: 'actor.admin',
      lastUpdatedDate: now,
      pictFileName: null,
      pictUrl: null,
      roleId: String(matchedRole.id),
    }

    mockUsers = [createdUser, ...mockUsers]
    adjustMockRoleAssignedUsers(matchedRole.id, 1)
    syncUserToRoleStore(createdUser)

    return HttpResponse.json({
      data: {
        id: createdId,
        fullName,
        username,
        email,
        phone,
        status,
        isEnabled: 'true',
      },
      meta: { timestamp: now },
    })
  }),
  http.put('*/api/v2/user-management/users/status/:userId', ({ params }) => {
    const userId = String(params.userId)
    const now = new Date().toISOString()
    const userIndex = mockUsers.findIndex((item) => item.id === userId)
    if (userIndex === -1) {
      return HttpResponse.json(
        {
          type: '/not-found',
          title: 'Not Found',
          status: 404,
          code: 'USER_NOT_FOUND',
          detail: 'User not found',
          meta: { timestamp: now },
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const target = mockUsers[userIndex]
    if (isMockOwnUser(target)) {
      return HttpResponse.json(
        {
          type: '/forbidden',
          title: 'Forbidden',
          status: 403,
          code: 'SELF_STATUS_CHANGE_FORBIDDEN',
          detail: 'Cannot change status of your own account.',
          meta: { timestamp: now },
        },
        {
          status: 403,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const currentStatus = target.status.toUpperCase()
    let nextStatus: string
    let nextEnabled: boolean
    let responseMessage: string

    if (currentStatus === 'PENDING') {
      nextStatus = 'ACTIVE'
      nextEnabled = true
      responseMessage = 'User Account Activated'
    } else if (currentStatus === 'ACTIVE') {
      nextStatus = 'INACTIVE'
      nextEnabled = false
      responseMessage = 'User Account Deactivated'
    } else if (currentStatus === 'INACTIVE') {
      nextStatus = 'ACTIVE'
      nextEnabled = true
      responseMessage = 'User Reactivation Email Sent'
    } else {
      return HttpResponse.json(
        {
          type: '/validation-error',
          title: 'Bad Request',
          status: 400,
          code: 'UNSUPPORTED_USER_STATUS',
          detail: 'Unsupported user status transition.',
          meta: { timestamp: now },
        },
        {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    const updatedUser: MockUserRecord = {
      ...target,
      status: nextStatus,
      enabled: nextEnabled,
      lastUpdatedDate: now,
      lastUpdatedBy: 'actor.admin',
    }
    mockUsers[userIndex] = updatedUser
    syncUserToRoleStore(updatedUser)

    return HttpResponse.json({
      data: responseMessage,
      meta: { timestamp: now },
    })
  }),
  http.put(
    '*/api/v2/user-management/users/:userId',
    async ({ params, request }) => {
      const userId = String(params.userId)
      const now = new Date().toISOString()
      const userIndex = mockUsers.findIndex((item) => item.id === userId)
      if (userIndex === -1) {
        return HttpResponse.json(
          {
            type: '/not-found',
            title: 'Not Found',
            status: 404,
            code: 'USER_NOT_FOUND',
            detail: 'User not found',
            meta: { timestamp: now },
          },
          {
            status: 404,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        )
      }

      const target = mockUsers[userIndex]
      if (isMockOwnUser(target)) {
        return HttpResponse.json(
          {
            type: '/forbidden',
            title: 'Forbidden',
            status: 403,
            code: 'SELF_EDIT_FORBIDDEN',
            detail: 'Cannot edit your own account.',
            meta: { timestamp: now },
          },
          {
            status: 403,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        )
      }

      const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
      > | null

      const {
        email,
        phone,
        organization,
        department,
        position,
        matchedRole,
        invalidParams,
      } = validateEditableUserPayload(body, userId)

      if (invalidParams.length > 0 || !matchedRole) {
        return buildValidationProblemResponse(
          `/api/v2/user-management/users/${userId}`,
          invalidParams,
          now,
        )
      }

      const oldRoleId = target.roleId
      const newRoleId = String(matchedRole.id)
      const updatedUser: MockUserRecord = {
        ...target,
        role: matchedRole.name,
        roleId: newRoleId,
        email,
        phone,
        organization,
        department,
        position,
        lastUpdatedBy: 'actor.admin',
        lastUpdatedDate: now,
      }
      mockUsers[userIndex] = updatedUser

      if (oldRoleId !== newRoleId) {
        removeUserFromRoleAssignment(userId, oldRoleId)
        adjustMockRoleAssignedUsers(matchedRole.id, 1)
      }
      syncUserToRoleStore(updatedUser)

      return HttpResponse.json({
        data: {
          id: updatedUser.id,
          fullName: updatedUser.fullName,
          username: updatedUser.username,
          email: updatedUser.email,
          phone: updatedUser.phone,
          status: updatedUser.status,
          isEnabled: String(updatedUser.enabled),
        },
        meta: { timestamp: now },
      })
    },
  ),
  http.delete('*/api/v2/user-management/users/:userId', ({ params }) => {
    const userId = String(params.userId)
    const now = new Date().toISOString()
    const target = mockUsers.find((item) => item.id === userId)
    if (!target) {
      return HttpResponse.json(
        {
          type: '/not-found',
          title: 'Not Found',
          status: 404,
          code: 'USER_NOT_FOUND',
          detail: 'User not found',
          meta: { timestamp: now },
        },
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }

    mockUsers = mockUsers.filter((item) => item.id !== userId)
    removeUserFromRoleAssignment(userId, target.roleId)

    return HttpResponse.json({
      data: null,
      meta: { timestamp: now },
    })
  }),
  http.get('*/api/v2/user-management/users', ({ request }) => {
    const url = new URL(request.url)
    const rawPage = Number(url.searchParams.get('page') ?? 0)
    const page =
      Number.isFinite(rawPage) && rawPage >= 0 ? Math.trunc(rawPage) : 0
    const rawSize = Number(url.searchParams.get('size') ?? 10)
    const size =
      Number.isFinite(rawSize) && rawSize > 0 ? Math.trunc(rawSize) : 10
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
    const status = (url.searchParams.get('status') ?? '').trim().toUpperCase()
    const role = (url.searchParams.get('role') ?? '').trim()
    const sortBy = (url.searchParams.get('sortBy') ?? '').trim()
    const sortDir =
      (url.searchParams.get('sortDir') ?? 'ASC').trim().toUpperCase() === 'DESC'
        ? -1
        : 1

    let filtered = [...mockUsers]
    if (search) {
      filtered = filtered.filter(
        (user) =>
          (user.fullName ?? '').toLowerCase().includes(search) ||
          user.username.toLowerCase().includes(search) ||
          user.email.toLowerCase().includes(search),
      )
    }
    if (status) {
      filtered = filtered.filter((user) => user.status.toUpperCase() === status)
    }
    if (role) {
      filtered = filtered.filter((user) => user.role === role)
    }

    if (sortBy) {
      filtered.sort((a, b) => {
        const readSortValue = (item: MockUserRecord): string => {
          switch (sortBy) {
            case 'fullName':
              return (item.fullName ?? '').toLowerCase()
            case 'user':
              return item.username.toLowerCase()
            case 'role':
              return item.role.toLowerCase()
            case 'status':
              return item.status.toLowerCase()
            case 'lastLoggedIn':
              return item.lastLoggedIn ?? ''
            default:
              return ''
          }
        }
        const valA = readSortValue(a)
        const valB = readSortValue(b)
        return valA.localeCompare(valB) * sortDir
      })
    }

    const totalElements = filtered.length
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size)
    const startIndex = page * size
    const content = filtered
      .slice(startIndex, startIndex + size)
      .map(toUserListItemDto)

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

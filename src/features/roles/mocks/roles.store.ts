import { roleFixtures } from './roles.fixtures'

export interface MockRoleRecord {
  id: number
  name: string
  description: string | null
  assignedUsers: number
  featureCount: number
  status: boolean | null
  createdDate: string
  createdBy: string
  lastModifiedDate: string
  modifiedBy: string | null
  grantedFeatureIds: string[]
}

export type MockRoleAssignedUserRecord =
  (typeof roleFixtures.usersByRole)[string][number]

function cloneSeedRoles(): MockRoleRecord[] {
  return roleFixtures.roles.map((role) => ({
    ...role,
    grantedFeatureIds: [...role.grantedFeatureIds],
  }))
}

function cloneSeedUsersByRole(): Record<string, MockRoleAssignedUserRecord[]> {
  const entries = Object.entries(roleFixtures.usersByRole).map(
    ([roleId, users]) => [roleId, users.map((user) => ({ ...user }))],
  )
  return Object.fromEntries(entries)
}

let mockRoles: MockRoleRecord[] = cloneSeedRoles()
let mockUsersByRole: Record<string, MockRoleAssignedUserRecord[]> =
  cloneSeedUsersByRole()

export function getMockRoles(): MockRoleRecord[] {
  return mockRoles
}

export function setMockRoles(nextRoles: MockRoleRecord[]): void {
  mockRoles = nextRoles
}

export function findMockRoleById(
  roleId: string | number,
): MockRoleRecord | undefined {
  const target = String(roleId)
  return mockRoles.find((role) => String(role.id) === target)
}

export function getMockUsersByRole(
  roleId: string,
): MockRoleAssignedUserRecord[] {
  return mockUsersByRole[roleId] ?? []
}

export function resetMockRolesStore(): void {
  mockRoles = cloneSeedRoles()
  mockUsersByRole = cloneSeedUsersByRole()
}

export function resetMockUsersByRoleStore(): void {
  mockUsersByRole = cloneSeedUsersByRole()
}

export function adjustMockRoleAssignedUsers(
  roleId: string | number,
  delta: number,
): void {
  const role = findMockRoleById(roleId)
  if (role) {
    role.assignedUsers = Math.max(0, role.assignedUsers + delta)
  }
}

export function removeUserFromRoleAssignment(
  userId: string,
  roleId: string,
): void {
  adjustMockRoleAssignedUsers(roleId, -1)
  const existing = mockUsersByRole[roleId]
  if (existing) {
    mockUsersByRole[roleId] = existing.filter((entry) => entry.id !== userId)
  }
}

export function syncUserInRoleAssignment(
  roleId: string,
  record: MockRoleAssignedUserRecord,
): void {
  const existing = mockUsersByRole[roleId] ?? []
  const index = existing.findIndex((entry) => entry.id === record.id)
  if (index >= 0) {
    const next = [...existing]
    next[index] = record
    mockUsersByRole[roleId] = next
  } else {
    mockUsersByRole[roleId] = [record, ...existing]
  }
}

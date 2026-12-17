import { describe, expect, it } from 'vitest'
import {
  resolveRoleIsActiveFlag,
  toCreateRoleRequestDto,
  toGroupedFeatureCategories,
  toPageMetaModel,
  toRoleAssignedUsersModel,
  toRoleDetailModel,
  toRoleFeatureCategoriesFromMatrix,
  toRoleFilterOptionsModel,
  toRoleGrantedFeatureIds,
  toRoleListModel,
  toRoleLookupModel,
  toRolePrivilegesMatrix,
  toUpdateRoleRequestDto,
} from './roles.adapter'

describe('roles.adapter', () => {
  it('maps role list DTO with 0-based API page, boolean/null status, assignedUsers, and lastModifiedDate', () => {
    const result = toRoleListModel(
      {
        data: {
          content: [
            {
              id: 1001,
              name: '  Audit Reviewer ',
              description: null,
              assignedUsers: 4,
              featureCount: 12,
              status: null,
              lastModifiedDate: '2026-11-24T01:00:00Z',
            },
            {
              id: 1002,
              name: 'Viewer',
              description: '   ',
              assignedUsers: 86,
              featureCount: 2,
              status: false,
              lastModifiedDate: '2026-11-23T01:00:00Z',
            },
            {
              id: 1003,
              name: 'Operator',
              description: 'Ops team',
              assignedUsers: -2,
              featureCount: null,
              status: true,
              lastModifiedDate: null,
            },
          ],
          pageMeta: {
            page: 0,
            size: 10,
            totalElements: 3,
            totalPages: 1,
          },
        },
        meta: { timestamp: '2026-11-24T02:00:00Z' },
      },
      1,
      10,
    )

    expect(result.items).toEqual([
      {
        id: '1001',
        name: 'Audit Reviewer',
        description: null,
        featureCount: 12,
        userCount: 4,
        status: null,
        updatedAt: '2026-11-24T01:00:00Z',
      },
      {
        id: '1002',
        name: 'Viewer',
        description: null,
        featureCount: 2,
        userCount: 86,
        status: 'INACTIVE',
        updatedAt: '2026-11-23T01:00:00Z',
      },
      {
        id: '1003',
        name: 'Operator',
        description: 'Ops team',
        featureCount: 0,
        userCount: 0,
        status: 'ACTIVE',
        updatedAt: null,
      },
    ])
    expect(result.pageMeta).toEqual({
      page: 1,
      size: 10,
      totalElements: 3,
      totalPages: 1,
    })
  })

  it('converts 0-based backend pageMeta to 1-based UI page and preserves totalPages = 0', () => {
    expect(
      toPageMetaModel(
        { page: 0, size: 10, totalElements: 0, totalPages: 0 },
        1,
        10,
        0,
      ),
    ).toEqual({
      page: 1,
      size: 10,
      totalElements: 0,
      totalPages: 0,
    })

    expect(
      toPageMetaModel(
        { page: 2, size: 25, totalElements: 60, totalPages: 3 },
        1,
        10,
        25,
      ),
    ).toEqual({
      page: 3,
      size: 25,
      totalElements: 60,
      totalPages: 3,
    })
  })

  it('deduplicates role filter status options cleanly', () => {
    const result = toRoleFilterOptionsModel({
      data: { status: ['ACTIVE', 'ACTIVE', null, ' ', 'INACTIVE'] },
    })

    expect(result.statuses).toEqual(['ACTIVE', 'INACTIVE'])
  })

  it('maps role detail DTO with createdDate, modifiedBy, lastModifiedDate, and nullable isActive', () => {
    expect(
      toRoleDetailModel({
        data: {
          id: 1001,
          name: 'Role Contoh',
          description: null,
          createdBy: 'actor.contoh',
          createdDate: '2026-11-20T01:00:00Z',
          modifiedBy: 'actor.editor',
          lastModifiedDate: '2026-11-24T01:00:00Z',
          isActive: null,
          userCount: 1,
          featureCount: 1,
        },
        meta: { timestamp: '2026-11-24T02:00:00Z' },
      }),
    ).toEqual({
      id: '1001',
      name: 'Role Contoh',
      description: null,
      userCount: 1,
      featureCount: 1,
      status: null,
      createdAt: '2026-11-20T01:00:00Z',
      createdBy: 'actor.contoh',
      updatedAt: '2026-11-24T01:00:00Z',
      updatedBy: 'actor.editor',
    })
  })

  it('maps Array<Record<string, RoleFeature[]>> privileges matrix with 0, partial, and empty catalog states', () => {
    const partialMatrix = toRolePrivilegesMatrix({
      data: [
        {
          'User Management': [
            { featureId: '2001', featureName: 'Read User', isGranted: true },
            {
              featureId: '2002',
              featureName: 'Create User',
              isGranted: false,
            },
          ],
        },
        {
          'Role Management': [
            { featureId: '1001', featureName: 'Read Role', isGranted: false },
          ],
        },
      ],
    })

    expect(partialMatrix).toEqual({
      groups: [
        {
          id: 'User Management',
          name: 'User Management',
          grantedCount: 1,
          totalCount: 2,
          items: [
            { id: '2001', name: 'Read User', isGranted: true },
            { id: '2002', name: 'Create User', isGranted: false },
          ],
        },
        {
          id: 'Role Management',
          name: 'Role Management',
          grantedCount: 0,
          totalCount: 1,
          items: [{ id: '1001', name: 'Read Role', isGranted: false }],
        },
      ],
      grantedCount: 1,
      totalCount: 3,
    })

    const zeroGranted = toRolePrivilegesMatrix({
      data: [
        {
          Dashboard: [
            {
              featureId: '3001',
              featureName: 'View Dashboard',
              isGranted: false,
            },
          ],
        },
      ],
    })
    expect(zeroGranted.grantedCount).toBe(0)
    expect(zeroGranted.totalCount).toBe(1)

    expect(toRolePrivilegesMatrix({ data: [] })).toEqual({
      groups: [],
      grantedCount: 0,
      totalCount: 0,
    })
  })

  it('maps assigned users using status field directly rather than string isEnabled', () => {
    const result = toRoleAssignedUsersModel(
      {
        data: {
          content: [
            {
              id: 'user-sintetis-001',
              fullName: 'User Contoh',
              username: 'user.contoh',
              email: 'user@example.invalid',
              phone: null,
              status: 'ACTIVE',
              isEnabled: 'false',
            },
            {
              id: 'user-sintetis-002',
              fullName: null,
              username: 'user.dua',
              email: 'dua@example.invalid',
              phone: '+62-811-0000-002',
              status: 'INACTIVE',
              isEnabled: 'true',
            },
          ],
          pageMeta: { page: 0, size: 10, totalElements: 2, totalPages: 1 },
        },
      },
      1,
      10,
    )

    expect(result.items).toEqual([
      {
        id: 'user-sintetis-001',
        fullName: 'User Contoh',
        username: 'user.contoh',
        email: 'user@example.invalid',
        phone: null,
        status: 'ACTIVE',
      },
      {
        id: 'user-sintetis-002',
        fullName: null,
        username: 'user.dua',
        email: 'dua@example.invalid',
        phone: '+62-811-0000-002',
        status: 'INACTIVE',
      },
    ])
    expect(result.pageMeta.page).toBe(1)
  })

  it('throws on malformed payloads instead of coercing failures into empty lists', () => {
    expect(() =>
      toRoleListModel({ data: { content: null } } as never),
    ).toThrow()
    expect(() => toRoleDetailModel({ data: {} as never })).toThrow()
    expect(() =>
      toRolePrivilegesMatrix({ data: { invalid: true } as never }),
    ).toThrow()
    expect(() =>
      toRoleAssignedUsersModel({ data: { content: null } } as never),
    ).toThrow()
    expect(() =>
      toGroupedFeatureCategories({ data: { invalid: true } as never }),
    ).toThrow()
  })

  it('maps grouped features catalog dynamically across arbitrary categories', () => {
    const categories = toGroupedFeatureCategories({
      data: [
        {
          category: 'Audit Logs',
          features: [
            {
              id: 3001,
              featureName: 'View Audit',
              description: null,
              category: 'Audit Logs',
            },
            {
              id: '3002',
              featureName: 'Export Audit',
              description: 'Export CSV',
              category: 'Audit Logs',
            },
          ],
        },
        {
          category: 'User Management',
          features: [
            {
              id: 2001,
              featureName: 'Read User',
              description: null,
              category: 'User Management',
            },
          ],
        },
      ],
    })

    expect(categories).toEqual([
      {
        id: 'Audit Logs',
        name: 'Audit Logs',
        features: [
          {
            id: 3001,
            name: 'View Audit',
            description: null,
            category: 'Audit Logs',
          },
          {
            id: 3002,
            name: 'Export Audit',
            description: 'Export CSV',
            category: 'Audit Logs',
          },
        ],
      },
      {
        id: 'User Management',
        name: 'User Management',
        features: [
          {
            id: 2001,
            name: 'Read User',
            description: null,
            category: 'User Management',
          },
        ],
      },
    ])
  })

  it('extracts numeric granted IDs and categories from role privileges matrix', () => {
    const matrix = toRolePrivilegesMatrix({
      data: [
        {
          'Custom Group': [
            { featureId: '3001', featureName: 'View Audit', isGranted: true },
            { featureId: '3002', featureName: 'Edit Audit', isGranted: false },
          ],
        },
      ],
    })

    expect(toRoleFeatureCategoriesFromMatrix(matrix)).toEqual([
      {
        id: 'Custom Group',
        name: 'Custom Group',
        features: [
          {
            id: 3001,
            name: 'View Audit',
            description: null,
            category: 'Custom Group',
          },
          {
            id: 3002,
            name: 'Edit Audit',
            description: null,
            category: 'Custom Group',
          },
        ],
      },
    ])
    expect(toRoleGrantedFeatureIds(matrix)).toEqual([3001])
  })

  it('builds create/update mutation payloads and preserves nullable isActive on edit', () => {
    expect(
      toCreateRoleRequestDto({
        name: '  Compliance Lead  ',
        description: '  Reviews policies  ',
        featuresId: [3001, 2001, 3001],
      }),
    ).toEqual({
      name: 'Compliance Lead',
      description: 'Reviews policies',
      featuresId: [3001, 2001],
      isActive: true,
    })

    expect(
      resolveRoleIsActiveFlag({
        id: '1',
        name: 'A',
        description: null,
        userCount: 0,
        featureCount: 1,
        status: null,
        createdAt: null,
        createdBy: null,
        updatedAt: null,
        updatedBy: null,
      }),
    ).toBeNull()

    expect(
      toUpdateRoleRequestDto({
        roleId: '1006',
        name: ' Support ',
        description: ' Updated ',
        featuresId: [1001],
        isActive: null,
      }),
    ).toEqual({
      name: 'Support',
      description: 'Updated',
      featuresId: [1001],
    })

    expect(
      toUpdateRoleRequestDto({
        roleId: '1002',
        name: 'Manager',
        description: 'Updated',
        featuresId: [1001],
        isActive: false,
      }),
    ).toEqual({
      name: 'Manager',
      description: 'Updated',
      featuresId: [1001],
      isActive: false,
    })
  })

  it('maps role lookup DTO with safe positive integer IDs and strict pageMeta', () => {
    const result = toRoleLookupModel({
      data: {
        content: [
          { id: 1001, name: '  Operator  ', status: true },
          { id: 1002, name: 'Viewer', status: null },
        ],
        pageMeta: { page: 0, size: 10, totalElements: 12, totalPages: 2 },
      },
      meta: { timestamp: '2026-11-26T00:00:00Z' },
    })

    expect(result).toEqual({
      items: [
        { id: '1001', name: 'Operator', status: 'ACTIVE' },
        { id: '1002', name: 'Viewer', status: null },
      ],
      pageMeta: { page: 1, size: 10, totalElements: 12, totalPages: 2 },
    })
  })

  it('rejects non-integer, unsafe, non-positive, empty-name, and incomplete pageMeta lookup payloads', () => {
    const validMeta = { page: 0, size: 10, totalElements: 1, totalPages: 1 }

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: '1001', name: 'Operator' }] as never,
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: 1001.5, name: 'Operator' }],
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: 0, name: 'Operator' }],
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: -1, name: 'Operator' }],
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: Number.MAX_SAFE_INTEGER + 1, name: 'Operator' }],
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: 1001, name: '   ' }],
          pageMeta: validMeta,
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: 1001, name: 'Operator' }],
          pageMeta: { page: 0, size: 10, totalElements: 1 },
        },
      }),
    ).toThrow(TypeError)

    expect(() =>
      toRoleLookupModel({
        data: {
          content: [{ id: 1001, name: 'Operator' }],
          pageMeta: { page: 0, size: 0, totalElements: 1, totalPages: 1 },
        },
      }),
    ).toThrow(TypeError)
  })
})

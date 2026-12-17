import { describe, expect, it } from 'vitest'
import {
  isOwnUserAccount,
  mapUserSortFieldToApi,
  normalizePhoneWithCountryCode,
  parsePositiveRoleId,
  resolveUserStatusAction,
  stripIndonesianCountryCodePrefix,
  toCreatedUserModel,
  toCreateUserRequestDto,
  toDeleteUserResultModel,
  toToggleUserStatusResultModel,
  toUpdatedUserModel,
  toUpdateUserRequestDto,
  toUserDetailModel,
  toUserFilterOptionsModel,
  toUserListModel,
  toUserPageMetaModel,
  toUserRoleAccessModel,
} from './users.adapter'

describe('users.adapter', () => {
  it('maps user list DTO with 0-based page, nullable fields, and status independent of enabled', () => {
    const result = toUserListModel(
      {
        data: {
          content: [
            {
              id: 'user-1',
              fullName: null,
              username: '  budi.santoso  ',
              email: 'budi@example.test',
              role: 'Supervisor',
              status: 'PENDING',
              loginMethod: 'ldap',
              enabled: true,
              phone: null,
              lastLoggedIn: null,
              organization: null,
              department: null,
              position: null,
              createdBy: 'system',
              createdDate: '2026-11-20T01:00:00Z',
              lastUpdatedBy: 'admin.ops',
              lastUpdatedDate: '2026-11-24T01:00:00Z',
              pictFileName: null,
              pictUrl: null,
            },
            {
              id: 2,
              fullName: '  Siti Rahayu ',
              username: 'siti.rahayu',
              email: 'siti@example.test',
              role: 'Viewer',
              status: 'INACTIVE',
              loginMethod: 'LOCAL',
              enabled: true,
              phone: '+62811000111',
              organization: '  Tritronik ',
              department: 'Engineering',
              position: 'Developer',
              lastLoggedIn: '2026-11-24T05:30:00Z',
              createdBy: 'admin',
              createdDate: '2026-11-19T02:00:00Z',
              lastUpdatedBy: 'admin',
              lastUpdatedDate: '2026-11-24T03:00:00Z',
            },
          ],
          pageMeta: {
            page: 0,
            size: 10,
            totalElements: 2,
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
        id: 'user-1',
        fullName: null,
        username: 'budi.santoso',
        email: 'budi@example.test',
        role: 'Supervisor',
        status: 'PENDING',
        loginMethod: 'LDAP',
        phone: null,
        organization: null,
        department: null,
        position: null,
        lastLoggedIn: null,
        createdBy: 'system',
        createdAt: '2026-11-20T01:00:00Z',
        updatedBy: 'admin.ops',
        updatedAt: '2026-11-24T01:00:00Z',
      },
      {
        id: '2',
        fullName: 'Siti Rahayu',
        username: 'siti.rahayu',
        email: 'siti@example.test',
        role: 'Viewer',
        status: 'INACTIVE',
        loginMethod: 'LOCAL',
        phone: '+62811000111',
        organization: 'Tritronik',
        department: 'Engineering',
        position: 'Developer',
        lastLoggedIn: '2026-11-24T05:30:00Z',
        createdBy: 'admin',
        createdAt: '2026-11-19T02:00:00Z',
        updatedBy: 'admin',
        updatedAt: '2026-11-24T03:00:00Z',
      },
    ])
    expect(result.pageMeta).toEqual({
      page: 1,
      size: 10,
      totalElements: 2,
      totalPages: 1,
    })
  })

  it('converts 0-based backend pageMeta to 1-based UI page and preserves totalPages = 0', () => {
    expect(
      toUserPageMetaModel(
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
      toUserPageMetaModel(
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

  it('maps UI sort fields to backend sortBy values including username -> user', () => {
    expect(mapUserSortFieldToApi('fullName')).toBe('fullName')
    expect(mapUserSortFieldToApi('username')).toBe('user')
    expect(mapUserSortFieldToApi('role')).toBe('role')
    expect(mapUserSortFieldToApi('status')).toBe('status')
    expect(mapUserSortFieldToApi('lastLoggedIn')).toBe('lastLoggedIn')
    expect(mapUserSortFieldToApi(undefined)).toBeUndefined()
  })

  it('maps filter options deduplicating blank and duplicate values', () => {
    expect(
      toUserFilterOptionsModel({
        data: {
          status: ['ACTIVE', '  ', 'ACTIVE', 'INACTIVE', 'PENDING', null],
          role: ['Supervisor', 'Viewer', 'Supervisor', null],
        },
      }),
    ).toEqual({
      statuses: ['ACTIVE', 'INACTIVE', 'PENDING'],
      roles: ['Supervisor', 'Viewer'],
    })
  })

  it('maps user detail without deriving status from isEnabled', () => {
    expect(
      toUserDetailModel({
        data: {
          id: 'user-1',
          fullName: '  ',
          username: 'budi.santoso',
          email: 'budi@example.test',
          phone: null,
          status: 'INACTIVE',
          isEnabled: 'true',
        },
      }),
    ).toEqual({
      id: 'user-1',
      fullName: null,
      username: 'budi.santoso',
      email: 'budi@example.test',
      phone: null,
      status: 'INACTIVE',
    })
  })

  it('maps userRoleAccess flat categories and counts granted/total across all items including isGranted: false', () => {
    const result = toUserRoleAccessModel({
      data: {
        roleId: 'role-1',
        roleName: 'Supervisor',
        userRoleAccess: [
          {
            'User Management': [
              { featureId: 'f-1', featureName: 'Read User', isGranted: true },
              {
                featureId: 'f-2',
                featureName: 'Delete User',
                isGranted: false,
              },
            ],
          },
          {
            Dashboard: [
              {
                featureId: 'f-3',
                featureName: 'Read Dashboard',
                isGranted: true,
              },
            ],
          },
        ],
      },
    })

    expect(result).toEqual({
      roleId: 'role-1',
      roleName: 'Supervisor',
      grantedCount: 2,
      totalCount: 3,
      categories: [
        {
          id: 'User Management',
          name: 'User Management',
          grantedCount: 1,
          totalCount: 2,
          items: [
            { id: 'f-1', name: 'Read User', isGranted: true },
            { id: 'f-2', name: 'Delete User', isGranted: false },
          ],
        },
        {
          id: 'Dashboard',
          name: 'Dashboard',
          grantedCount: 1,
          totalCount: 1,
          items: [{ id: 'f-3', name: 'Read Dashboard', isGranted: true }],
        },
      ],
    })
  })

  it('throws on malformed payloads instead of silently returning empty state', () => {
    expect(() => toUserListModel({ data: { content: null } } as never)).toThrow(
      TypeError,
    )
    expect(() =>
      toUserFilterOptionsModel({ data: { status: [], role: null } } as never),
    ).toThrow(TypeError)
    expect(() => toUserDetailModel({ data: { id: '' } } as never)).toThrow(
      TypeError,
    )
    expect(() =>
      toUserRoleAccessModel({ data: { userRoleAccess: null } } as never),
    ).toThrow(TypeError)
  })

  it('preserves null for missing optional username, email, and role', () => {
    const listResult = toUserListModel({
      data: {
        content: [
          {
            id: 'user-null',
            fullName: null,
            username: ' ',
            email: null,
            role: null,
          },
        ],
      },
    })
    expect(listResult.items[0]).toMatchObject({
      id: 'user-null',
      fullName: null,
      username: null,
      email: null,
      role: null,
    })

    const detailResult = toUserDetailModel({
      data: {
        id: 'user-null',
        fullName: null,
        username: null,
        email: '',
        phone: null,
        status: null,
      },
    })
    expect(detailResult).toEqual({
      id: 'user-null',
      fullName: null,
      username: null,
      email: null,
      phone: null,
      status: null,
    })
  })

  it('validates positive safe integer role IDs before numeric conversion', () => {
    expect(parsePositiveRoleId('1001')).toBe(1001)
    expect(parsePositiveRoleId(1005)).toBe(1005)
    expect(() => parsePositiveRoleId('0')).toThrow(TypeError)
    expect(() => parsePositiveRoleId('-5')).toThrow(TypeError)
    expect(() => parsePositiveRoleId('0010')).toThrow(TypeError)
    expect(() => parsePositiveRoleId('1001.5')).toThrow(TypeError)
    expect(() => parsePositiveRoleId('1001abc')).toThrow(TypeError)
    expect(() => parsePositiveRoleId('9007199254740993')).toThrow(TypeError)
    expect(() => parsePositiveRoleId(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      TypeError,
    )
  })

  it('normalizes phone once with +62 country code and serializes LOCAL/LDAP payloads without password', () => {
    expect(normalizePhoneWithCountryCode('8123456789')).toBe('+628123456789')
    expect(normalizePhoneWithCountryCode('+62 812-3456-789')).toBe(
      '+628123456789',
    )
    expect(normalizePhoneWithCountryCode('000000000')).toBe('+62000000000')
    expect(() => normalizePhoneWithCountryCode('+18123456789')).toThrow(
      TypeError,
    )
    expect(() => normalizePhoneWithCountryCode('123')).toThrow(TypeError)

    const localDto = toCreateUserRequestDto({
      username: '  demo.local ',
      loginMethod: 'LOCAL',
      roleId: '1001',
      fullName: ' Demo User ',
      email: ' demo.local@example.invalid ',
      phone: '8123456789',
      organization: ' Example Org ',
      department: ' Operations ',
      position: ' Operator ',
    })
    expect(localDto).toEqual({
      username: 'demo.local',
      loginMethod: 'LOCAL',
      role: 1001,
      fullName: 'Demo User',
      email: 'demo.local@example.invalid',
      phone: '+628123456789',
      organization: 'Example Org',
      department: 'Operations',
      position: 'Operator',
      isSendActivationLink: true,
    })
    expect('password' in localDto).toBe(false)

    const ldapDto = toCreateUserRequestDto({
      username: 'demo.ldap',
      loginMethod: 'LDAP',
      roleId: '1002',
      fullName: 'LDAP User',
      email: 'demo.ldap@example.invalid',
      phone: '+62 812-3456-7890',
      organization: 'Example Org',
      department: 'Engineering',
      position: 'Engineer',
    })
    expect(ldapDto.isSendActivationLink).toBe(false)
    expect(ldapDto.phone).toBe('+6281234567890')
    expect('password' in ldapDto).toBe(false)
  })

  it('validates HTTP 200 create response requiring both data and meta objects', () => {
    expect(
      toCreatedUserModel({
        data: {
          id: '2001',
          fullName: 'Demo User',
          username: 'demo.local',
          email: 'demo.local@example.invalid',
          phone: '+62000000000',
          status: 'ACTIVE',
          isEnabled: 'true',
        },
        meta: { timestamp: '2026-11-26T00:00:00Z' },
      }),
    ).toEqual({
      id: '2001',
      fullName: 'Demo User',
      username: 'demo.local',
      email: 'demo.local@example.invalid',
      phone: '+62000000000',
      status: 'ACTIVE',
    })

    expect(
      toCreatedUserModel({
        data: {},
        meta: { requestId: 'req-1' },
      }),
    ).toEqual({
      id: null,
      fullName: null,
      username: null,
      email: null,
      phone: null,
      status: null,
    })

    expect(() => toCreatedUserModel({ data: { id: '2001' } } as never)).toThrow(
      TypeError,
    )
    expect(() =>
      toCreatedUserModel({ data: { id: '2001' }, meta: null } as never),
    ).toThrow(TypeError)
    expect(() => toCreatedUserModel({ data: null, meta: {} } as never)).toThrow(
      TypeError,
    )
    expect(() =>
      toCreatedUserModel({ data: { status: 'UNKNOWN' }, meta: {} }),
    ).toThrow(TypeError)
  })

  it('strips +62 prefix for Edit phone prefill and serializes strictly 6 editable fields for PUT update', () => {
    expect(stripIndonesianCountryCodePrefix('+628123456789')).toBe('8123456789')
    expect(stripIndonesianCountryCodePrefix('+62 812-3456-789')).toBe(
      '812-3456-789',
    )
    expect(stripIndonesianCountryCodePrefix(null)).toBe('')

    const updateDto = toUpdateUserRequestDto({
      roleId: '1002',
      email: ' edited@example.invalid ',
      phone: '+62 811-2233-44',
      organization: ' Org Updated ',
      department: ' Ops ',
      position: ' Lead ',
    })
    expect(updateDto).toEqual({
      role: 1002,
      email: 'edited@example.invalid',
      phone: '+62811223344',
      organization: 'Org Updated',
      department: 'Ops',
      position: 'Lead',
    })
    expect(Object.keys(updateDto).sort()).toEqual([
      'department',
      'email',
      'organization',
      'phone',
      'position',
      'role',
    ])

    expect(
      toUpdatedUserModel({
        data: {
          id: 'usr-1',
          email: 'edited@example.invalid',
          status: 'ACTIVE',
        },
        meta: { timestamp: '2026-11-27T00:00:00Z' },
      }),
    ).toMatchObject({ id: 'usr-1', status: 'ACTIVE' })
  })

  it('validates toggle status responses, detects email confirmation, and validates delete response', () => {
    expect(
      toToggleUserStatusResultModel('usr-1', {
        data: 'User Account Deactivated',
        meta: { timestamp: '2026-11-27T00:00:00Z' },
      }),
    ).toEqual({
      userId: 'usr-1',
      message: 'User Account Deactivated',
      emailSent: false,
    })

    expect(
      toToggleUserStatusResultModel('usr-2', {
        data: 'User Reactivation Email Sent',
        meta: { timestamp: '2026-11-27T00:00:00Z' },
      }),
    ).toEqual({
      userId: 'usr-2',
      message: 'User Reactivation Email Sent',
      emailSent: true,
    })

    expect(() =>
      toToggleUserStatusResultModel('usr-1', {
        data: 'User Account Deactivated',
      } as never),
    ).toThrow(TypeError)
    expect(() =>
      toToggleUserStatusResultModel('usr-1', {
        data: '   ',
        meta: {},
      }),
    ).toThrow(TypeError)

    expect(toDeleteUserResultModel('usr-1', { data: null, meta: {} })).toEqual({
      userId: 'usr-1',
    })
    expect(toDeleteUserResultModel('usr-1', '')).toEqual({ userId: 'usr-1' })
    expect(() => toDeleteUserResultModel('usr-1', 123 as never)).toThrow(
      TypeError,
    )
  })

  it('resolves own-account identity and single status action safely for PENDING/ACTIVE/INACTIVE/unknown', () => {
    expect(
      isOwnUserAccount(
        { id: 'usr-1', username: 'Budi.Contoh' },
        { id: 'usr-1', username: 'other' },
      ),
    ).toBe(true)
    expect(
      isOwnUserAccount(
        { id: 'usr-9', username: 'Aulia.Rahman' },
        { id: 'usr-1', username: 'aulia.rahman' },
      ),
    ).toBe(true)
    expect(
      isOwnUserAccount(
        { id: 'usr-2', username: 'siti.contoh' },
        { id: 'usr-1', username: 'aulia.rahman' },
      ),
    ).toBe(false)

    expect(resolveUserStatusAction('PENDING', false)).toEqual({
      action: 'activate',
      targetStatus: 'ACTIVE',
    })
    expect(resolveUserStatusAction('active', false)).toEqual({
      action: 'deactivate',
      targetStatus: 'INACTIVE',
    })
    expect(resolveUserStatusAction('INACTIVE', false)).toEqual({
      action: 'reactivate',
      targetStatus: 'ACTIVE',
    })
    expect(resolveUserStatusAction('ACTIVE', true)).toBeNull()
    expect(resolveUserStatusAction('PENDING', true)).toBeNull()
    expect(resolveUserStatusAction('SUSPENDED', false)).toBeNull()
    expect(resolveUserStatusAction(null, false)).toBeNull()
  })
})

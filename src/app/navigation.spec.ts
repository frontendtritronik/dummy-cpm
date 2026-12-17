import { describe, expect, it } from 'vitest'
import {
  getVisibleSidebarGroups,
  resolveActiveNavigation,
  resolveBreadcrumbs,
} from './navigation'

describe('app navigation registry and breadcrumbs', () => {
  it('shows Users only for READ_USER, Roles only for READ_ROLE, and hides group when neither is granted', () => {
    expect(getVisibleSidebarGroups([])).toEqual([])
    expect(
      getVisibleSidebarGroups(['CREATE_USER', 'UPDATE_ROLE', 'READ_PROFILE']),
    ).toEqual([])
    expect(
      getVisibleSidebarGroups(['READ_DASHBOARD', 'READ_NEW_DASHBOARD']),
    ).toEqual([])

    const usersOnly = getVisibleSidebarGroups(['READ_USER'])
    expect(usersOnly).toHaveLength(1)
    expect(usersOnly[0]?.items.map((item) => item.id)).toEqual(['users'])

    const rolesOnly = getVisibleSidebarGroups(['READ_ROLE'])
    expect(rolesOnly).toHaveLength(1)
    expect(rolesOnly[0]?.items.map((item) => item.id)).toEqual(['roles'])

    const both = getVisibleSidebarGroups(['READ_USER', 'READ_ROLE'])
    expect(both[0]?.items.map((item) => item.id)).toEqual(['users', 'roles'])

    const monitoringOnly = getVisibleSidebarGroups(['READ_MONITORING'])
    expect(monitoringOnly).toHaveLength(1)
    expect(monitoringOnly[0]?.id).toBe('governance')
    expect(monitoringOnly[0]?.items.map((item) => item.id)).toEqual([
      'monitoring-jobs',
      'monitoring-instances',
    ])
  })

  it('derives active menu/group from routes and keeps /users/profile distinct from Users management', () => {
    expect(resolveActiveNavigation('/users')).toEqual({
      routeId: 'users',
      activeNavId: 'users',
      activeGroupId: 'identity-access',
      listPath: '/users',
      detailLabel: undefined,
    })

    expect(resolveActiveNavigation('/users/usr-99')).toEqual({
      routeId: 'users',
      activeNavId: 'users',
      activeGroupId: 'identity-access',
      listPath: '/users',
      detailLabel: 'usr-99',
    })

    expect(resolveActiveNavigation('/users/add')).toEqual({
      routeId: 'users',
      activeNavId: 'users',
      activeGroupId: 'identity-access',
      listPath: '/users',
      detailLabel: undefined,
      detailLabelKey: 'shell.breadcrumb.addUser',
    })

    expect(resolveActiveNavigation('/users/usr-99/edit')).toEqual({
      routeId: 'users',
      activeNavId: 'users',
      activeGroupId: 'identity-access',
      listPath: '/users',
      detailLabel: undefined,
      detailLabelKey: 'shell.breadcrumb.editUser',
    })

    expect(resolveActiveNavigation('/roles')).toEqual({
      routeId: 'roles',
      activeNavId: 'roles',
      activeGroupId: 'identity-access',
      listPath: '/roles',
      detailLabel: undefined,
      detailLabelKey: undefined,
    })

    expect(resolveActiveNavigation('/roles/add')).toEqual({
      routeId: 'roles',
      activeNavId: 'roles',
      activeGroupId: 'identity-access',
      listPath: '/roles',
      detailLabel: undefined,
      detailLabelKey: 'shell.breadcrumb.addRole',
    })

    expect(resolveActiveNavigation('/roles/1003/edit')).toEqual({
      routeId: 'roles',
      activeNavId: 'roles',
      activeGroupId: 'identity-access',
      listPath: '/roles',
      detailLabel: undefined,
      detailLabelKey: 'shell.breadcrumb.editRole',
    })

    expect(resolveActiveNavigation('/users/profile')).toEqual({
      routeId: 'profile',
      activeNavId: null,
      activeGroupId: null,
    })

    expect(resolveActiveNavigation('/monitoring/jobs')).toEqual({
      routeId: 'monitoring-jobs',
      activeNavId: 'monitoring-jobs',
      activeGroupId: 'governance',
      listPath: '/monitoring/jobs',
      detailLabel: undefined,
      detailLabelKey: undefined,
    })

    expect(
      resolveActiveNavigation(
        '/monitoring/jobs/69f0b789-470a-417a-beef-27bf2e93df01',
      ),
    ).toEqual({
      routeId: 'monitoring-jobs',
      activeNavId: 'monitoring-jobs',
      activeGroupId: 'governance',
      listPath: '/monitoring/jobs',
      detailLabel: undefined,
      detailLabelKey: 'shell.breadcrumb.jobDetails',
    })

    expect(resolveActiveNavigation('/monitoring/instances')).toEqual({
      routeId: 'monitoring-instances',
      activeNavId: 'monitoring-instances',
      activeGroupId: 'governance',
      listPath: '/monitoring/instances',
      detailLabel: undefined,
    })
  })

  it('builds breadcrumbs without bogus group links or clickable current page', () => {
    expect(
      resolveBreadcrumbs('/roles', {
        activeBackendCodes: ['READ_ROLE'],
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'identity-access',
        labelKey: 'shell.nav.identityAccess',
        isCurrent: false,
      },
      {
        id: 'roles',
        labelKey: 'shell.nav.roles',
        to: undefined,
        isCurrent: true,
      },
    ])

    expect(
      resolveBreadcrumbs('/users/usr-99', {
        activeBackendCodes: ['READ_USER'],
        detailLabel: 'Nadia Permata',
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'identity-access',
        labelKey: 'shell.nav.identityAccess',
        isCurrent: false,
      },
      {
        id: 'users',
        labelKey: 'shell.nav.users',
        to: '/users',
        isCurrent: false,
      },
      { id: 'users-detail', label: 'Nadia Permata', isCurrent: true },
    ])

    expect(
      resolveBreadcrumbs('/users/add', {
        activeBackendCodes: ['READ_USER', 'CREATE_USER'],
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'identity-access',
        labelKey: 'shell.nav.identityAccess',
        isCurrent: false,
      },
      {
        id: 'users',
        labelKey: 'shell.nav.users',
        to: '/users',
        isCurrent: false,
      },
      {
        id: 'users-detail',
        labelKey: 'shell.breadcrumb.addUser',
        isCurrent: true,
      },
    ])

    expect(
      resolveBreadcrumbs('/users/usr-99/edit', {
        activeBackendCodes: ['READ_USER', 'UPDATE_USER'],
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'identity-access',
        labelKey: 'shell.nav.identityAccess',
        isCurrent: false,
      },
      {
        id: 'users',
        labelKey: 'shell.nav.users',
        to: '/users',
        isCurrent: false,
      },
      {
        id: 'users-detail',
        labelKey: 'shell.breadcrumb.editUser',
        isCurrent: true,
      },
    ])

    expect(
      resolveBreadcrumbs('/users/profile', {
        activeBackendCodes: ['READ_PROFILE', 'READ_USER'],
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      { id: 'profile', labelKey: 'shell.nav.profile', isCurrent: true },
    ])

    expect(
      resolveBreadcrumbs('/monitoring/jobs', {
        activeBackendCodes: ['READ_MONITORING'],
      }),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'governance',
        labelKey: 'shell.nav.governance',
        isCurrent: false,
      },
      {
        id: 'monitoring-jobs',
        labelKey: 'shell.nav.jobList',
        to: undefined,
        isCurrent: true,
      },
    ])

    expect(
      resolveBreadcrumbs(
        '/monitoring/jobs/69f0b789-470a-417a-beef-27bf2e93df01',
        {
          activeBackendCodes: ['READ_MONITORING'],
        },
      ),
    ).toEqual([
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        to: '/',
        isCurrent: false,
      },
      {
        id: 'governance',
        labelKey: 'shell.nav.governance',
        to: '/monitoring/jobs',
        isCurrent: false,
      },
      {
        id: 'monitoring-jobs',
        labelKey: 'shell.nav.jobList',
        to: '/monitoring/jobs',
        isCurrent: false,
      },
      {
        id: 'monitoring-jobs-detail',
        labelKey: 'shell.breadcrumb.jobDetails',
        isCurrent: true,
      },
    ])
  })
})

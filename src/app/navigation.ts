import { trimToUndefined } from '@/lib/utils'
import { hasFeatureAccess, type FeatureKey } from './feature-access'

export type SidebarNavItemId =
  'users' | 'roles' | 'monitoring-jobs' | 'monitoring-instances'

export type NavItemRoutePath =
  '/users' | '/roles' | '/monitoring/jobs' | '/monitoring/instances'

export type BreadcrumbRoutePath = '/' | NavItemRoutePath

export interface SidebarNavItem {
  id: SidebarNavItemId
  labelKey:
    | 'shell.nav.users'
    | 'shell.nav.roles'
    | 'shell.nav.jobList'
    | 'shell.nav.instanceList'
  to: NavItemRoutePath
  requiredFeature: Extract<
    FeatureKey,
    'users.read' | 'roles.read' | 'monitoring.read'
  >
}

export interface SidebarNavGroup {
  id: 'governance' | 'identity-access'
  labelKey: 'shell.nav.governance' | 'shell.nav.identityAccess'
  items: readonly SidebarNavItem[]
}

export interface BreadcrumbSegment {
  id: string
  label?: string
  labelKey?: string
  to?: BreadcrumbRoutePath
  isCurrent: boolean
}

export interface ActiveNavigationState {
  routeId:
    'home' | SidebarNavItemId | 'profile' | 'dev-list-example' | 'unknown'
  activeNavId: SidebarNavItem['id'] | null
  activeGroupId: SidebarNavGroup['id'] | null
  listPath?: NavItemRoutePath
  detailLabel?: string
  detailLabelKey?: string
}

export const SIDEBAR_NAV_GROUPS: readonly SidebarNavGroup[] = [
  {
    id: 'governance',
    labelKey: 'shell.nav.governance',
    items: [
      {
        id: 'monitoring-jobs',
        labelKey: 'shell.nav.jobList',
        to: '/monitoring/jobs',
        requiredFeature: 'monitoring.read',
      },
      {
        id: 'monitoring-instances',
        labelKey: 'shell.nav.instanceList',
        to: '/monitoring/instances',
        requiredFeature: 'monitoring.read',
      },
    ],
  },
  {
    id: 'identity-access',
    labelKey: 'shell.nav.identityAccess',
    items: [
      {
        id: 'users',
        labelKey: 'shell.nav.users',
        to: '/users',
        requiredFeature: 'users.read',
      },
      {
        id: 'roles',
        labelKey: 'shell.nav.roles',
        to: '/roles',
        requiredFeature: 'roles.read',
      },
    ],
  },
] as const

export function getVisibleSidebarGroups(
  activeBackendCodes: readonly string[],
): readonly SidebarNavGroup[] {
  return SIDEBAR_NAV_GROUPS.reduce<SidebarNavGroup[]>((acc, group) => {
    const visibleItems = group.items.filter((item) =>
      hasFeatureAccess(item.requiredFeature, activeBackendCodes),
    )
    if (visibleItems.length > 0) {
      acc.push({
        id: group.id,
        labelKey: group.labelKey,
        items: visibleItems,
      })
    }
    return acc
  }, [])
}

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim()
  if (!trimmed || trimmed === '/') return '/'
  let end = trimmed.length
  while (end > 0 && trimmed[end - 1] === '/') {
    end -= 1
  }
  return trimmed.slice(0, end) || '/'
}

export function resolveActiveNavigation(
  pathname: string,
): ActiveNavigationState {
  const path = normalizePathname(pathname)

  if (path === '/') {
    return { routeId: 'home', activeNavId: null, activeGroupId: null }
  }

  if (path === '/users/profile' || path.startsWith('/users/profile/')) {
    return { routeId: 'profile', activeNavId: null, activeGroupId: null }
  }

  if (path === '/users' || path.startsWith('/users/')) {
    const remainder = path.slice('/users'.length).replace(/^\/+/, '')
    let detailLabel: string | undefined = remainder || undefined
    let detailLabelKey: string | undefined

    if (remainder === 'add') {
      detailLabel = undefined
      detailLabelKey = 'shell.breadcrumb.addUser'
    } else if (/^[^/]+\/edit$/.test(remainder)) {
      detailLabel = undefined
      detailLabelKey = 'shell.breadcrumb.editUser'
    }

    return {
      routeId: 'users',
      activeNavId: 'users',
      activeGroupId: 'identity-access',
      listPath: '/users',
      detailLabel,
      detailLabelKey,
    }
  }

  if (path === '/roles' || path.startsWith('/roles/')) {
    const remainder = path.slice('/roles'.length).replace(/^\/+/, '')
    let detailLabel: string | undefined = remainder || undefined
    let detailLabelKey: string | undefined

    if (remainder === 'add') {
      detailLabel = undefined
      detailLabelKey = 'shell.breadcrumb.addRole'
    } else if (/^[^/]+\/edit$/.test(remainder)) {
      detailLabel = undefined
      detailLabelKey = 'shell.breadcrumb.editRole'
    }

    return {
      routeId: 'roles',
      activeNavId: 'roles',
      activeGroupId: 'identity-access',
      listPath: '/roles',
      detailLabel,
      detailLabelKey,
    }
  }

  if (path === '/monitoring/jobs' || path.startsWith('/monitoring/jobs/')) {
    const remainder = path.slice('/monitoring/jobs'.length).replace(/^\/+/, '')
    return {
      routeId: 'monitoring-jobs',
      activeNavId: 'monitoring-jobs',
      activeGroupId: 'governance',
      listPath: '/monitoring/jobs',
      detailLabel: undefined,
      detailLabelKey: remainder ? 'shell.breadcrumb.jobDetails' : undefined,
    }
  }

  if (
    path === '/monitoring/instances' ||
    path.startsWith('/monitoring/instances/')
  ) {
    const remainder = path
      .slice('/monitoring/instances'.length)
      .replace(/^\/+/, '')
    return {
      routeId: 'monitoring-instances',
      activeNavId: 'monitoring-instances',
      activeGroupId: 'governance',
      listPath: '/monitoring/instances',
      detailLabel: remainder || undefined,
    }
  }

  if (path === '/dev/list-page-example') {
    return {
      routeId: 'dev-list-example',
      activeNavId: null,
      activeGroupId: null,
    }
  }

  return { routeId: 'unknown', activeNavId: null, activeGroupId: null }
}

function resolveEntityBreadcrumbs(
  active: ActiveNavigationState,
  rootSegment: BreadcrumbSegment,
  grants: readonly string[],
  detailLabelOverride?: string,
): readonly BreadcrumbSegment[] {
  const entityConfig: Record<
    'users' | 'roles' | 'monitoring-jobs' | 'monitoring-instances',
    {
      groupId: SidebarNavGroup['id']
      groupLabelKey: SidebarNavGroup['labelKey']
      itemLabelKey: SidebarNavItem['labelKey']
      requiredFeature: FeatureKey
    }
  > = {
    users: {
      groupId: 'identity-access',
      groupLabelKey: 'shell.nav.identityAccess',
      itemLabelKey: 'shell.nav.users',
      requiredFeature: 'users.read',
    },
    roles: {
      groupId: 'identity-access',
      groupLabelKey: 'shell.nav.identityAccess',
      itemLabelKey: 'shell.nav.roles',
      requiredFeature: 'roles.read',
    },
    'monitoring-jobs': {
      groupId: 'governance',
      groupLabelKey: 'shell.nav.governance',
      itemLabelKey: 'shell.nav.jobList',
      requiredFeature: 'monitoring.read',
    },
    'monitoring-instances': {
      groupId: 'governance',
      groupLabelKey: 'shell.nav.governance',
      itemLabelKey: 'shell.nav.instanceList',
      requiredFeature: 'monitoring.read',
    },
  }

  const config =
    entityConfig[
      active.routeId as
        'users' | 'roles' | 'monitoring-jobs' | 'monitoring-instances'
    ]
  const trimmedOverride = trimToUndefined(detailLabelOverride)
  const detailText = trimmedOverride ?? active.detailLabel
  const detailKey = trimmedOverride ? undefined : active.detailLabelKey
  const hasDetail = Boolean(detailText) || Boolean(detailKey)
  const canLinkList =
    hasDetail && hasFeatureAccess(config.requiredFeature, grants)
  const linkGroupToList = canLinkList && active.routeId === 'monitoring-jobs'

  const segments: BreadcrumbSegment[] = [
    rootSegment,
    {
      id: config.groupId,
      labelKey: config.groupLabelKey,
      to: linkGroupToList ? active.listPath : undefined,
      isCurrent: false,
    },
    {
      id: active.routeId,
      labelKey: config.itemLabelKey,
      to: canLinkList ? active.listPath : undefined,
      isCurrent: !hasDetail,
    },
  ]

  if (detailText) {
    segments.push({
      id: `${active.routeId}-detail`,
      label: detailText,
      isCurrent: true,
    })
  } else if (detailKey) {
    segments.push({
      id: `${active.routeId}-detail`,
      labelKey: detailKey,
      isCurrent: true,
    })
  }

  return segments
}

export function resolveBreadcrumbs(
  pathname: string,
  options?: {
    activeBackendCodes?: readonly string[]
    detailLabel?: string
  },
): readonly BreadcrumbSegment[] {
  const active = resolveActiveNavigation(pathname)
  const grants = options?.activeBackendCodes ?? []

  if (active.routeId === 'home') {
    return [
      {
        id: 'root',
        labelKey: 'shell.breadcrumb.root',
        isCurrent: true,
      },
    ]
  }

  const rootSegment: BreadcrumbSegment = {
    id: 'root',
    labelKey: 'shell.breadcrumb.root',
    to: '/',
    isCurrent: false,
  }

  if (active.routeId === 'profile') {
    return [
      rootSegment,
      {
        id: 'profile',
        labelKey: 'shell.nav.profile',
        isCurrent: true,
      },
    ]
  }

  if (
    active.routeId === 'users' ||
    active.routeId === 'roles' ||
    active.routeId === 'monitoring-jobs' ||
    active.routeId === 'monitoring-instances'
  ) {
    return resolveEntityBreadcrumbs(
      active,
      rootSegment,
      grants,
      options?.detailLabel,
    )
  }

  if (active.routeId === 'dev-list-example') {
    return [
      rootSegment,
      {
        id: 'dev-list-example',
        labelKey: 'shell.breadcrumb.listExample',
        isCurrent: true,
      },
    ]
  }

  return [rootSegment]
}

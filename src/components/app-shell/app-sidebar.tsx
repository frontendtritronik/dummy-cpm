import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  ChevronDown,
  FileText,
  Inbox,
  RefreshCw,
  UserCog,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  getVisibleSidebarGroups,
  resolveActiveNavigation,
  type SidebarNavGroup,
} from '@/app/navigation'
import { useAuthSession } from '@/features/auth'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import { BrandMark } from './brand-mark'

export function AppSidebar() {
  const { t } = useTranslation()
  const { state, isMobile, setOpenMobile } = useSidebar()
  const pathname = useRouterState({
    select: (routerState) => routerState.location.pathname,
  })
  const featureGrants = useAuthSession((session) => session.featureGrants)
  const sessionValidationStatus = useAuthSession(
    (session) => session.sessionValidationStatus,
  )
  const revalidateSession = useAuthSession(
    (session) => session.revalidateSession,
  )

  const activeNav = useMemo(() => resolveActiveNavigation(pathname), [pathname])
  const visibleGroups = useMemo(
    () => getVisibleSidebarGroups(featureGrants),
    [featureGrants],
  )

  const [prevPathname, setPrevPathname] = useState(pathname)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    governance: activeNav.activeGroupId === 'governance',
    'identity-access': activeNav.activeGroupId === 'identity-access',
  }))

  if (prevPathname !== pathname) {
    setPrevPathname(pathname)
    if (activeNav.activeGroupId && !openGroups[activeNav.activeGroupId]) {
      setOpenGroups((prev) => ({
        ...prev,
        [activeNav.activeGroupId!]: true,
      }))
    }
  }

  const isCollapsedRail = state === 'collapsed' && !isMobile

  const toggleGroup = (groupId: SidebarNavGroup['id']) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }))
  }

  let navigationContent: ReactNode
  if (sessionValidationStatus === 'loading') {
    navigationContent = (
      <output
        aria-busy="true"
        aria-label={t('shell.nav.loading')}
        className="flex flex-col gap-2 px-2 py-1"
      >
        <SidebarMenuSkeleton showIcon />
        <SidebarMenuSkeleton />
        <SidebarMenuSkeleton />
      </output>
    )
  } else if (sessionValidationStatus === 'error') {
    navigationContent = (
      <div
        role="alert"
        className="border-error-border bg-error text-error-foreground mx-2 flex flex-col gap-2 rounded-lg border p-3 text-xs"
      >
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium">{t('shell.nav.errorTitle')}</p>
            {!isCollapsedRail && (
              <p className="text-muted-foreground">
                {t('shell.nav.errorDescription')}
              </p>
            )}
          </div>
        </div>
        <Button
          type="button"
          size="small"
          variant="outline"
          onClick={() => {
            void revalidateSession()
          }}
          aria-label={t('shell.nav.retry')}
          className="w-full"
        >
          <RefreshCw className="size-3.5" />
          {!isCollapsedRail && <span>{t('shell.nav.retry')}</span>}
        </Button>
      </div>
    )
  } else if (visibleGroups.length === 0) {
    navigationContent = (
      <output className="border-border bg-card/60 text-muted-foreground mx-2 flex flex-col items-start gap-1.5 rounded-lg border border-dashed p-3 text-xs">
        <div className="text-foreground flex items-center gap-2 font-medium">
          <Inbox className="size-4 shrink-0" />
          {!isCollapsedRail && <span>{t('shell.nav.emptyTitle')}</span>}
        </div>
        {!isCollapsedRail && <p>{t('shell.nav.emptyDescription')}</p>}
      </output>
    )
  } else {
    navigationContent = (
      <SidebarMenu>
        {visibleGroups.map((group) => {
          const groupLabel = t(group.labelKey)
          const isGroupOpen = Boolean(openGroups[group.id])
          const isGroupActive = activeNav.activeGroupId === group.id
          const GroupIcon = group.id === 'governance' ? FileText : UserCog

          if (isCollapsedRail) {
            return (
              <SidebarMenuItem key={group.id}>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <SidebarMenuButton
                        type="button"
                        tooltip={groupLabel}
                        isActive={isGroupActive}
                        aria-label={groupLabel}
                      />
                    }
                  >
                    <GroupIcon className="size-4" />
                    <span>{groupLabel}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="right"
                    sideOffset={8}
                    align="start"
                    className="w-48 p-1"
                  >
                    <DropdownMenuGroup className="gap-0.5 p-1">
                      <DropdownMenuLabel>{groupLabel}</DropdownMenuLabel>
                      {group.items.map((item) => {
                        const isItemActive = activeNav.activeNavId === item.id
                        return (
                          <DropdownMenuItem
                            key={item.id}
                            render={
                              <Link
                                to={item.to}
                                aria-current={isItemActive ? 'page' : undefined}
                                className={cn(
                                  isItemActive &&
                                    'bg-sidebar-accent text-sidebar-accent-foreground font-medium',
                                )}
                              />
                            }
                          >
                            {t(item.labelKey)}
                          </DropdownMenuItem>
                        )
                      })}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            )
          }

          return (
            <SidebarMenuItem key={group.id}>
              <SidebarMenuButton
                type="button"
                aria-expanded={isGroupOpen}
                onClick={() => toggleGroup(group.id)}
                className="h-8 justify-between px-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <GroupIcon className="size-4 shrink-0" />
                  <span className="truncate">{groupLabel}</span>
                </span>
                <ChevronDown
                  className={cn(
                    'size-4 shrink-0 transition-transform duration-150',
                    !isGroupOpen && '-rotate-90',
                  )}
                />
              </SidebarMenuButton>

              {isGroupOpen && (
                <SidebarMenuSub className="border-sidebar-border ml-[18px] mr-[6px] translate-x-0 border-l py-0.5 pr-0 pl-2.5">
                  {group.items.map((item) => {
                    const isItemActive = activeNav.activeNavId === item.id
                    return (
                      <SidebarMenuSubItem key={item.id}>
                        <SidebarMenuSubButton
                          isActive={isItemActive}
                          render={
                            <Link
                              to={item.to}
                              aria-current={isItemActive ? 'page' : undefined}
                              onClick={() => {
                                if (isMobile) setOpenMobile(false)
                              }}
                            />
                          }
                          className={cn(
                            'px-1 text-sm text-sidebar-foreground',
                            'data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:font-medium',
                          )}
                        >
                          <span>{t(item.labelKey)}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    )
                  })}
                </SidebarMenuSub>
              )}
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    )
  }

  return (
    <Sidebar
      collapsible="icon"
      mobileTitle={t('shell.nav.sidebarLabel')}
      mobileDescription={t('shell.brandName')}
      style={{ '--sidebar-width-mobile': '15rem' } as CSSProperties}
      className="border-sidebar-border bg-sidebar"
    >
      <SidebarHeader className="h-[72px] shrink-0 justify-center px-4 py-6">
        <Link
          to="/"
          aria-label={t('shell.brandName')}
          onClick={() => {
            if (isMobile) setOpenMobile(false)
          }}
          className="inline-flex w-fit items-center gap-2 rounded-md outline-none focus-visible:shadow-[0_0_0_1px_var(--background),0_0_0_3px_var(--ring-primary)]"
        >
          <BrandMark />
        </Link>
      </SidebarHeader>

      <SidebarContent
        aria-label={t('shell.nav.sidebarLabel')}
        className="px-1 pt-0 pb-4"
      >
        {navigationContent}
      </SidebarContent>
    </Sidebar>
  )
}

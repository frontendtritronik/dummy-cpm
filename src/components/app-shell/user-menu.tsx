import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { LogOut, User as UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useAuthProfile,
  useAuthSession,
  useCan,
  useLogoutMutation,
} from '@/features/auth'
import { LanguageSelector } from '@/components/language-selector/language-selector'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { nonEmptyString } from '@/lib/utils'

export function getUserInitials(input: {
  name?: string | null
  username?: string | null
}): string {
  const trimmedName = input.name?.trim() ?? ''
  if (trimmedName) {
    const parts = trimmedName.split(/\s+/).filter(Boolean)
    const lastPart = parts.at(-1)
    if (parts.length >= 2 && lastPart) {
      return `${parts[0][0]}${lastPart[0]}`.toUpperCase()
    }
    if (parts.length === 1) {
      return parts[0][0].toUpperCase()
    }
  }

  const trimmedUsername = input.username?.trim() ?? ''
  if (trimmedUsername) {
    return trimmedUsername[0].toUpperCase()
  }

  return 'U'
}

export function UserMenu() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const sessionUser = useAuthSession((state) => state.user)
  const isAuthenticated = useAuthSession((state) => state.isAuthenticated)
  const isSessionValidated = useAuthSession((state) => state.isSessionValidated)
  const isLoggingOut = useAuthSession((state) => state.isLoggingOut)
  const canReadProfile = useCan('profile.read')

  const profileQuery = useAuthProfile({
    enabled: isAuthenticated && isSessionValidated && !isLoggingOut,
  })
  const logoutMutation = useLogoutMutation()

  const displayName =
    nonEmptyString(profileQuery.data?.name) ??
    nonEmptyString(sessionUser?.name) ??
    nonEmptyString(profileQuery.data?.username) ??
    nonEmptyString(sessionUser?.username) ??
    ''

  const initials = getUserInitials({
    name:
      nonEmptyString(profileQuery.data?.name) ??
      nonEmptyString(sessionUser?.name),
    username:
      nonEmptyString(profileQuery.data?.username) ??
      nonEmptyString(sessionUser?.username),
  })

  const showAvatarSkeleton = profileQuery.isLoading && !sessionUser?.name
  const isSigningOut = isLoggingOut || logoutMutation.isPending

  const handleOpenProfile = () => {
    if (!canReadProfile || isSigningOut) return
    setOpen(false)
    void navigate({ to: '/users/profile' })
  }

  const handleLogout = async () => {
    if (isSigningOut) return
    const outcome = await logoutMutation.mutateAsync()
    setOpen(false)
    if (outcome.revocationFailed) {
      toast.warning(t('shell.userMenu.logoutRevocationWarning'))
    } else if (outcome.missingRefreshToken) {
      toast.info(t('shell.userMenu.logoutNoTokenNotice'))
    }
    void navigate({ to: '/login', replace: true })
  }

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="tertiary"
            size="icon-small"
            roundness="round"
            aria-label={t('shell.userMenu.openMenu')}
            className="size-8 p-0"
          />
        }
      >
        {showAvatarSkeleton ? (
          <Skeleton variant="avatar" className="size-8" />
        ) : (
          <Avatar size="regular">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <DropdownMenuGroup variant="header">
          {showAvatarSkeleton ? (
            <div className="space-y-1.5 py-0.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
          ) : (
            <>
              <p className="text-foreground truncate text-sm font-medium">
                {displayName || initials}
              </p>
              <p className="text-muted-foreground truncate text-xs">
                {nonEmptyString(profileQuery.data?.email) ??
                  nonEmptyString(sessionUser?.email) ??
                  (profileQuery.isError
                    ? t('shell.userMenu.profileLoadError')
                    : '')}
              </p>
            </>
          )}
        </DropdownMenuGroup>

        <DropdownMenuGroup>
          {canReadProfile && (
            <DropdownMenuItem
              disabled={isSigningOut}
              onClick={handleOpenProfile}
            >
              <UserIcon className="size-4" />
              <span>{t('shell.userMenu.profile')}</span>
            </DropdownMenuItem>
          )}

          <div className="flex items-center justify-between gap-2 px-3 py-1.5">
            <span className="text-foreground text-sm font-normal">
              {t('shell.userMenu.language')}
            </span>
            <LanguageSelector />
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            variant="destructive"
            disabled={isSigningOut}
            onClick={() => {
              void handleLogout()
            }}
          >
            <LogOut className="size-4" />
            <span>
              {isSigningOut
                ? t('shell.userMenu.loggingOut')
                : t('shell.userMenu.logout')}
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

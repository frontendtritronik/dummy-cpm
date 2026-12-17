import { Moon, PanelLeft, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useSidebar } from '@/components/ui/sidebar'
import { AppBreadcrumbs } from './app-breadcrumbs'
import { useTheme } from './theme-provider'
import { UserMenu } from './user-menu'

interface AppHeaderProps {
  detailLabel?: string
}

function getSidebarToggleLabel(
  isMobile: boolean,
  openMobile: boolean,
  open: boolean,
  t: (key: string) => string,
): string {
  if (isMobile) {
    return openMobile
      ? t('shell.sidebar.closeMobile')
      : t('shell.sidebar.openMobile')
  }
  return open ? t('shell.sidebar.collapse') : t('shell.sidebar.expand')
}

export function AppHeader({ detailLabel }: Readonly<AppHeaderProps>) {
  const { t } = useTranslation()
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar()
  const { theme, toggleTheme } = useTheme()

  const sidebarToggleLabel = getSidebarToggleLabel(
    isMobile,
    openMobile,
    open,
    t,
  )

  const themeActionLabel =
    theme === 'dark'
      ? t('shell.theme.switchToLight')
      : t('shell.theme.switchToDark')

  return (
    <header className="border-border bg-card sticky top-0 z-20 flex h-15 shrink-0 items-center justify-between gap-2 border-b px-4 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <div className="relative flex size-4 shrink-0 items-center justify-center">
          <Button
            type="button"
            variant="tertiary"
            size="icon-small"
            aria-label={sidebarToggleLabel}
            aria-expanded={isMobile ? openMobile : open}
            onClick={toggleSidebar}
            className="absolute top-1/2 left-1/2 size-8 -translate-1/2 p-0"
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-5" />

        <AppBreadcrumbs detailLabel={detailLabel} />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="tertiary"
          size="icon"
          aria-label={themeActionLabel}
          onClick={toggleTheme}
          className="size-9"
        >
          {theme === 'light' ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </Button>

        <UserMenu />
      </div>
    </header>
  )
}

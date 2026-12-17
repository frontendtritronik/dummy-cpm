import { useState, type ReactNode } from 'react'
import { SidebarProvider } from '@/components/ui/sidebar'
import { AppHeader } from './app-header'
import { AppSidebar } from './app-sidebar'

interface AppShellProps {
  children: ReactNode
  detailLabel?: string
}

export function AppShell({ children, detailLabel }: Readonly<AppShellProps>) {
  // Desktop collapse state lives in memory for SPA navigation and resets to expanded on reload.
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={setSidebarOpen}
      className="bg-page-bg relative flex h-dvh w-full overflow-hidden"
    >
      <AppSidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="bg-card flex min-h-0 flex-1 flex-col overflow-hidden">
          <AppHeader detailLabel={detailLabel} />
          <main className="relative min-h-0 flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}

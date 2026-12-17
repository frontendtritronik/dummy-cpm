import {
  AlertCircleIcon,
  CheckIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  XIcon,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorStatus } from '@/lib/api-error'
import type {
  RolePrivilegeGroup,
  RolePrivilegesMatrix,
} from '../types/domain.type'

export interface RolePrivilegesSectionProps {
  matrix: RolePrivilegesMatrix | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}

function filterPrivilegeGroups(
  groups: readonly RolePrivilegeGroup[],
  rawQuery: string,
): RolePrivilegeGroup[] {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return [...groups]

  const filtered: RolePrivilegeGroup[] = []
  for (const group of groups) {
    if (group.name.toLowerCase().includes(query)) {
      filtered.push(group)
      continue
    }

    const matchingItems = group.items.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query),
    )
    if (matchingItems.length > 0) {
      filtered.push({
        ...group,
        items: matchingItems,
      })
    }
  }
  return filtered
}

function PrivilegesGroupsAccordion({
  groups,
  filteredGroups,
}: Readonly<{
  groups: readonly RolePrivilegeGroup[]
  filteredGroups: readonly RolePrivilegeGroup[]
}>) {
  const { t } = useTranslation()
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    groups.map((group) => group.id),
  )

  return (
    <Accordion
      multiple
      value={openGroups}
      onValueChange={(nextValue) => setOpenGroups(nextValue.map(String))}
      className="border-border divide-border divide-y overflow-hidden rounded-lg border"
    >
      {filteredGroups.map((group) => (
        <AccordionItem key={group.id} value={group.id} className="border-b-0">
          <AccordionTrigger className="data-panel-open:border-border data-hover:rounded-none rounded-none px-4 py-3 text-sm font-semibold enabled:hover:rounded-none data-panel-open:border-b">
            <span className="inline-flex items-center gap-2.5">
              <span>{group.name}</span>
              <Badge
                variant="outline"
                roundness="round"
                className="font-normal tracking-[0.0042em]"
              >
                {t('roles.drawer.privileges.groupBadge', {
                  count: group.grantedCount,
                })}
              </Badge>
            </span>
          </AccordionTrigger>
          <AccordionContent className="bg-accent-0 px-4 py-3.5">
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <li
                  key={`${group.id}-${item.id}`}
                  className="flex items-center gap-2 text-xs sm:text-sm"
                >
                  {item.isGranted ? (
                    <CheckIcon
                      aria-hidden="true"
                      className="text-success-foreground size-4 shrink-0"
                    />
                  ) : (
                    <XIcon
                      aria-hidden="true"
                      className="text-destructive-text size-4 shrink-0"
                    />
                  )}
                  <span className="text-foreground wrap-break-word">
                    {item.name}
                  </span>
                  <span className="sr-only">
                    {item.isGranted
                      ? t('roles.drawer.privileges.grantedStatus')
                      : t('roles.drawer.privileges.notGrantedStatus')}
                  </span>
                </li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

function RolePrivilegesErrorAlert({
  error,
  onRetry,
}: Readonly<{
  error: Error
  onRetry: () => void
}>) {
  const { t } = useTranslation()
  const isForbidden = getApiErrorStatus(error) === 403
  const heading = isForbidden
    ? t('roles.errors.forbiddenTitle')
    : t('roles.drawer.privileges.errorTitle')
  const detail = isForbidden
    ? t('roles.errors.forbiddenDescription')
    : error.message || t('roles.drawer.privileges.errorTitle')

  return (
    <div
      role="alert"
      className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
    >
      <div className="flex items-start gap-2">
        <AlertCircleIcon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
        <div className="space-y-0.5">
          <p className="font-semibold">{heading}</p>
          <p className="text-xs opacity-90">{detail}</p>
        </div>
      </div>
      {!isForbidden && (
        <Button
          type="button"
          variant="outline"
          size="small"
          onClick={onRetry}
          startIcon={<RefreshCwIcon aria-hidden="true" className="size-3.5" />}
        >
          {t('roles.common.retry')}
        </Button>
      )}
    </div>
  )
}

function RolePrivilegesBody({
  matrix,
  filteredGroups,
  searchQuery,
  onSearchChange,
}: Readonly<{
  matrix: RolePrivilegesMatrix
  filteredGroups: readonly RolePrivilegeGroup[]
  searchQuery: string
  onSearchChange: (nextQuery: string) => void
}>) {
  const { t } = useTranslation()

  let groupsView: ReactNode
  if (matrix.groups.length === 0) {
    groupsView = (
      <Empty className="border-border rounded-lg border py-6">
        <EmptyHeader>
          <EmptyTitle className="text-sm">
            {t('roles.drawer.privileges.emptyCatalogTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {t('roles.drawer.privileges.emptyCatalogDescription')}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  } else if (filteredGroups.length === 0) {
    groupsView = (
      <Empty className="border-border rounded-lg border py-6">
        <EmptyHeader>
          <EmptyTitle className="text-sm">
            {t('roles.drawer.privileges.emptySearchTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {t('roles.drawer.privileges.emptySearchDescription')}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  } else {
    groupsView = (
      <PrivilegesGroupsAccordion
        key={matrix.groups.map((group) => group.id).join('|')}
        groups={matrix.groups}
        filteredGroups={filteredGroups}
      />
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <h3 className="text-foreground text-sm font-semibold">
            {t('roles.drawer.privileges.listHeading')}
          </h3>
          <p className="text-muted-foreground text-xs">
            {t('roles.drawer.privileges.summaryPrefix')}{' '}
            <span className="text-primary font-semibold">
              {t('roles.drawer.privileges.summaryCount', {
                count: matrix.grantedCount,
              })}
            </span>
          </p>
        </div>

        <Input
          size="small"
          fullWidth={false}
          placeholder={t('roles.drawer.privileges.searchPlaceholder')}
          aria-label={t('roles.drawer.privileges.searchLabel')}
          startIcon={<SearchIcon aria-hidden="true" />}
          clearable
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          onClear={() => onSearchChange('')}
          className="w-full sm:w-56"
        />
      </div>

      {groupsView}
    </>
  )
}

export function RolePrivilegesSection({
  matrix,
  isLoading,
  error,
  onRetry,
}: Readonly<RolePrivilegesSectionProps>) {
  const { t } = useTranslation()
  const [searchQuery, setSearchQuery] = useState('')

  const filteredGroups = useMemo(() => {
    if (!matrix) return []
    return filterPrivilegeGroups(matrix.groups, searchQuery)
  }, [matrix, searchQuery])

  let sectionContent: ReactNode = null
  if (isLoading && !matrix) {
    sectionContent = (
      <div className="space-y-3 py-2" aria-busy="true">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  } else if (error) {
    sectionContent = (
      <RolePrivilegesErrorAlert error={error} onRetry={onRetry} />
    )
  } else if (matrix) {
    sectionContent = (
      <RolePrivilegesBody
        matrix={matrix}
        filteredGroups={filteredGroups}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
    )
  }

  return (
    <AccordionItem
      value="privileges"
      className="border-border bg-card overflow-hidden rounded-xl border"
    >
      <AccordionTrigger
        className="data-panel-open:border-border data-hover:rounded-none rounded-none px-5 py-3.5 text-sm font-semibold enabled:hover:rounded-none data-panel-open:border-b"
        startIcon={
          <ShieldCheckIcon aria-hidden="true" className="text-primary size-4" />
        }
      >
        {t('roles.drawer.sections.rolePrivileges')}
      </AccordionTrigger>
      <AccordionContent className="space-y-4 p-5">
        {sectionContent}
      </AccordionContent>
    </AccordionItem>
  )
}

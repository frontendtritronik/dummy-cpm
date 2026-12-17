import {
  AlertCircleIcon,
  BriefcaseIcon,
  CheckIcon,
  RefreshCwIcon,
  XIcon,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorStatus, getSafeApiErrorMessage } from '@/lib/api-error'
import type {
  UserRoleAccess,
  UserRoleAccessCategory,
} from '../types/domain.type'

export interface UserRoleAccessSectionProps {
  roleAccess: UserRoleAccess | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}

function RoleAccessCategoriesList({
  categories,
}: Readonly<{
  categories: readonly UserRoleAccessCategory[]
}>) {
  const { t } = useTranslation()
  const [openCategories, setOpenCategories] = useState<string[]>(() =>
    categories.map((category) => category.id),
  )

  return (
    <Accordion
      multiple
      value={openCategories}
      onValueChange={(nextValue) => setOpenCategories(nextValue.map(String))}
      className="space-y-3"
    >
      {categories.map((category) => (
        <AccordionItem
          key={category.id}
          value={category.id}
          className="border-border overflow-hidden rounded-lg border"
        >
          <AccordionTrigger className="data-hover:rounded-none data-panel-open:border-border rounded-none px-4 py-3 text-sm font-medium enabled:hover:rounded-none data-panel-open:border-b [&>svg:last-child]:text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="text-foreground">{category.name}</span>
              <span className="text-muted-foreground font-normal">
                {t('users.drawer.roleAccess.groupCount', {
                  count: category.totalCount,
                  granted: category.grantedCount,
                  total: category.totalCount,
                })}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="bg-card px-4 py-3.5">
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {category.items.map((item) => (
                <li
                  key={`${category.id}-${item.id}`}
                  className="flex items-center gap-2 text-sm"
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
                      ? t('users.drawer.roleAccess.grantedStatus')
                      : t('users.drawer.roleAccess.notGrantedStatus')}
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

export function UserRoleAccessSection({
  roleAccess,
  isLoading,
  error,
  onRetry,
}: Readonly<UserRoleAccessSectionProps>) {
  const { t } = useTranslation()
  const isForbidden = getApiErrorStatus(error) === 403

  let bodyContent: ReactNode = null
  if (isLoading && !roleAccess) {
    bodyContent = (
      <div
        className="space-y-3"
        aria-busy="true"
        data-slot="user-role-access-skeleton"
      >
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  } else if (error) {
    bodyContent = (
      <div
        role="alert"
        data-slot="user-role-access-error"
        className="border-error-border bg-error text-error-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
      >
        <div className="flex items-start gap-2">
          <AlertCircleIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {isForbidden
                ? t('users.errors.forbiddenTitle')
                : t('users.drawer.roleAccess.errorTitle')}
            </p>
            <p className="text-xs opacity-90">
              {isForbidden
                ? t('users.errors.forbiddenDescription')
                : getSafeApiErrorMessage(
                    error,
                    t('users.drawer.roleAccess.errorTitle'),
                  )}
            </p>
          </div>
        </div>
        {!isForbidden && (
          <Button
            type="button"
            variant="outline"
            size="small"
            onClick={onRetry}
            startIcon={
              <RefreshCwIcon aria-hidden="true" className="size-3.5" />
            }
          >
            {t('users.common.retry')}
          </Button>
        )}
      </div>
    )
  } else if (roleAccess) {
    if (roleAccess.categories.length === 0) {
      bodyContent = (
        <Empty className="border-border rounded-lg border py-6">
          <EmptyHeader>
            <EmptyTitle className="text-sm">
              {t('users.drawer.roleAccess.emptyTitle')}
            </EmptyTitle>
            <EmptyDescription>
              {t('users.drawer.roleAccess.emptyDescription')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    } else {
      bodyContent = (
        <RoleAccessCategoriesList
          key={roleAccess.categories.map((cat) => cat.id).join('|')}
          categories={roleAccess.categories}
        />
      )
    }
  }

  return (
    <section
      aria-label={t('users.drawer.sections.roleAccess')}
      className="border-border bg-card overflow-hidden rounded-lg border"
    >
      <div className="bg-card flex items-center gap-2 p-4">
        <BriefcaseIcon aria-hidden="true" className="text-primary size-5" />
        <h2 className="text-foreground text-sm leading-5 font-semibold">
          {t('users.drawer.sections.roleAccess')}
        </h2>
      </div>
      <div className="border-border border-t p-6">{bodyContent}</div>
    </section>
  )
}

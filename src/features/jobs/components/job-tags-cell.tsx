import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

export interface JobTagsCellProps {
  tags: readonly string[]
}

export function JobTagsCell({ tags }: Readonly<JobTagsCellProps>) {
  const { t } = useTranslation()

  if (tags.length === 0) {
    return (
      <span className="text-muted-foreground">
        {t('monitoring.common.notAvailable')}
      </span>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <Badge key={tag} variant="outline" roundness="default">
          {tag}
        </Badge>
      ))}
    </div>
  )
}

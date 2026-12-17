import brandEmblemUrl from '@/assets/brand-emblem.svg'
import { cn } from '@/lib/utils'

interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className }: Readonly<BrandMarkProps>) {
  return (
    <span
      className={cn(
        'bg-primary text-primary-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-[4.5px]',
        className,
      )}
    >
      <img
        src={brandEmblemUrl}
        alt=""
        width={16}
        height={18}
        className="h-[18px] w-[16.412px] max-w-none shrink-0"
      />
    </span>
  )
}

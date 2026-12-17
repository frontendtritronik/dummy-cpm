import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type Language = {
  code: string
  label: string
}

const languages: Language[] = [
  { code: 'en', label: 'English' },
  { code: 'id', label: 'Indonesian' },
]

export function LanguageSelector() {
  const { i18n } = useTranslation()

  const resolvedCode = i18n.resolvedLanguage ?? i18n.language?.split('-')[0]
  const currentLanguage =
    languages.find((lang) => lang.code === resolvedCode) || languages[0]

  const handleValueChange = (code: string | null) => {
    if (code) {
      i18n.changeLanguage(code)
    }
  }

  return (
    <Select value={currentLanguage.code} onValueChange={handleValueChange}>
      <SelectTrigger aria-label="Select language" className="w-30">
        <Languages className="size-4 shrink-0 text-muted-foreground" />
        <SelectValue placeholder="Select language">
          <span className="font-medium">
            {currentLanguage.code.toUpperCase()}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {languages.map(({ code, label }) => (
          <SelectItem key={code} value={code}>
            <div className="flex items-center gap-2">
              <Languages className="size-4 text-muted-foreground" />
              <span>
                {label} ({code.toUpperCase()})
              </span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

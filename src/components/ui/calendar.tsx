import { Button as ButtonPrimitive } from '@base-ui/react/button'
import type { VariantProps } from 'class-variance-authority'
import { format, type Locale } from 'date-fns'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react'
import type { ChangeEvent, ComponentProps, Ref } from 'react'
import { createContext, useContext, useMemo } from 'react'
import {
  type DayButton,
  DayPicker,
  type DayPickerProps,
  type DropdownProps,
  getDefaultClassNames,
  type Modifiers,
} from 'react-day-picker'

import { buttonVariants } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface CalendarContextValue {
  navIconVariant?: 'chevron' | 'arrow'
}

const CalendarContext = createContext<CalendarContextValue>({})

interface CalendarChevronProps extends ComponentProps<typeof ChevronDownIcon> {
  orientation?: 'left' | 'right' | 'up' | 'down'
  navIconVariant?: 'chevron' | 'arrow'
}

function CalendarChevron({
  className,
  orientation,
  navIconVariant: navIconVariantProp,
  ...props
}: Readonly<CalendarChevronProps>) {
  const context = useContext(CalendarContext)
  const navIconVariant = navIconVariantProp ?? context.navIconVariant ?? 'arrow'

  let Icon = ChevronDownIcon
  if (navIconVariant === 'arrow' && orientation === 'left') {
    Icon = ArrowLeftIcon
  } else if (navIconVariant === 'arrow' && orientation === 'right') {
    Icon = ArrowRightIcon
  } else if (orientation === 'left') {
    Icon = ChevronLeftIcon
  } else if (orientation === 'right') {
    Icon = ChevronRightIcon
  }

  return (
    <Icon
      data-slot="calendar-chevron"
      data-testid="calendar-chevron"
      {...props}
      className={cn('size-4', className)}
    />
  )
}

interface CalendarRootProps extends ComponentProps<'div'> {
  rootRef?: Ref<HTMLDivElement>
}

function CalendarRoot({
  className,
  rootRef,
  ref,
  ...props
}: Readonly<CalendarRootProps>) {
  return (
    <div
      data-slot="calendar"
      data-testid="calendar"
      {...props}
      ref={rootRef ?? ref}
      className={cn(className)}
    />
  )
}

type CalendarWeekNumberProps = ComponentProps<'td'>

function CalendarWeekNumber({
  children,
  className,
  ...props
}: Readonly<CalendarWeekNumberProps>) {
  return (
    <td
      data-slot="calendar-week-number"
      data-testid="calendar-week-number"
      {...props}
      className={cn(className)}
    >
      <div className="flex size-(--cell-size) items-center justify-center text-center">
        {children}
      </div>
    </td>
  )
}

type CalendarDropdownProps = DropdownProps

function CalendarDropdown({
  options,
  value,
  onChange,
  'aria-label': ariaLabel,
}: Readonly<CalendarDropdownProps>) {
  const selectedOption = options?.find(
    (opt) => Number(opt.value) === Number(value),
  )

  return (
    <Select
      value={value?.toString()}
      onValueChange={(val: string | null) => {
        if (!onChange || val === null) return
        const event = {
          target: { value: val },
        } as ChangeEvent<HTMLSelectElement>
        onChange(event)
      }}
    >
      <SelectTrigger
        size="small"
        aria-label={ariaLabel}
        className="[&_svg]:text-mid-alt font-medium"
      >
        <SelectValue>{selectedOption?.label ?? value}</SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-60">
        {options?.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value.toString()}
            disabled={opt.disabled}
            className="text-xs"
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function getDayButtonStates(modifiers: Modifiers) {
  const isRangeStart = Boolean(modifiers.range_start)
  const isRangeEnd = Boolean(modifiers.range_end)
  const isRangeMiddle = Boolean(modifiers.range_middle)
  const isSingleSelected =
    Boolean(modifiers.selected) &&
    !isRangeStart &&
    !isRangeEnd &&
    !isRangeMiddle
  const isActiveEndpoint = isSingleSelected || isRangeStart || isRangeEnd
  const isDisabled = Boolean(modifiers.disabled)

  return {
    isRangeStart,
    isRangeEnd,
    isRangeMiddle,
    isSingleSelected,
    isActiveEndpoint,
    isDisabled,
  }
}

function getDayButtonRadius(
  isActiveEndpoint: boolean,
  isRangeStart: boolean,
  isRangeEnd: boolean,
): string {
  if (!isActiveEndpoint) return 'rounded-sm'
  if (isRangeStart && !isRangeEnd) return 'rounded-l-sm rounded-r-none'
  if (isRangeEnd && !isRangeStart) return 'rounded-l-none rounded-r-sm'
  return 'rounded-sm'
}

function getDayButtonSelectionClasses(
  isActiveEndpoint: boolean,
  isRangeMiddle: boolean,
  radiusClass: string,
): string {
  if (isActiveEndpoint) {
    return cn(
      'bg-primary text-primary-foreground hover:bg-primary-hover data-hover:bg-primary-hover hover:text-primary-foreground data-hover:text-primary-foreground font-normal',
      radiusClass,
    )
  }
  if (isRangeMiddle) {
    return 'bg-info text-primary hover:bg-info data-hover:bg-info hover:text-primary data-hover:text-primary rounded-none font-normal'
  }
  return radiusClass
}

function getDayButtonDisabledClasses(
  isDisabled: boolean,
  hasSelectedBackground: boolean,
): string | undefined {
  if (!isDisabled) return undefined
  return cn(
    'text-muted-foreground pointer-events-none hover:bg-transparent',
    hasSelectedBackground && 'bg-info',
  )
}

function CalendarTodayDot({
  isActiveEndpoint,
}: Readonly<{ isActiveEndpoint: boolean }>) {
  return (
    <span
      data-slot="calendar-today-dot"
      className={cn(
        'bg-primary absolute bottom-1 size-1 rounded-full',
        isActiveEndpoint && 'bg-primary-foreground',
      )}
    />
  )
}

interface CalendarDayButtonProps extends ComponentProps<typeof DayButton> {
  ref?: Ref<HTMLButtonElement>
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: Readonly<CalendarDayButtonProps>) {
  const defaultClassNames = getDefaultClassNames()
  const states = getDayButtonStates(modifiers)
  const radiusClass = getDayButtonRadius(
    states.isActiveEndpoint,
    states.isRangeStart,
    states.isRangeEnd,
  )
  const selectionClasses = getDayButtonSelectionClasses(
    states.isActiveEndpoint,
    states.isRangeMiddle,
    radiusClass,
  )
  const disabledClasses = getDayButtonDisabledClasses(
    states.isDisabled,
    states.isActiveEndpoint || states.isRangeMiddle,
  )

  return (
    <ButtonPrimitive
      data-slot="calendar-day-button"
      data-testid="calendar-day-button"
      data-day={day.date.toLocaleDateString()}
      data-selected-single={states.isSingleSelected || undefined}
      data-range-start={states.isRangeStart || undefined}
      data-range-end={states.isRangeEnd || undefined}
      data-range-middle={states.isRangeMiddle || undefined}
      data-today={modifiers.today || undefined}
      data-outside={modifiers.outside || undefined}
      disabled={states.isDisabled}
      aria-disabled={states.isDisabled || undefined}
      {...props}
      className={cn(
        // Layout & Typography
        'text-foreground relative flex size-12 cursor-pointer items-center justify-center p-0 text-center font-sans text-sm leading-5 font-normal tracking-[0.0018em] transition-colors outline-none select-none',
        // Hover & Focus (Dual-binding + Tailwind v4 native focus outline)
        'hover:bg-accent data-hover:bg-accent hover:text-accent-foreground data-hover:text-accent-foreground',
        'focus-visible:outline-ring-primary data-focus:outline-ring-primary focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-solid',
        // Outside Month
        modifiers.outside && 'text-muted-foreground',
        // Selection States & Rounded Borders
        selectionClasses,
        // Disabled State
        disabledClasses,
        defaultClassNames.day_button,
        className,
      )}
    >
      <span>{day.date.getDate()}</span>
      {modifiers.today && (
        <CalendarTodayDot isActiveEndpoint={states.isActiveEndpoint} />
      )}
    </ButtonPrimitive>
  )
}

interface CalendarCustomProps {
  buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  navIconVariant?: 'chevron' | 'arrow'
  ref?: Ref<HTMLDivElement>
}

type CalendarProps = DayPickerProps & CalendarCustomProps

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'label',
  buttonVariant = 'outline',
  numberOfMonths = 1,
  navIconVariant = 'arrow',
  formatters,
  components,
  locale,
  ...props
}: CalendarProps) {
  const defaultClassNames = getDefaultClassNames()

  const calendarContextValue = useMemo(
    () => ({ navIconVariant }),
    [navIconVariant],
  )

  return (
    <CalendarContext.Provider value={calendarContextValue}>
      <DayPicker
        showOutsideDays={showOutsideDays}
        numberOfMonths={numberOfMonths}
        captionLayout={captionLayout}
        locale={locale}
        formatters={{
          formatMonthDropdown: (date) =>
            format(
              date,
              'MMM',
              locale ? { locale: locale as unknown as Locale } : undefined,
            ),
          ...formatters,
        }}
        components={{
          Root: CalendarRoot,
          Chevron: CalendarChevron,
          Dropdown: CalendarDropdown,
          DayButton: CalendarDayButton,
          WeekNumber: CalendarWeekNumber,
          ...components,
        }}
        {...props}
        className={cn(
          'group/calendar bg-background text-foreground rounded-lg p-0 [--cell-size:--spacing(12)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent',
          String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
          String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
          className,
        )}
        classNames={{
          ...classNames,
          root: cn('w-fit', defaultClassNames.root, classNames?.root),
          months: cn(
            'relative flex flex-col gap-4 md:flex-row md:items-start',
            defaultClassNames.months,
            classNames?.months,
          ),
          month: cn(
            'flex w-full flex-col gap-4',
            defaultClassNames.month,
            classNames?.month,
          ),
          nav: cn(
            'absolute inset-x-0 top-0 z-10 flex w-full items-center justify-between gap-1',
            defaultClassNames.nav,
            classNames?.nav,
          ),
          button_previous: cn(
            buttonVariants({ variant: buttonVariant }),
            'disabled:text-muted-foreground aria-disabled:text-muted-foreground size-8 p-0 disabled:opacity-100 aria-disabled:pointer-events-none aria-disabled:opacity-100',
            defaultClassNames.button_previous,
            classNames?.button_previous,
          ),
          button_next: cn(
            buttonVariants({ variant: buttonVariant }),
            'disabled:text-muted-foreground aria-disabled:text-muted-foreground size-8 p-0 disabled:opacity-100 aria-disabled:pointer-events-none aria-disabled:opacity-100',
            defaultClassNames.button_next,
            classNames?.button_next,
          ),
          month_caption: cn(
            'flex h-8 w-full items-center justify-center px-10',
            defaultClassNames.month_caption,
            classNames?.month_caption,
          ),
          dropdowns: cn(
            'relative z-20 flex h-8 w-full items-center justify-center gap-2 text-sm font-medium',
            defaultClassNames.dropdowns,
            classNames?.dropdowns,
          ),
          dropdown_root: cn(
            'border-input relative rounded-md border shadow-xs has-focus-visible:border-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-solid has-focus-visible:outline-ring-primary',
            defaultClassNames.dropdown_root,
            classNames?.dropdown_root,
          ),
          dropdown: cn(
            'bg-card absolute inset-0 opacity-0',
            defaultClassNames.dropdown,
            classNames?.dropdown,
          ),
          caption_label: cn(
            'text-sm font-medium select-none',
            defaultClassNames.caption_label,
            classNames?.caption_label,
          ),
          month_grid: cn(
            'w-full border-collapse',
            defaultClassNames.month_grid,
            classNames?.month_grid,
          ),
          weekdays: cn(
            'flex justify-between',
            defaultClassNames.weekdays,
            classNames?.weekdays,
          ),
          weekday: cn(
            'text-muted-foreground flex h-8 w-12 items-center justify-center rounded-md text-center font-sans text-xs leading-4 font-normal tracking-[0.0042em] select-none',
            defaultClassNames.weekday,
            classNames?.weekday,
          ),
          week: cn(
            'mt-px flex w-full justify-between',
            defaultClassNames.week,
            classNames?.week,
          ),
          week_number_header: cn(
            'w-12 select-none',
            defaultClassNames.week_number_header,
            classNames?.week_number_header,
          ),
          week_number: cn(
            'text-muted-foreground text-xs select-none',
            defaultClassNames.week_number,
            classNames?.week_number,
          ),
          day: cn(
            'group/day relative flex size-12 items-center justify-center overflow-hidden p-0 text-center select-none',
            defaultClassNames.day,
            classNames?.day,
          ),
          day_button: cn(defaultClassNames.day_button, classNames?.day_button),
          range_start: cn(
            defaultClassNames.range_start,
            classNames?.range_start,
          ),
          range_middle: cn(
            defaultClassNames.range_middle,
            classNames?.range_middle,
          ),
          range_end: cn(defaultClassNames.range_end, classNames?.range_end),
          today: cn(defaultClassNames.today, classNames?.today),
          outside: cn(defaultClassNames.outside, classNames?.outside),
          disabled: cn(defaultClassNames.disabled, classNames?.disabled),
          hidden: cn('invisible', defaultClassNames.hidden, classNames?.hidden),
        }}
      />
    </CalendarContext.Provider>
  )
}

// --- Components ---
export {
  Calendar,
  CalendarChevron,
  CalendarDayButton,
  CalendarDropdown,
  CalendarRoot,
  CalendarWeekNumber,
}

// --- Types ---
export type {
  CalendarChevronProps,
  CalendarCustomProps,
  CalendarDayButtonProps,
  CalendarDropdownProps,
  CalendarProps,
  CalendarRootProps,
  CalendarWeekNumberProps,
}

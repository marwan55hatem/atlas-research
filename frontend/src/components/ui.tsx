import { Slider, Switch, ToggleGroup } from 'radix-ui'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { RunStatus, Verdict } from '../api/types'

export const cx = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ')

const BUTTON = {
  primary: 'bg-accent text-on-accent hover:opacity-90',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-subtle',
  ghost: 'text-ink-2 hover:bg-subtle hover:text-ink',
}

export const buttonClass = (variant: keyof typeof BUTTON = 'secondary') =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 font-medium',
    'disabled:cursor-not-allowed disabled:opacity-50',
    BUTTON[variant],
  )

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON }) {
  return <button type="button" className={cx(buttonClass(variant), className)} {...props} />
}

export function Panel({ className, padding = 'p-5', children }: { className?: string; padding?: string; children: ReactNode }) {
  return <section className={cx('rounded-[14px] border border-line bg-surface', padding, className)}>{children}</section>
}

const VERDICT: Record<Verdict, string> = {
  supported: 'bg-supported-bg text-supported',
  partial: 'bg-partial-bg text-partial',
  unsupported: 'bg-unsupported-bg text-unsupported',
  contradicted: 'bg-contradicted-bg text-contradicted',
}

export const VERDICT_LABEL: Record<Verdict, { en: string; ar: string }> = {
  supported: { en: 'Supported', ar: 'مدعوم' },
  partial: { en: 'Partial', ar: 'جزئي' },
  unsupported: { en: 'Unsupported', ar: 'غير مدعوم' },
  contradicted: { en: 'Sources disagree', ar: 'المصادر مختلفة' },
}

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', tone)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

export function VerdictBadge({ verdict, lang = 'en' }: { verdict: Verdict; lang?: 'en' | 'ar' }) {
  return <Pill tone={VERDICT[verdict]}>{VERDICT_LABEL[verdict][lang]}</Pill>
}

const STATUS: Record<RunStatus, [string, string]> = {
  queued: ['Queued', 'bg-subtle text-ink-2'],
  planning: ['Planning', 'bg-accent-soft text-accent'],
  awaiting_approval: ['Awaiting approval', 'bg-partial-bg text-partial'],
  researching: ['Researching', 'bg-accent-soft text-accent'],
  drafting: ['Drafting', 'bg-accent-soft text-accent'],
  verifying: ['Verifying', 'bg-accent-soft text-accent'],
  completed: ['Completed', 'bg-supported-bg text-supported'],
  failed: ['Failed', 'bg-unsupported-bg text-unsupported'],
  cancelled: ['Cancelled', 'bg-subtle text-ink-2'],
  budget_exhausted: ['Budget exhausted', 'bg-partial-bg text-partial'],
}

export function StatusPill({ status }: { status: RunStatus }) {
  const [label, tone] = STATUS[status]
  return <Pill tone={tone}>{label}</Pill>
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      dir="ltr"
      className="h-6 w-11 shrink-0 rounded-full bg-line-strong p-0.5 data-[state=checked]:bg-accent"
    >
      <Switch.Thumb className="block size-5 rounded-full bg-surface transition-transform data-[state=checked]:translate-x-5" />
    </Switch.Root>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: [T, string][]
  label: string
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className="flex gap-0.5 rounded-[10px] bg-subtle p-[3px]"
    >
      {options.map(([key, text]) => (
        <ToggleGroup.Item
          key={key}
          value={key}
          className="flex-1 whitespace-nowrap rounded-md px-3 py-1.5 font-medium text-ink-2 data-[state=on]:bg-surface data-[state=on]:text-ink data-[state=on]:shadow-sm"
        >
          {text}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}

export function RangeSlider({
  value,
  onChange,
  min,
  max,
  step,
  label,
}: {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  label: string
}) {
  return (
    <Slider.Root
      value={[value]}
      onValueChange={([v]) => onChange(v)}
      min={min}
      max={max}
      step={step}
      className="relative flex h-6 touch-none items-center"
    >
      <Slider.Track className="relative h-1.5 grow rounded-full bg-subtle">
        <Slider.Range className="absolute h-full rounded-full bg-accent" />
      </Slider.Track>
      <Slider.Thumb aria-label={label} className="block size-6 rounded-full border-2 border-accent bg-surface" />
    </Slider.Root>
  )
}

/** Turns amber at 80% of the cap and red when it is used up (design doc section 8). */
export function Meter({ label, used, cap, format }: { label: string; used: number; cap: number; format: (n: number) => string }) {
  const share = cap ? Math.min(used / cap, 1) : 0
  const tone = share >= 1 ? 'bg-unsupported' : share >= 0.8 ? 'bg-partial' : 'bg-accent'
  return (
    <div>
      <div className="mb-1.5 flex justify-between gap-3 text-xs">
        <span className="text-ink-2">{label}</span>
        <span className="font-medium tabular-nums">
          {format(used)} of {format(cap)}
        </span>
      </div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used} className="h-1.5 rounded-full bg-subtle">
        <div className={cx('h-full rounded-full transition-[width]', tone)} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  )
}

export function Loading({ error }: { error?: Error | null }) {
  return (
    <p role={error ? 'alert' : 'status'} className="p-8 text-ink-2">
      {error ? error.message : 'Loading…'}
    </p>
  )
}

'use client'

export default function SortSelect<T extends string>({ value, options, onChange }: {
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
      <span className="text-[var(--tikkitte-ink-soft)]">Sort</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="create-input min-h-11 w-auto text-sm"
      >
        {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
  )
}

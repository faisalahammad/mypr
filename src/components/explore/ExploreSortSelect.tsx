'use client'

/**
 * Sort menu that submits its GET form on change; the form's Search button covers no-JS.
 * Options come in as a prop so this client file never imports the server-only explore lib.
 */
export function ExploreSortSelect({ value, options }: { value: string; options: Record<string, string> }) {
  return (
    <label className="shrink-0">
      <span className="sr-only">Sort developers</span>
      <select
        name="sort"
        defaultValue={value}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="h-10 rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {Object.entries(options).map(([key, label]) => (
          <option key={key} value={key}>
            Sort: {label}
          </option>
        ))}
      </select>
    </label>
  )
}

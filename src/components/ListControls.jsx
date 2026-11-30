import { Search } from './Icons';

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="relative block">
      <span className="sr-only">Search</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className="input pl-11" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

// options = [[value, label], …]
export function Select({ label, value, onChange, options }) {
  return (
    <select className="input" aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{label}</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

export function Pager({ page, pages, go }) {
  if (pages < 2) return null;
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
      <button disabled={page <= 1} onClick={() => go(page - 1)} className="btn-ghost px-4 py-2 disabled:opacity-40">← Previous</button>
      <span className="px-2 text-sm text-slate-500">Page {page} of {pages}</span>
      <button disabled={page >= pages} onClick={() => go(page + 1)} className="btn-ghost px-4 py-2 disabled:opacity-40">Next →</button>
    </nav>
  );
}

import { useEffect, useMemo, useState } from 'react';
import Loader from './Loader';
import EmptyState from './EmptyState';
import { SearchBox, Select, Pager } from './ListControls';
import { External, Pin, Clock, Info } from './Icons';
import { countryName } from '../lib/countries';
import { useListParams } from '../lib/useListParams';
import { unique } from '../lib/useFilters';
import { showDate } from '../lib/erasmus';

const PAGE = 25;
const SOURCE = 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en';
let cache = null;

export function useMundus() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (!cache) fetch('/erasmus-mundus.json').then(r => r.json()).then(d => setData(cache = d)).catch(() => setData({ rows: [] }));
  }, []);
  return data;
}

const today = () => new Date().toISOString().slice(0, 10);
const row = (label, value) => value ? <p className="text-sm"><span className="font-semibold text-navy-900">{label}: </span>{value}</p> : null;
const uni = o => o.country ? `${o.name} (${countryName(o.country)})` : o.name;

export default function ErasmusMundus() {
  const data = useMundus();
  const { values: f, set, page } = useListParams(['q', 'subject', 'country', 'years']);

  const list = useMemo(() => {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.rows || []).filter(r =>
      words.every(w => `${r.title} ${r.name} ${r.fields.join(' ')} ${r.unis.map(o => o.name).join(' ')} ${r.about}`.toLowerCase().includes(w)) &&
      (!f.subject || r.fields.includes(f.subject)) &&
      (!f.country || r.countries.includes(f.country)) &&
      (!f.years || r.length === f.years)
    );
  }, [data, f.q, f.subject, f.country, f.years]);

  if (!data) return <Loader />;
  if (!data.rows.length) return <p className="card p-6">The catalogue couldn't be loaded right now. Open it on <a className="font-semibold underline" href={SOURCE} target="_blank" rel="noreferrer">the official website</a>.</p>;

  const countries = unique(data.rows.flatMap(r => r.countries)), subjects = unique(data.rows.flatMap(r => r.fields)), lengths = unique(data.rows.map(r => r.length));
  const pages = Math.ceil(list.length / PAGE);
  const go = n => { set('page', String(n)); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }); };

  return (
    <div>
      <p className="mb-4 flex gap-2 rounded-xl bg-orange-50 p-4 text-sm">
        <Info className="mt-0.5 shrink-0 text-orange-600" width={18} height={18} />
        <span>Joint Master's degrees in several countries, open to students from all over the world. Most take applications from October to January. Many give scholarships, but some are at the end of their funding: check on the programme's own website.</span>
      </p>
      <div className="card p-4 sm:p-5">
        <SearchBox value={f.q} onChange={v => set('q', v)} placeholder="Search: data science, food, space, a university…" />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {subjects.length > 0 && <Select label="All subjects" value={f.subject} onChange={v => set('subject', v)} options={subjects.map(x => [x, x])} />}
          <Select label="Any country" value={f.country} onChange={v => set('country', v)} options={countries.map(c => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]))} />
          {lengths.length > 0 && <Select label="Any length" value={f.years} onChange={v => set('years', v)} options={lengths.map(x => [x, x])} />}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span><strong className="text-navy-900">{list.length}</strong> of {data.rows.length} Erasmus Mundus Master's</span>
          <span>Source: <a className="underline" href={SOURCE} target="_blank" rel="noreferrer">EACEA, European Commission</a> · updated {data.updated}</span>
        </div>
      </div>

      {list.length === 0 ? <EmptyState text="No Erasmus Mundus programmes match." /> : (
        <ul className="mt-5 space-y-3">
          {list.slice((page - 1) * PAGE, page * PAGE).map(r => (
            <li key={r.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap gap-1.5">
                {r.name && <span className="chip-orange">{r.name}</span>}
                {r.fields.map(x => <span key={x} className="chip bg-slate-100 text-slate-600">{x}</span>)}
                {r.until && (r.until >= today()
                  ? <span className="chip bg-green-50 text-green-700">EU funding until {showDate(r.until)}</span>
                  : <span className="chip bg-amber-50 text-amber-700">EU funding ended {showDate(r.until)}</span>)}
              </div>
              <h3 className="mt-2 text-base font-bold leading-snug">{r.title}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                {r.countries.length > 0 && <span className="inline-flex items-start gap-1"><Pin className="mt-0.5 shrink-0" width={13} height={13} />{r.countries.map(countryName).join(', ')}</span>}
                {r.length && <span className="inline-flex items-center gap-1"><Clock width={13} height={13} />{r.length}</span>}
              </p>
              {r.about && <p className="mt-2 break-words text-sm">{r.about}</p>}
              <div className="mt-2 space-y-1 break-words">
                {row('Coordinator', r.unis.filter(o => o.lead).map(uni).join(', '))}
                {row('Partner universities', r.unis.filter(o => !o.lead).map(uni).join(', '))}
                {row('Selected for EU funding', r.call)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="btn-navy px-4 py-2">Details and apply <External width={15} height={15} /></a>}
                {r.project && <a href={`https://erasmus-plus.ec.europa.eu/projects/search/details/${r.project}`} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2">EU project page <External width={15} height={15} /></a>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} go={go} />
    </div>
  );
}

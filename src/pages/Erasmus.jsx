import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import { SearchBox, Select, Pager } from '../components/ListControls';
import { External, Pin, Clock, Info } from '../components/Icons';
import { countryName } from '../lib/countries';
import { COSTS, LENGTHS, MORE, feeLabel, filterCalls, isNew, showDate, showLength, unpack } from '../lib/erasmus';
import { useListParams } from '../lib/useListParams';
import { unique } from '../lib/useFilters';

const PAGE = 20;
const cache = {};

// Shows the copy saved at build time first, then replaces it with the live list.
function useCalls(kind) {
  const [state, setState] = useState(cache);
  useEffect(() => {
    if (cache[kind]?.live) return;
    const put = (data, live) => {
      if (!data?.rows?.length || (!live && cache[kind]?.live)) return false;
      cache[kind] = { data, live };
      setState({ ...cache });
      return true;
    };
    const load = (url, live) => fetch(url).then(r => r.json()).then(d => put(d, live)).catch(() => false);
    Promise.all([load(`/erasmus-${kind}.json`, false), load(`/api/erasmus?kind=${kind}`, true)])
      .then(ok => { if (!ok.some(Boolean) && !cache[kind]) setState({ ...cache, [kind]: { failed: true } }); });
  }, [kind]);
  return state[kind];
}

const daysLeft = (d, today) => Math.round((new Date(d) - new Date(today)) / 864e5);

function Deadline({ x, today }) {
  if (!x.deadline) return <span className="chip bg-slate-100 text-slate-600">{x.src === 'European Youth Portal' ? 'No deadline' : 'Deadline not stated – apply now'}</span>;
  const left = daysLeft(x.deadline, today);
  return <span className={`chip ${left <= 7 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>Apply by {showDate(x.deadline)}{left === 0 ? ' (today)' : left <= 14 ? ` (${left} day${left === 1 ? '' : 's'} left)` : ''}</span>;
}

function Countries({ x }) {
  if (!x.from.length) return <span>see the call</span>;
  const names = x.from.map(countryName).sort((a, b) => a.localeCompare(b));
  if (names.length >= 150) return <span>all countries in the world</span>;
  if (names.length <= 8) return <span>{names.join(', ')}</span>;
  return (
    <details className="inline">
      <summary className="inline cursor-pointer underline decoration-orange">{names.length} countries{x.from.includes('FR') ? ', France included' : ''}</summary>
      <span className="mt-1 block text-xs text-slate-500">{names.join(', ')}</span>
    </details>
  );
}

function Call({ x, today }) {
  const volunteering = x.src === 'European Youth Portal';
  const row = (label, value) => value && <p className="text-sm"><span className="font-semibold text-navy-900">{label}: </span>{value}</p>;
  return (
    <li className="card p-4 sm:p-5">
      <div className="flex flex-wrap gap-1.5">
        {isNew(x, today) && <span className="chip !bg-navy !text-white">New</span>}
        <span className="chip-orange">{x.type}</span>
        <span className={`chip ${x.fee === 0 ? 'bg-green-50 text-green-700' : x.fee === '' ? 'bg-slate-100 text-slate-600' : 'bg-purple-50 text-purple-700'}`}>{feeLabel(x)}</span>
        <Deadline x={x} today={today} />
      </div>
      <h3 className="mt-2 break-words text-base font-bold leading-snug">{x.title}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium text-navy-900"><Pin width={13} height={13} />{[x.town, x.country && countryName(x.country)].filter(Boolean).join(', ')}</span>
        <span>{x.flexible ? `between ${showDate(x.start)} and ${showDate(x.end)}` : x.start === x.end ? showDate(x.start) : `${showDate(x.start)} – ${showDate(x.end)}`}</span>
        <span className="inline-flex items-center gap-1"><Clock width={13} height={13} />{showLength(x.days)}</span>
      </p>
      {x.text && <p className="mt-2 break-words text-sm">{x.text}</p>}
      <div className="mt-2 space-y-1 break-words">
        {row('Published', x.posted && showDate(x.posted))}
        {row('New since', x.seen && showDate(x.seen))}
        {row('You must live in', <Countries x={x} />)}
        {row('For', x.who)}
        {row('Send', x.needs)}
        {row('Language', x.lang)}
        {row('Fee', !volunteering && x.fee !== 0 && x.cost)}
        {row('Food and bed', x.stay)}
        {row('Travel', x.travel)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href={x.url} target="_blank" rel="noreferrer" className="btn-navy px-4 py-2">Details and apply <External width={15} height={15} /></a>
        {x.apply && <a href={x.apply} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2">Form or info pack <External width={15} height={15} /></a>}
        <span className="text-xs text-slate-500">Source: {x.src}{x.org ? ` · ${x.org}` : ''}</span>
      </div>
    </li>
  );
}

const countryOptions = codes => unique(codes).map(c => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]));

export default function Erasmus() {
  const { values: f, set, page, setParams } = useListParams(['view', 'q', 'from', 'to', 'type', 'length', 'cost', 'sort']);
  const kind = f.view === 'volunteering' ? 'volunteering' : 'short';
  const calls = useCalls(kind);
  const today = new Date().toISOString().slice(0, 10);
  const items = useMemo(() => unpack(calls?.data, today), [calls, today]);
  const list = useMemo(() => filterCalls(items, f), [items, JSON.stringify(f)]);
  const pages = Math.ceil(list.length / PAGE);
  const go = n => { set('page', String(n)); document.getElementById('calls')?.scrollIntoView({ behavior: 'smooth' }); };
  // "I live in" stays when switching tabs, the other filters may not exist there.
  const open = view => setParams({ ...(view === 'volunteering' && { view }), ...(f.from && { from: f.from }) }, { replace: true });

  return (
    <>
      <PageHeader eyebrow="Erasmus+" title="Erasmus+ projects: go to another EU country for a week, often for free">
        Youth exchanges, training courses and volunteering that are open now, in one list. Search by country, length, cost and who can apply. New calls are added automatically several times a day.
      </PageHeader>
      <div className="container-x pb-4">
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ['Short projects', 'Youth exchanges (age 13–30) and training courses, usually 5 to 10 days. The EU grant normally pays food and bed, and travel up to a limit. You are not paid a salary.'],
            ['Volunteering', 'European Solidarity Corps, age 18–30 (35 for humanitarian aid). From 2 weeks to 12 months. Travel, bed, food and insurance are covered, plus pocket money.'],
            ['Who can apply?', 'You must normally live in one of the countries of the call. Studying in France? Choose France in "I live in". Living in Pakistan? Choose Pakistan: there are few calls, but some are open to the whole world.']
          ].map(([title, text]) => (
            <div key={title} className="card p-5"><h2 className="font-bold">{title}</h2><p className="mt-1.5 text-sm">{text}</p></div>
          ))}
        </div>
        <p className="mt-4 text-sm">Looking for a full Master's degree? See the <Link to="/programs?view=mundus" className="font-medium text-navy underline decoration-orange">Erasmus Mundus catalogue</Link>.</p>

        <div id="calls" className="mt-8 flex scroll-mt-20 flex-wrap gap-2 border-b border-slate-200" role="tablist">
          {[['short', 'Short projects'], ['volunteering', 'Volunteering']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={kind === id} onClick={() => open(id)}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${kind === id ? 'border-orange text-navy-900' : 'border-transparent text-slate-500 hover:text-navy'}`}>{label}</button>
          ))}
        </div>

        <div className="card mt-6 p-4 sm:p-5">
          <SearchBox value={f.q} onChange={v => set('q', v)} placeholder="Search: art, sport, climate, digital, Barcelona…" />
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Select label="I live in: any country" value={f.from} onChange={v => set('from', v)} options={countryOptions(items.flatMap(x => x.from))} />
            <Select label="Project in: any country" value={f.to} onChange={v => set('to', v)} options={countryOptions(items.map(x => x.country))} />
            <Select label="All types" value={f.type} onChange={v => set('type', v)} options={unique(items.map(x => x.type)).map(t => [t, t])} />
            <Select label="Any length" value={f.length} onChange={v => set('length', v)} options={LENGTHS.filter(l => items.some(x => l.test(x.days))).map(l => [l.id, l.label])} />
            {kind === 'short' && <Select label="Any cost" value={f.cost} onChange={v => set('cost', v)} options={COSTS.map(c => [c.id, c.label])} />}
            <Select label="Sort: deadline first" value={f.sort} onChange={v => set('sort', v)} options={[...(kind === 'short' ? [['new', 'Sort: newest first']] : []), ['start', 'Sort: start date first']]} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span><strong className="text-navy-900">{list.length}</strong> of {items.length} open calls</span>
            {calls?.data && <span>Updated {new Date(calls.data.updated).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>

        {calls?.failed ? <p className="card mt-5 p-6">The list couldn't be loaded right now. Please try again in a minute, or use the official websites below.</p>
          : !calls ? <Loader />
          : list.length === 0 ? <EmptyState text="No open calls match." />
          : <ul className="mt-5 space-y-3">{list.slice((page - 1) * PAGE, page * PAGE).map(x => <Call key={x.id} x={x} today={today} />)}</ul>}
        <Pager page={page} pages={pages} go={go} />

        <p className="mt-6 flex gap-2 rounded-xl bg-orange-50 p-4 text-sm">
          <Info className="mt-0.5 shrink-0 text-orange-600" width={18} height={18} />
          <span>We copy the main facts only. Always read the full call before you apply or book a ticket: dates, fees and travel limits can change. Calls from Telegram and Youth Works Hub are posted by others and are not checked by us. Never send money to a person you do not know, and check that your visa or residence permit lets you travel.</span>
        </p>

        <section className="mt-14">
          <h2 className="text-2xl font-bold">Where to find more calls</h2>
          <p className="mt-2 max-w-2xl">Many projects are announced only a few weeks before, so follow the channels of your country too. ✓ = already in our list.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {MORE.map(g => (
              <div key={g.title} className="card p-5">
                <h3 className="font-bold">{g.title}</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {g.links.map(([label, url, read]) => (
                    <li key={url}><a href={url} target="_blank" rel="noreferrer" className="font-medium text-navy hover:text-orange-600">{label}</a>{read && <span className="text-green-700" title="Already in our list"> ✓</span>}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

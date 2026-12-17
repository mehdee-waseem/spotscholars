import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { SearchBox, Select, Pager } from '../components/ListControls';
import { External, Pin, Info } from '../components/Icons';
import { useListParams } from '../lib/useListParams';
import { matches, unique } from '../lib/useFilters';
import { STATUS, status, isClosed, nextDeadline, sortForStudents, daysLeft } from '../lib/applyDirect';
import data from '../data/direct-apply.json';

const PAGE = 20;
const today = () => new Date().toISOString().slice(0, 10);
const showDate = d => d.length === 7
  ? new Date(d + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const euros = n => `€${n.toLocaleString('en-GB')}`;

function When({ x, now }) {
  const s = status(x, now);
  const next = nextDeadline(x, now);
  if (s === 'deadline') return <span className="chip bg-amber-50 text-amber-700">Apply by {showDate(next)} · opening date not published</span>;
  if (s === 'tbc') return <span className="chip bg-slate-100 text-slate-600">Dates not published yet</span>;
  if (s === 'open') {
    const left = next ? daysLeft(next, now) : null;
    return <span className={`chip ${left !== null && left <= 14 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>Open now{next ? ` · apply by ${showDate(next)}` : ''}{left !== null && left <= 14 ? ` (${left} day${left === 1 ? '' : 's'} left)` : ''}</span>;
  }
  return <span className="chip bg-amber-50 text-amber-700">Opens {x.opens.length === 7 ? 'in ' : ''}{showDate(x.opens)}{next ? ` · apply by ${showDate(next)}` : ''}</span>;
}

function Programme({ x, now }) {
  return (
    <li className="card p-4 sm:p-5">
      <div className="flex flex-wrap gap-1.5">
        <span className="chip-orange">{x.level}</span>
        <span className="chip">{x.field}</span>
        <span className="chip bg-green-50 text-green-700">{x.fee === 0 ? 'No tuition fee' : `${euros(x.fee)} a year`}</span>
        <When x={x} now={now} />
      </div>
      <h3 className="mt-2 break-words text-base font-bold leading-snug">{x.title}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
        <span className="font-medium text-navy-900">{x.institution}</span>
        <span className="inline-flex items-center gap-1"><Pin width={13} height={13} />{x.city}</span>
        <span>{x.language}</span>
      </p>
      <div className="mt-2 space-y-1 break-words text-sm">
        {x.rounds && <p><span className="font-semibold text-navy-900">Application rounds: </span>{x.rounds}</p>}
        {x.feeNote && <p><span className="font-semibold text-navy-900">Fee: </span>{x.feeNote}</p>}
        {x.note && <p className="text-xs font-medium text-orange-600">{x.note}</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={x.link} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2 text-sm">Programme page <External width={15} height={15} /></a>
        {x.apply && x.apply !== x.link && <a href={x.apply} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2 text-sm">Where to apply <External width={15} height={15} /></a>}
      </div>
    </li>
  );
}

export default function ApplyDirect() {
  const now = today();
  const { values, set, page } = useListParams(['q', 'when', 'field', 'institution', 'page']);
  const open = useMemo(() => data.programmes.filter(x => !isClosed(x, now)), [now]);
  const list = sortForStudents(open.filter(x =>
    matches(`${x.title} ${x.field} ${x.institution} ${x.city}`, values.q) &&
    (!values.when || status(x, now) === values.when) &&
    (!values.field || x.field === values.field) &&
    (!values.institution || x.institution === values.institution)
  ), now);
  const pages = Math.ceil(list.length / PAGE);
  const shown = list.slice((page - 1) * PAGE, page * PAGE);

  return (
    <>
      <PageHeader eyebrow="Programs" title="Apply directly: public universities, under €5,000 a year">
        Missed the Études en France deadline? These Master's programmes at French <strong>public</strong> universities and engineering schools take applications on their own website, including from students in Pakistan. Every fee is under €5,000 a year.
      </PageHeader>
      <div className="container-x">
        <div className="rounded-xl bg-orange-50 p-4 text-sm">
          <p className="flex gap-2 font-semibold text-navy-900"><Info className="mt-0.5 shrink-0 text-orange-600" width={18} height={18} />How it works</p>
          <ol className="ml-7 mt-2 list-decimal space-y-1">
            <li>Apply on the programme's own website before its deadline.</li>
            <li>When you get your admission letter, log in to Études en France and choose <strong>"I am already accepted"</strong> (pre-consular). Upload the letter.</li>
            <li>Campus France then gives you an interview, and you apply for the visa.</li>
          </ol>
          <p className="ml-7 mt-2">If a programme page says students from Pakistan must apply through Études en France, it is not on this list. Read the full <Link to="/guide/admissions" className="font-medium text-navy underline decoration-orange">admissions guide</Link>.</p>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <SearchBox value={values.q} onChange={v => set('q', v)} placeholder="Search by subject, university or city…" />
          <Select label="Any date" value={values.when} onChange={v => set('when', v)} options={STATUS} />
          <Select label="Any field" value={values.field} onChange={v => set('field', v)} options={unique(open.map(x => x.field)).map(f => [f, f])} />
          <Select label="Any institution" value={values.institution} onChange={v => set('institution', v)} options={unique(open.map(x => x.institution)).map(i => [i, i])} />
        </div>
        <p className="mt-3 text-sm text-slate-500">{list.length} programme{list.length === 1 ? '' : 's'} · dates checked on the official pages on {showDate(data.checked)}</p>

        {shown.length === 0 ? <EmptyState text="No programmes match your search." /> : (
          <ul className="mt-6 space-y-4">{shown.map(x => <Programme key={x.id} x={x} now={now} />)}</ul>
        )}
        <Pager page={page} pages={pages} go={p => set('page', String(p))} />

        <p className="mt-8 flex gap-2 rounded-xl bg-slate-50 p-4 text-sm">
          <Info className="mt-0.5 shrink-0 text-slate-500" width={18} height={18} />
          Fees are for non-EU students for 2026–27 (a national Master's costs €3,950 a year; many universities charge less). Dates change every year: always confirm on the programme's own page before you apply.
        </p>
      </div>
    </>
  );
}

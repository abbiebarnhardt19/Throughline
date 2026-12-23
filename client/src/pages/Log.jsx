import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppHeader from '../components/AppHeader';
import PatternStrip from '../components/PatternStrip';
import SymptomCard from '../components/SymptomCard';
import './Log.css';

const pickList = (r) =>
  Array.isArray(r) ? r : r?.data ?? r?.symptoms ?? [];

//normalize fields to prevent mismatches
const normalize = (s) => ({
  id: s._id ?? s.id,
  name: s.name ?? s.symptomName ?? s.type ?? 'Untitled entry',
  severity: Number(s.severity ?? 0),
  onset: s.onsetDate ?? s.onset ?? s.date ?? s.createdAt ?? null,
  notes: s.notes ?? s.description ?? '',
  duration: s.duration ?? null,
  medications: Array.isArray(s.medications) ? s.medications : []
});

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const dayLabel = (d) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - d) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric'
  });
};

export default function Log() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [query, setQuery]     = useState('');
  const [minSev, setMinSev]   = useState(0);

  const isPatient = user?.role === 'patient';
  const userId = user?._id ?? user?.id;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!userId) {
        // show no user instead of no logs
        setError('Could not determine your user ID. The /api/auth/me response may be shaped differently than expected.');
        setLoading(false);
        return;
    }

    try {
        const r = await api.listSymptoms(userId);
        setEntries(pickList(r).map(normalize));
    } catch (err) {
        setError(err.message);
    } finally {
        setLoading(false);
    }
    }, [userId]);

  useEffect(() => { load(); }, [load]);

// type n to make. anew log
  useEffect(() => {
    if (!isPatient) return;
    const onKey = (e) => {
      if (e.key !== 'n' || e.metaKey || e.ctrlKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      navigate('/log/new');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPatient, navigate]);

  //deleting logs
  const handleDelete = async (entry) => {
    if (!window.confirm(`Delete "${entry.name}"? This cannot be undone.`)) return;
    const previous = entries;
    setEntries((list) => list.filter((e) => e.id !== entry.id));  // optimistic
    try {
      await api.deleteSymptom(entry.id);
    } catch (err) {
      setEntries(previous);                                        // roll back
      setError(`Could not delete: ${err.message}`);
    }
  };

//filter logs by name and seveirty
  const visible = entries.filter((e) => {
    if (e.severity < minSev) return false;
    //normalize names
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return e.name.toLowerCase().includes(q) || e.notes.toLowerCase().includes(q);
  });

//sort logs and group by day
  const sorted = [...visible].sort(
    (a, b) => new Date(b.onset || 0) - new Date(a.onset || 0)
  );

  const groups = [];
  sorted.forEach((e) => {
    const d = e.onset ? new Date(e.onset) : new Date(0);
    d.setHours(0, 0, 0, 0);
    const key = dayKey(d);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, date: d, items: [e] });
  });


    const status =
    loading            ? 'loading' :
    error              ? 'error'   :
    entries.length === 0 ? 'empty' :
    sorted.length === 0  ? 'filtered' :
                            'ready';

  const filtering = query.trim() !== '' || minSev > 0;

  return (
    <div className="log">
      <AppHeader />

      <main className="log__main">
        <div className="log__intro">
        <h1 className="log__title">{isPatient ? 'Your log' : 'Log'}</h1>
        <p className="log__sub">
            {status === 'loading' && 'Loading…'}
            {status === 'error'   && 'Could not load entries.'}
            {status === 'empty'   && 'Nothing recorded yet.'}
            {(status === 'ready' || status === 'filtered') &&
            `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} recorded.`}
        </p>
        </div>

{/* set analyytics bar */}
        {status === 'ready' || status === 'filtered' ? <PatternStrip entries={entries} /> : null}

{/* then filters */}
        {entries.length > 0 && (
          <div className="filters">
            <label className="filters__search">
              <span className="sr-only">Search entries</span>
              <input
                type="search"
                placeholder="Search entries and notes…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            <label className="filters__sev">
              <span>Severity {minSev > 0 ? `${minSev}+` : 'any'}</span>
              <input
                type="range" min="0" max="10" step="1"
                value={minSev}
                onChange={(e) => setMinSev(Number(e.target.value))}
              />
            </label>

            {filtering && (
              <button
                className="filters__clear"
                onClick={() => { setQuery(''); setMinSev(0); }}
              >
                Clear
              </button>
            )}
          </div>
        )}
        {/* then errors */}

        {status === 'loading' && <p className="log__status">Loading your entries…</p>}

        {status === 'error' && (
        <div className="alert" role="alert">
            <p className="alert__msg">{error}</p>
            <button className="linkish" onClick={load}>Try again</button>
        </div>
        )}

        {/* no logs dispaly */}

        {status === 'empty' && (
        <div className="empty">
            <p className="empty__head">The first entry is the hardest.</p>
            <p className="empty__body">
            {isPatient
                ? 'Log a headache while the details are fresh — what it felt like, when it started, what you took. Patterns need a few weeks to show themselves, so the sooner you start, the sooner the picture appears.'
                : 'This patient has not recorded any symptoms yet.'}
            </p>
            {isPatient && (
            <button className="btn" onClick={() => navigate('/log/new')}>
                Record your first entry
            </button>
            )}
        </div>
        )}

        {/* show logs */}


        {status === 'ready' && groups.map((g) => (
        <section className="day" key={g.key}>
            {/* …unchanged… */}
        </section>
        ))}
        {/* has data, but filters hid it all */}
        {!loading && entries.length > 0 && sorted.length === 0 && (
          <div className="empty empty--sm">
            <p className="empty__head">No entries match.</p>
            <button
              className="linkish"
              onClick={() => { setQuery(''); setMinSev(0); }}
            >
              Clear filters
            </button>
          </div>
        )}

        {/* the timeline */}
        {groups.map((g) => (
          <section className="day" key={g.key}>
            <h2 className="day__label">
              {dayLabel(g.date)}
              <span className="day__count">
                {g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}
              </span>
            </h2>
            <div className="day__items">
              {g.items.map((e) => (
                <SymptomCard
                  key={e.id}
                  entry={e}
                  canEdit={isPatient}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        ))}
      </main>

      {/* only patients can log */}
      {isPatient && (
        <button
          className="fab"
          onClick={() => navigate('/log/new')}
          aria-label="Record a new entry"
        >
          <span className="fab__plus" aria-hidden="true">+</span>
          <span className="fab__text">Record entry</span>
        </button>
      )}
    </div>
  );
}
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppHeader from '../components/AppHeader';
import SeverityMeter from '../components/SeverityMeter';
import './Patients.css';

const unwrap = (p) => (Array.isArray(p) ? p : p?.data ?? []);

const sevTone = (v) =>
  v <= 3 ? 'var(--sev-low)' : v <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';

//show data and time together
const toDate = (d, t) => (d ? new Date(`${d}T${t || '00:00'}`) : null);


//normalize to prevent mismatch
const normalize = (s) => ({
  id: s._id ?? s.id,
  name: s.name ?? 'Untitled entry',
  severity: Number(s.severity ?? 0),
  onset: toDate(s.onsetDate, s.onsetTime),
  onsetDate: s.onsetDate ?? '',
  duration: s.duration ?? null,
  notes: s.notes ?? '',
  medications: Array.isArray(s.medications) ? s.medications : []
});

const dayLabel = (iso) => {
  const d = toDate(iso);
  if (!d) return 'Undated';
  return d.toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric'
  });
};

export default function Patients() {
  const { user } = useAuth();

  const [patients, setPatients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [entries, setEntries] = useState([]);

  const [search, setSearch] = useState('');
  const [minSeverity, setMinSeverity] = useState('');
  const [from, setFrom] = useState('');

  const [loadingRoster, setLoadingRoster] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [error, setError] = useState(null);

// list patients
  const loadRoster = useCallback(async () => {
    setLoadingRoster(true);
    setError(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const list = unwrap(await api.myPatients(q));
      setPatients(list);
      setSelected((cur) =>
        list.find((p) => (p._id ?? p.id) === cur?.id) ? cur : null
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingRoster(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadRoster, 250); 
    return () => clearTimeout(t);
  }, [loadRoster]);

//look at one patient's logs
  const loadLogs = useCallback(async () => {
    if (!selected) { setEntries([]); return; }
    setLoadingLogs(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (minSeverity) params.set('minSeverity', minSeverity);
      if (from) params.set('from', from);
      const q = params.toString() ? `?${params}` : '';

      const list = unwrap(await api.listSymptoms(selected.id, q));
      setEntries(list.map(normalize));
    } catch (e) {
      setError(e.message);
      setEntries([]);
    } finally {
      setLoadingLogs(false);
    }
  }, [selected, minSeverity, from]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

//show overall stats
  const stats = useMemo(() => {
    if (!entries.length) return null;
    const sevs = entries.map((e) => e.severity);
    return {
      count: entries.length,
      avg: (sevs.reduce((a, b) => a + b, 0) / sevs.length).toFixed(1),
      worst: Math.max(...sevs)
    };
  }, [entries]);

  const grouped = useMemo(() => {
    const map = new Map();
    [...entries]
      .sort((a, b) => (b.onset?.getTime() ?? 0) - (a.onset?.getTime() ?? 0))
      .forEach((e) => {
        const key = e.onsetDate || 'undated';
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(e);
      });
    return [...map.entries()];
  }, [entries]);

  if (user?.role !== 'provider') {
    return (
      <div className="pts">
        {/* topbar */}
        <AppHeader />
        <main className="pts__main">
          {/* boot out patients */}
          <p className="pts__status">This page is for providers.</p>
          <Link
                to={`/log/${e.id}`}
                state={{ from: `/patients?patient=${selected.id}` }}
                className="pentry__link"
                >
                {e.name}
            </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="pts">
      {/* topbar */}
      <AppHeader />
      {/* show provider patients */}

      <main className="pts__main">
        <header className="pts__head">
          <h1 className="pts__title">Your patients</h1>
          <p className="pts__sub">
            {patients.length
              ? `${patients.length} assigned to you`
              : 'No patients assigned yet'}
          </p>
        </header>

        {error && <div className="alert" role="alert">{error}</div>}

        <div className="pts__split">

          {/* ---------- roster ---------- */}
          <aside className="roster">
            <input
              className="roster__search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name"
              aria-label="Search patients"
            />

            {loadingRoster && <p className="roster__status">Loading…</p>}

            {!loadingRoster && patients.length === 0 && (
              <p className="roster__status">
                {search ? 'No matches.' : 'Nobody is assigned to you yet.'}
              </p>
            )}

            <ul className="roster__list">
              {patients.map((p) => {
                const id = p._id ?? p.id;
                const isOn = selected?.id === id;
                return (
                  <li key={id}>
                    <button
                      className={`roster__item ${isOn ? 'is-on' : ''}`}
                      onClick={() => setSelected({ id, name: p.name, email: p.email })}
                      aria-pressed={isOn}
                    >
                      <span className="roster__name">{p.name}</span>
                      <span className="roster__email">{p.email}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* ---------- logs ---------- */}
          <section className="chart">
            {!selected && (
              <p className="chart__empty">
                Select a patient to review their entries.
              </p>
            )}

            {selected && (
              <>
                <div className="chart__head">
                  <div>
                    <h2 className="chart__name">{selected.name}</h2>
                    <p className="chart__email">{selected.email}</p>
                  </div>

                  {stats && (
                    <dl className="chart__stats">
                      <div><dt>Entries</dt><dd>{stats.count}</dd></div>
                      <div><dt>Average</dt><dd>{stats.avg}</dd></div>
                      <div>
                        <dt>Worst</dt>
                        <dd style={{ color: sevTone(stats.worst) }}>{stats.worst}</dd>
                      </div>
                    </dl>
                  )}
                </div>

                <div className="chart__filters">
                  <label className="minifield">
                    <span>Since</span>
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                    />
                  </label>

                  <label className="minifield">
                    <span>Severity at least</span>
                    <select
                      value={minSeverity}
                      onChange={(e) => setMinSeverity(e.target.value)}
                    >
                      <option value="">Any</option>
                      {[3, 5, 7, 9].map((n) => (
                        <option key={n} value={n}>{n}+</option>
                      ))}
                    </select>
                  </label>

                  {(from || minSeverity) && (
                    <button
                      className="minifield__clear"
                      onClick={() => { setFrom(''); setMinSeverity(''); }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {loadingLogs && <p className="chart__empty">Loading entries…</p>}

                {!loadingLogs && entries.length === 0 && (
                  <p className="chart__empty">
                    {from || minSeverity
                      ? 'No entries match those filters.'
                      : 'This patient has not recorded anything yet.'}
                  </p>
                )}

                {!loadingLogs && grouped.map(([day, list]) => (
                  <div key={day} className="daygroup">
                    <h3 className="daygroup__label">{dayLabel(day)}</h3>

                    {list.map((e) => (
                      <article
                        key={e.id}
                        className="pentry"
                        style={{ '--edge': sevTone(e.severity) }}
                      >
                        <div className="pentry__top">
                          <h4 className="pentry__name">
                            <Link to={`/log/${e.id}`} className="pentry__link">
                              {e.name}
                            </Link>
                          </h4>
                          <span className="pentry__time">
                            {e.onset
                              ? e.onset.toLocaleTimeString(undefined, {
                                  hour: 'numeric', minute: '2-digit'
                                })
                              : '—'}
                          </span>
                        </div>

                        <SeverityMeter value={e.severity} showLabel />

                        {e.duration && (
                          <p className="pentry__dur">Lasted {e.duration}</p>
                        )}
                        {e.notes && <p className="pentry__notes">{e.notes}</p>}
                      </article>
                    ))}
                  </div>
                ))}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
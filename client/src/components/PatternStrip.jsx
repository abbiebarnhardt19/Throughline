import './PatternStrip.css';

// create the analytics bar at the top of the log page
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const colorFor = (v) =>
  v <= 3 ? 'var(--sev-low)' : v <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';

// assign logs to their bucket
export default function PatternStrip({ entries, days = 28 }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // build an empty bucket per day, oldest first
  const buckets = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    buckets.push({ date: d, key: dayKey(d), worst: 0, count: 0 });
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]));

  entries.forEach((e) => {
    if (!e.onset) return;
    const b = byKey.get(dayKey(new Date(e.onset)));
    if (!b) return;                   
    b.count += 1;
    b.worst = Math.max(b.worst, e.severity);
  });

  const logged = buckets.filter((b) => b.count > 0);
  const worstOverall = logged.reduce((m, b) => Math.max(m, b.worst), 0);
  const avg = logged.length
    ? (logged.reduce((s, b) => s + b.worst, 0) / logged.length).toFixed(1)
    : '—';

  const fmt = (d) =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <section className="strip" aria-labelledby="strip-head">
      <div className="strip__top">
        <h2 id="strip-head" className="strip__head">Last 28 days</h2>
        <dl className="strip__stats">
          <div><dt>Days logged</dt><dd>{logged.length}</dd></div>
          <div><dt>Avg worst</dt><dd>{avg}</dd></div>
          <div><dt>Peak</dt><dd>{worstOverall || '—'}</dd></div>
        </dl>
      </div>

      <div className="strip__track">
        {buckets.map((b) => (
          <div
            key={b.key}
            className={`strip__day ${b.count ? 'is-logged' : ''}`}
            title={
              b.count
                ? `${fmt(b.date)} — worst ${b.worst}/10, ${b.count} ${b.count === 1 ? 'entry' : 'entries'}`
                : `${fmt(b.date)} — nothing logged`
            }
          >
            <span
              className="strip__bar"
              style={{
                height: b.count ? `${16 + b.worst * 3.4}px` : '3px',
                background: b.count ? colorFor(b.worst) : 'var(--rule)'
              }}
            />
          </div>
        ))}
      </div>

      <div className="strip__axis">
        <span>{fmt(buckets[0].date)}</span>
        <span>Today</span>
      </div>

      {/* ssummary for screen reader*/}
      <p className="sr-only">
        {logged.length} of the last {days} days have entries. Average worst
        severity {avg} out of 10. Peak severity {worstOverall || 0}.
      </p>
    </section>
  );
}
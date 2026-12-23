import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppHeader from '../components/AppHeader';
import './NewEntry.css';

const todayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);     // YYYY-MM-DD
};

const timeLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(11, 16);    // HH:MM
};

// prefilled log
const BLANK = {
  name: '',
  severity: 5,
  onsetDate: todayLocal(),
  onsetTime: timeLocal(),
  duration: '',
  notes: ''
};

const toneFor = (n) =>
  n <= 3 ? 'var(--sev-low)' : n <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';

export default function NewEntry() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [details, setDetails] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return

    //dont let them submit blank
    if (!form.name.trim()) {
      setError('Give this entry a name — "Migraine", "Tension headache", whatever fits.');
      return;
    }

    setSaving(true);
    setError(null);
    setDetails(null);

    try {
// post symptom
        await api.createSymptom({
        name: form.name.trim(),
        severity: Number(form.severity),
        onsetDate: form.onsetDate, 
        onsetTime: form.onsetTime,       
        ...(form.duration.trim() && { duration: form.duration.trim() }),
        ...(form.notes.trim() && { notes: form.notes.trim() })
        });
        //go back to main page after logging

      navigate('/log', { replace: true }); 
    } catch (err) {
      setError(err.message);
      setDetails(Array.isArray(err.details) ? err.details : null);
      setSaving(false);   
    }
  };

  // only users can make logs
  if (user?.role !== 'patient') {
    return (
      <div className="newentry">
        <AppHeader />
        <main className="newentry__main">
          <h1 className="newentry__title">New entry</h1>
          <p className="newentry__sub">Only patients can record entries.</p>
          <button className="btn btn--ghost" onClick={() => navigate('/log')}>
            Back to the log
          </button>
        </main>
      </div>
    );
  }

  const sev = Number(form.severity);

  return (
    <div className="newentry">
      {/* show topbar */}
      <AppHeader />

{/* back button */}
      <main className="newentry__main">
        <button className="backlink" onClick={() => navigate('/log')}>
          ← Back to log
        </button>

{/* yapping */}
        <header className="newentry__head">
          <h1 className="newentry__title">New entry</h1>
          <p className="newentry__sub">Record it while the details are still sharp.</p>
        </header>

{/* errors */}
        {error && (
          <div className="alert" role="alert">
            <p className="alert__msg">{error}</p>
            {details && (
              <ul className="alert__list">
                {details.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            )}
          </div>
        )}

        {/* acutal create form */}

        <form className="nform" onSubmit={handleSubmit} noValidate>

          <label className="field">
            <span className="field__label">What happened</span>
            <input
              className="field__input"
              value={form.name}
              onChange={set('name')}
              placeholder="Migraine, left temple"
              autoFocus
              maxLength={120}
            />
          </label>

          {/* click to set severity */}
          <fieldset className="field sevpick">
            <legend className="field__label">
              Severity
              <span className="sevpick__num" style={{ color: toneFor(sev) }}>{sev}</span>
              <span className="sevpick__of">/ 10</span>
            </legend>

            <div className="sevpick__ticks">
              {Array.from({ length: 10 }, (_, i) => {
                const n = i + 1;
                const on = n <= sev;
                return (
                  <button
                    key={n}
                    type="button"
                    className={`sevpick__tick ${on ? 'is-on' : ''}`}
                    style={{ background: on ? toneFor(sev) : 'var(--rule)' }}
                    onClick={() => setForm((f) => ({ ...f, severity: n }))}
                    aria-label={`Severity ${n} of 10`}
                    aria-pressed={on}
                  />
                );
              })}
            </div>

            <div className="sevpick__scale">
              <span>barely noticed</span>
              <span>unbearable</span>
            </div>
          </fieldset>

        <div className="field-row">
        <label className="field">
            <span className="field__label">Date it started</span>
            <input
            className="field__input"
            type="date"
            value={form.onsetDate}
            onChange={set('onsetDate')}
            max={todayLocal()}
            />
        </label>

        <label className="field">
            <span className="field__label">Time</span>
            <input
            className="field__input"
            type="time"
            value={form.onsetTime}
            onChange={set('onsetTime')}
            />
        </label>
        </div>

          <label className="field">
            <span className="field__label">
              Notes <span className="field__opt">optional</span>
            </span>
            <textarea
              className="field__input field__input--area"
              rows={4}
              value={form.notes}
              onChange={set('notes')}
              placeholder="What you took, what you'd been doing, anything your provider should know."
            />
          </label>

          <div className="nform__actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => navigate('/log')}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
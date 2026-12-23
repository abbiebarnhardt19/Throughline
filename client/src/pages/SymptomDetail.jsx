import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppHeader from '../components/AppHeader';
import './SymptomDetail.css';

const todayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const timeLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(11, 16);
};

const toneFor = (n) =>
  n <= 3 ? 'var(--sev-low)' : n <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';

const unwrap = (p) => (Array.isArray(p) ? p : p?.data ?? []);

// server errors arrive as { error, details: [...] } — flatten for display
const readError = (e) =>
  Array.isArray(e?.details) ? e.details.join(' · ') : e?.message ?? 'Something went wrong';

export default function SymptomDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPatient = user?.role === 'patient';

  const [symptom, setSymptom] = useState(null);
  const [meds, setMeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // adding a medication
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [med, setMed] = useState({
    name: '', dosage: '', date: todayLocal(), time: timeLocal(), notes: ''
  });

  // editing the symptom itself
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);

  // editing one medication row — holds the med id, or null
  const [editingMed, setEditingMed] = useState(null);
  const [medDraft, setMedDraft] = useState(null);

  // came from the patients page → return there. fall back by role in case
  // the url was opened directly or refreshed, since state is null then.
  const backTo = state?.from ?? (user?.role === 'provider' ? '/patients' : '/log');
  const backLabel = backTo.startsWith('/patients')
    ? '← Back to patients'
    : '← Back to your log';

  // ------------------------------------------------------------------
  // load
  // ------------------------------------------------------------------
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSymptom(id);
      const s = res?.data ?? res;
      setSymptom(s);
      // GET /:symptomId already embeds medications — fall back to the list route
      setMeds(Array.isArray(s?.medications) ? s.medications : unwrap(await api.listMeds(id)));
    } catch (e) {
      setError(readError(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // ------------------------------------------------------------------
  // symptom — edit
  // ------------------------------------------------------------------
  const startEdit = () => {
    setDraft({
      name: symptom.name ?? '',
      severity: String(symptom.severity ?? 5),
      onsetDate: symptom.onsetDate ?? '',
      onsetTime: symptom.onsetTime ?? '',
      duration: symptom.duration ?? '',
      notes: symptom.notes ?? ''
    });
    setEditing(true);
    setError(null);
  };

  const setDraftField = (k) => (e) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  const handleSaveSymptom = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!draft.name.trim()) { setError('Give the entry a name.'); return; }

    setSaving(true);
    setError(null);
    try {
      const res = await api.updateSymptom(id, {
        name: draft.name.trim(),
        severity: Number(draft.severity),
        onsetDate: draft.onsetDate,
        onsetTime: draft.onsetTime || undefined,
        duration: draft.duration.trim() || undefined,
        notes: draft.notes.trim() || undefined
      });
      setSymptom((prev) => ({ ...prev, ...(res?.data ?? res) }));
      setEditing(false);
    } catch (err) {
      setError(readError(err));
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------------------------
  // symptom — delete (cascades medications server-side)
  // ------------------------------------------------------------------
  const handleDeleteSymptom = async () => {
    const ok = window.confirm(
      meds.length
        ? `Delete this entry and its ${meds.length} medication log(s)? This cannot be undone.`
        : 'Delete this entry? This cannot be undone.'
    );
    if (!ok) return;

    try {
      await api.deleteSymptom(id);
      navigate('/log', { replace: true });
    } catch (err) {
      setError(readError(err));
    }
  };

  // ------------------------------------------------------------------
  // medications — add
  // ------------------------------------------------------------------
  const setField = (k) => (e) => setMed((m) => ({ ...m, [k]: e.target.value }));

  const handleAdd = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!med.name.trim()) { setError('What did you take?'); return; }

    setSaving(true);
    setError(null);
    try {
      const res = await api.createMed({
        symptom: id,
        name: med.name.trim(),
        dosage: med.dosage.trim() || undefined,
        date: med.date,
        time: med.time,
        notes: med.notes.trim() || undefined
      });
      setMeds((prev) => [...prev, res?.data ?? res]);
      setMed({ name: '', dosage: '', date: todayLocal(), time: timeLocal(), notes: '' });
      setAdding(false);
    } catch (err) {
      setError(readError(err));
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------------------------
  // medications — edit
  // ------------------------------------------------------------------
  const startEditMed = (m) => {
    setMedDraft({
      name: m.name ?? '',
      dosage: m.dosage ?? '',
      date: m.date ?? '',
      time: m.time ?? '',
      notes: m.notes ?? ''
    });
    setEditingMed(m._id);
    setError(null);
  };

  const setMedDraftField = (k) => (e) =>
    setMedDraft((d) => ({ ...d, [k]: e.target.value }));

  const handleSaveMed = async (e, medId) => {
    e.preventDefault();
    if (!medDraft.name.trim()) { setError('What did you take?'); return; }

    const prev = meds;
    setError(null);
    try {
      const res = await api.updateMed(medId, {
        name: medDraft.name.trim(),
        dosage: medDraft.dosage.trim() || undefined,
        date: medDraft.date,
        time: medDraft.time,
        notes: medDraft.notes.trim() || undefined
      });
      const saved = res?.data ?? res;
      setMeds((list) => list.map((m) => (m._id === medId ? saved : m)));
      setEditingMed(null);
    } catch (err) {
      setMeds(prev);
      setError(readError(err));
    }
  };

  // ------------------------------------------------------------------
  // medications — delete
  // ------------------------------------------------------------------
  const handleDeleteMed = async (medId) => {
    const prev = meds;
    setMeds((m) => m.filter((x) => x._id !== medId));   // optimistic
    try {
      await api.deleteMed(medId);
    } catch (e) {
      setMeds(prev);                                     // put it back
      setError(readError(e));
    }
  };

  // ------------------------------------------------------------------
  // render
  // ------------------------------------------------------------------
  if (loading) {
    return (
      <div className="detail">
        <AppHeader />
        <p className="detail__status">Loading…</p>
      </div>
    );
  }

  if (!symptom) {
    return (
      <div className="detail">
        <AppHeader />
        <main className="detail__main">
          <p className="detail__status">{error || 'Entry not found.'}</p>
          <Link to={backTo} className="backlink">{backLabel}</Link>
        </main>
      </div>
    );
  }

  const sev = Number(symptom.severity ?? 0);

  return (
    <div className="detail">
      <AppHeader />

      <main className="detail__main">
        <Link to={backTo} className="backlink">{backLabel}</Link>

        {error && <div className="alert" role="alert">{error}</div>}

        {/* ---------------- symptom, read view ---------------- */}
        {!editing && (
          <>
            <header className="detail__head">
              <div className="detail__headrow">
                <h1 className="detail__title">{symptom.name || 'Untitled entry'}</h1>

                {isPatient && (
                  <div className="detail__headactions">
                    <button type="button" className="btn-sm btn-sm--ghost" onClick={startEdit}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-sm btn-sm--ghost btn-sm--danger"
                      onClick={handleDeleteSymptom}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              <p className="detail__when">
                {symptom.onsetDate}
                {symptom.onsetTime ? ` · ${symptom.onsetTime}` : ''}
                {symptom.duration ? ` · lasted ${symptom.duration}` : ''}
              </p>

              <div className="detail__meter">
                {Array.from({ length: 10 }, (_, i) => (
                  <span
                    key={i}
                    className="detail__tick"
                    style={{ background: i < sev ? toneFor(sev) : 'var(--rule)' }}
                  />
                ))}
                <span className="detail__sev" style={{ color: toneFor(sev) }}>
                  {sev}<em>/10</em>
                </span>
              </div>
            </header>

            {symptom.notes && <p className="detail__notes">{symptom.notes}</p>}
          </>
        )}

        {/* ---------------- symptom, edit view ---------------- */}
        {editing && (
          <form className="editform" onSubmit={handleSaveSymptom}>
            <label className="field">
              <span>What is it</span>
              <input value={draft.name} onChange={setDraftField('name')} required />
            </label>

            <label className="field">
              <span>Severity · {draft.severity}</span>
              <input
                type="range" min="1" max="10"
                value={draft.severity}
                onChange={setDraftField('severity')}
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Date</span>
                <input type="date" value={draft.onsetDate} onChange={setDraftField('onsetDate')} />
              </label>
              <label className="field">
                <span>Time</span>
                <input type="time" value={draft.onsetTime} onChange={setDraftField('onsetTime')} />
              </label>
            </div>

            <label className="field">
              <span>How long it lasted</span>
              <input
                value={draft.duration}
                onChange={setDraftField('duration')}
                placeholder="about 3 hours"
              />
            </label>

            <label className="field">
              <span>Notes</span>
              <textarea rows={3} value={draft.notes} onChange={setDraftField('notes')} />
            </label>

            <div className="editform__actions">
              <button type="submit" className="btn" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => { setEditing(false); setError(null); }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* ---------------- medications ---------------- */}
        <section className="detail__meds">
          <div className="detail__medshead">
            <h2 className="detail__subtitle">Medications</h2>

            {isPatient && !adding && (
              <button type="button" className="btn-sm" onClick={() => setAdding(true)}>
                Add
              </button>
            )}
          </div>

          {meds.length === 0 && !adding && (
            <p className="detail__empty">
              {isPatient
                ? 'Nothing recorded for this entry yet.'
                : 'No medications recorded for this entry.'}
            </p>
          )}

          {meds.map((m) =>
            editingMed === m._id ? (
              <form
                key={m._id}
                className="medrow medrow--edit"
                onSubmit={(e) => handleSaveMed(e, m._id)}
              >
                <input
                  value={medDraft.name}
                  onChange={setMedDraftField('name')}
                  placeholder="Name"
                  required
                />
                <input
                  value={medDraft.dosage}
                  onChange={setMedDraftField('dosage')}
                  placeholder="400mg"
                />
                <input type="date" value={medDraft.date} onChange={setMedDraftField('date')} />
                <input type="time" value={medDraft.time} onChange={setMedDraftField('time')} />
                <div className="medrow__actions">
                  <button type="submit" className="btn-sm">Save</button>
                  <button
                    type="button"
                    className="btn-sm btn-sm--ghost"
                    onClick={() => { setEditingMed(null); setError(null); }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div key={m._id} className="medrow">
                <span className="medrow__name">{m.name}</span>
                {m.dosage && <span className="medrow__dose">{m.dosage}</span>}
                <span className="medrow__when">
                  {m.date}{m.time ? ` · ${m.time}` : ''}
                </span>

                {isPatient && (
                  <div className="medrow__actions">
                    <button
                      type="button"
                      className="btn-sm btn-sm--ghost"
                      onClick={() => startEditMed(m)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-sm btn-sm--ghost btn-sm--danger"
                      onClick={() => handleDeleteMed(m._id)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            )
          )}

          {/* add form */}
          {isPatient && adding && (
            <form className="medform" onSubmit={handleAdd}>
              <label className="field">
                <span>What did you take</span>
                <input value={med.name} onChange={setField('name')} required />
              </label>

              <label className="field">
                <span>Dosage</span>
                <input value={med.dosage} onChange={setField('dosage')} placeholder="400mg" />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Date</span>
                  <input type="date" value={med.date} onChange={setField('date')} />
                </label>
                <label className="field">
                  <span>Time</span>
                  <input type="time" value={med.time} onChange={setField('time')} />
                </label>
              </div>

              <label className="field">
                <span>Notes</span>
                <textarea rows={2} value={med.notes} onChange={setField('notes')} />
              </label>

              <div className="editform__actions">
                <button type="submit" className="btn" disabled={saving}>
                  {saving ? 'Saving…' : 'Add medication'}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => { setAdding(false); setError(null); }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
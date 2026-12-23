import SeverityMeter from './SeverityMeter';
import { Link, useNavigate } from 'react-router-dom'; 
import './SymptomCard.css';

// display a symptom

const sevEdge = (v) =>
  v <= 3 ? 'var(--sev-low)' : v <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';

//get the medication name
const medName = (m) => {
  if (!m || typeof m === 'string') return null;
  return m.name ?? m.medication?.name ?? null;
};

export default function SymptomCard({ entry, canEdit, onDelete }) {
  //show time
  const time = entry.onset
    ? new Date(entry.onset).toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit'
      })
    : '—';

    //show medication names
  const named = (entry.medications || []).map(medName).filter(Boolean);
  const unnamed = (entry.medications || []).length - named.length;

  return (
    <article
      className="entry"
      style={{ '--edge': sevEdge(entry.severity) }}
    >
      <div className="entry__head">
        <div>
          {/* time of entry and the symptom name */}
          <p className="entry__time">{time}</p>
          <h3 className="entry__name">
            {/* click it to get more detail / add med / edit */}
            <Link to={`/log/${entry.id}`} className="entry__link">
              {entry.name}
            </Link>
          </h3>
        </div>
        {/* click to delete the entry */}

{/* check if the user can edit; providers can't delete */}
        {canEdit && (
          <button
            className="entry__del"
            onClick={() => onDelete(entry)}
            aria-label={`Delete entry: ${entry.name}`}
            title="Delete entry"
          >
            ×
          </button>
        )}
      </div>

      {/* show severity */}

      <SeverityMeter value={entry.severity} showLabel />

{/* show length of symptom if available */}
      {entry.duration != null && entry.duration !== '' && (
        <p className="entry__dur">Lasted {entry.duration}</p>
      )}

      {/* show notes if avilable */}

      {entry.notes && <p className="entry__notes">{entry.notes}</p>}

{/* show meds if avilable */}
      {(named.length > 0 || unnamed > 0) && (
        <ul className="entry__meds">
          {named.map((n, i) => (
            <li key={i} className="pill">{n}</li>
          ))}
          {unnamed > 0 && (
            <li className="pill pill--quiet">
              {unnamed} medication{unnamed > 1 ? 's' : ''}
            </li>
          )}
        </ul>
      )}
    </article>
  );
}
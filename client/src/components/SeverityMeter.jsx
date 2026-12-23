import './SeverityMeter.css'

// for making the severity selector
const colorFor = (v) =>
  v <= 3 ? 'var(--sev-low)' : v <= 7 ? 'var(--sev-mid)' : 'var(--sev-high)';


export default function SeverityMeter({value = 0, size = 'md', animate = false, showLabel = false
}) {
  return (
    <div className={`meter meter--${size}`}>
      <div className="meter__ticks" role="img" aria-label={`Severity ${value} out of 10`}>
        {/* ten ticks */}
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={`meter__tick ${i < value ? 'is-on' : ''} ${animate ? 'is-anim' : ''}`}
            style={{
              background: i < value ? colorFor(i + 1) : 'var(--rule)',
              animationDelay: animate ? `${i * 55}ms` : undefined
            }}
          />
        ))}
      </div>
      {showLabel && (
        <span className="meter__label">{value}<span>/10</span></span>
      )}
    </div>
  );
}
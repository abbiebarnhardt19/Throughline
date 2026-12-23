import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SeverityMeter from '../components/SeverityMeter';
import './Landing.css';

export default function Landing() {
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'patient',
    providerEmail: ''
  });
  const [error, setError]     = useState(null);
  const [details, setDetails] = useState(null);
  const [busy, setBusy]       = useState(false);

  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const isSignup = mode === 'signup';
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const switchMode = (next) => {
    setMode(next);
    setError(null);
    setDetails(null);
  };

  // enfore API's validation rules before sending to API
  const clientValidate = () => {
    if (isSignup && form.name.trim().length < 2) return 'Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Enter a valid email address.';
    if (form.password.length < 8) return 'Password must be at least 8 characters.';
    return null;
  };

  //set states
  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setDetails(null);

    const local = clientValidate();
    if (local) return setError(local);

    setBusy(true);
    //post request
    try {
      const user = isSignup
        ? await signUp({
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
            role: form.role,
            // only send if the patient actually typed one
            ...(form.role === 'patient' && form.providerEmail.trim()
              ? { providerEmail: form.providerEmail.trim().toLowerCase() }
              : {})
          })
        : await signIn({
            email: form.email.trim().toLowerCase(),
            password: form.password
          });

          //send to different pages based on role
      navigate(user?.role === 'provider' ? '/patients' : '/log');
    } catch (err) {
      setError(err.message);
      //display errors
      setDetails(Array.isArray(err.details) ? err.details : null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="landing">

      {/* branding on the left */}
      <section className="landing__pitch">
        <header className="brand">
          <SeverityMeter value={7} size="sm" />
          <span className="brand__name">Throughline</span>
        </header>

        <h1 className="pitch__head">
          Headaches are <em>patterns</em>,<br />not isolated events.
        </h1>

        <p className="pitch__sub">
          Log what you felt, when it started, and what you took for it.
          Over weeks the shape of the thing becomes visible — to you, and to
          the provider you choose to share it with.
        </p>

        {/* sample entry */}
        <figure className="sample" aria-hidden="true">
          <figcaption className="sample__meta">Tue 14 Oct · 06:40</figcaption>
          <p className="sample__name">Migraine, left temple</p>
          <SeverityMeter value={8} size="lg" animate showLabel />
          <p className="sample__note">Woke with it. Sumatriptan 50mg at 07:15.</p>
        </figure>

        <p className="pitch__foot">
          Your entries are private by default. A provider sees them only after
          you assign them.
        </p>
      </section>

      {/* sign in / sign up forms */}
      <section className="landing__auth">
        <div className="auth">

{/* switch between sign in and sign up */}
          <div className="auth__tabs" role="tablist" aria-label="Sign in or create account">
            <button
              type="button" role="tab" aria-selected={!isSignup}
              className={`auth__tab ${!isSignup ? 'is-active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              Sign in
            </button>
            <button
              type="button" role="tab" aria-selected={isSignup}
              className={`auth__tab ${isSignup ? 'is-active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Create account
            </button>
          </div>

          {/* different top of form depending on selection */}

          <h2 className="auth__head">
            {isSignup ? 'Start your log' : 'Welcome back'}
          </h2>

          <form className="auth__form" onSubmit={onSubmit} noValidate>

{/* sign up form */}
            {isSignup && (
              <>
                <label className="field">
                  <span className="field__label">Name</span>
                  <input
                    className="field__input" type="text" autoComplete="name"
                    value={form.name} onChange={set('name')} required
                  />
                </label>

                <fieldset className="roles">
                  <legend className="field__label">I am a</legend>
                  <div className="roles__row">
                    {['patient', 'provider'].map((r) => (
                      <label
                        key={r}
                        className={`role ${form.role === r ? 'is-active' : ''}`}
                      >
                        <input
                          type="radio" name="role" value={r}
                          checked={form.role === r}
                          onChange={set('role')}
                          className="sr-only"
                        />
                        <span className="role__name">
                          {r === 'patient' ? 'Patient' : 'Provider'}
                        </span>
                        <span className="role__desc">
                          {r === 'patient' ? 'Logging my symptoms' : 'Reviewing patients'}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            <label className="field">
              <span className="field__label">Email</span>
              <input
                className="field__input" type="email" autoComplete="email"
                value={form.email} onChange={set('email')} required
              />
            </label>

            <label className="field">
              <span className="field__label">Password</span>
              <input
                className="field__input" type="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={form.password} onChange={set('password')} required
              />
              {isSignup && <span className="field__hint">At least 8 characters.</span>}
            </label>

            {isSignup && form.role === 'patient' && (
              <label className="field">
                <span className="field__label">
                  Provider email <span className="field__opt">optional</span>
                </span>
                <input
                  className="field__input" type="email"
                  placeholder="s.chen@clinic.com"
                  value={form.providerEmail} onChange={set('providerEmail')}
                />
                <span className="field__hint">
                  Links your log to a provider. You can add or remove this later.
                </span>
              </label>
            )}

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

            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'One moment…' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

        {/* buttom button to switch between sign in and sign up */}

          <p className="auth__alt">
            {isSignup ? 'Already have an account?' : 'No account yet?'}{' '}
            <button
              type="button" className="linkish"
              onClick={() => switchMode(isSignup ? 'signin' : 'signup')}
            >
              {isSignup ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
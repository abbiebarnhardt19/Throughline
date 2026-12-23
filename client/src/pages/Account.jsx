import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppHeader from '../components/AppHeader';
import './Account.css';

//get the detailed error message
const readError = (e) =>
  Array.isArray(e?.details) ? e.details.join(' · ') : e?.message ?? 'Something went wrong';

export default function Account() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  //get account information
  const [profile, setProfile] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    providerEmail: ''
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const isPatient = user?.role === 'patient';
  const userId = user?._id ?? user?.id;

  //update the profile
  const handleUpdate = async (e) => {
    e.preventDefault();
    if (saving) return;

    //check password
    if (password && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    //set states
    setSaving(true);
    setError(null);
    setNotice(null);

    const payload = {};
    //clean information before updating
    if (profile.name.trim()) payload.name = profile.name.trim();
    if (profile.email.trim()) payload.email = profile.email.trim().toLowerCase();
    if (password) payload.password = password;
    if (isPatient && profile.providerEmail.trim()) {
      payload.providerEmail = profile.providerEmail.trim();
    }

    //use the put requests
    try {
      const res = await api.updateAccount(payload);
      const updatedUser = res?.data ?? res;
      setUser?.((prev) => ({ ...prev, ...updatedUser }));
      setPassword('');
      setConfirmPassword('');
      setNotice('Account updated successfully.');
    } catch (err) {
      setError(readError(err));
    } finally {
      setSaving(false);
    }
  };

 // delete the account
  const handleDelete = async () => {
    //different messages for different roles
    const message = isPatient
      ? 'Are you sure? This will delete your account and all logged symptoms. This cannot be undone.'
      : 'Are you sure? This will delete your provider account. You must have 0 assigned patients.';

    if (!window.confirm(message)) return;

    //set states
    setSaving(true);
    setError(null);

    //delete request
    try {
      await api.deleteAccount(userId);
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(readError(err));
      setSaving(false);
    }
  };

  return (
    <div className="account">
      {/* show topbar */}
      <AppHeader />

{/* display account information */}
      <main className="account__main">
        <header className="account__head">
          <h1 className="account__title">Account Settings</h1>
          <p className="account__sub">
            Signed in as <strong>{user?.email}</strong> ({user?.role})
          </p>
        </header>

        {/* show errors/notices */}

        {error && <div className="alert" role="alert">{error}</div>}
        {notice && <div className="notice" role="status">{notice}</div>}

        <section className="card">
          <h2 className="card__title">Edit Profile</h2>
{/* editable fields, call update methods */}
          <form className="form" onSubmit={handleUpdate}>
            <label className="field">
              <span>Name</span>
              <input
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </label>

            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </label>

            {/* if its a patient, let them update their provider */}

            {isPatient && (
              <label className="field">
                <span>Update Provider (Email)</span>
                <input
                  type="email"
                  placeholder="doctor@clinic.com (leave blank to keep current)"
                  value={profile.providerEmail}
                  onChange={(e) => setProfile((p) => ({ ...p, providerEmail: e.target.value }))}
                />
              </label>
            )}

            <div className="field-row">
              <label className="field">
                <span>New Password</span>
                <input
                  type="password"
                  placeholder="Leave blank to keep current"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              <label className="field">
                <span>Confirm New Password</span>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
            </div>

            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </section>

{/* delete account */}
        <section className="card card--danger">
          <h2 className="card__title">Delete Account</h2>
          <p className="card__warning">
            Permanently delete your account and associated records.
          </p>
          <button
            type="button"
            className="btn btn--danger"
            onClick={handleDelete}
            disabled={saving}
          >
            Delete My Account
          </button>
        </section>
      </main>
    </div>
  );
}
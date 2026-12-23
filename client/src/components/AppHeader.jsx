import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SeverityMeter from './SeverityMeter';
import './AppHeader.css';

//top banner of the app
export default function AppHeader() {
  // get the sign out functions
  const { user, signOut, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    if (signOut) signOut();
    else if (logout) logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="appbar">
      {/* brand section of the topbar */}
      <Link
        to={user?.role === 'provider' ? '/patients' : '/log'}
        className="appbar__brand"
      >
        <SeverityMeter value={7} size="sm" />
        <span className="appbar__name">Throughline</span>
      </Link>

{/* go between the landing page and profile page */}
      <nav className="appbar__nav">
        {user?.role === 'provider' ? (
          <Link to="/patients" className="appbar__link">Patients</Link>
        ) : (
          <Link to="/log" className="appbar__link">My Log</Link>
        )}
        <Link to="/account" className="appbar__link">Account</Link>
      </nav>

{/* show name of user and sign out button */}
      <div className="appbar__right">
        <span className="appbar__who">
          {user?.name}
          <span className="appbar__role">{user?.role}</span>
        </span>
        <button type="button" className="appbar__out" onClick={handleSignOut}>
          Sign out
        </button>
      </div>
    </header>
  );
}
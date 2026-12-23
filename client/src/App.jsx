import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Landing from './pages/Landing';
import Log from './pages/Log';
import NewEntry from './pages/NewEntry';
import SymptomDetail from './pages/SymptomDetail';
import Patients from './pages/Patients';
import Account from './pages/Account';

// must be logged in to see
function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: '2rem', color: 'var(--ink-faint)' }}>Loading…</p>;
  return user ? children : <Navigate to="/" replace />;
}

//pages
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/log"      element={<Protected><Log /></Protected>} />
          <Route path="/log/new"  element={<Protected><NewEntry /></Protected>} />
          <Route path="/log/:id" element={<Protected><SymptomDetail /></Protected>} />
          <Route path="/patients" element={<Protected><Patients /></Protected>} />
          <Route path="*"         element={<Navigate to="/" replace />} />
          <Route path="/account" element={ <Protected><Account /></Protected>}
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
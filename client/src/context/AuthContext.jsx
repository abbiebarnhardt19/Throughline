import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken, clearToken } from '../api/client';

const AuthContext = createContext(null);


const pickUser = (p) =>
  p?.user ?? p?.data?.user ?? p?.data ?? p;

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    api.me()
      .then((r) => setUser(pickUser(r)))
      .catch(() => clearToken()) 
      .finally(() => setLoading(false));
  }, []);

  //sign in the user
   const signIn = async (credentials) => {
    const r = await api.login(credentials);

    const token = r?.token ?? r?.data?.token;
    if (!token) throw new Error('Login returned no token');

    //write token to local storage
    setToken(token); 

    //get user info
    const u = pickUser(await api.me());
    if (!u?._id) throw new Error('/api/auth/me returned no user._id');

    //store user information
    setUser(u);
    return u;
    };

    //make the token no longer valid when signed out, remove stored info
  const signOut = () => {
    clearToken();
    setUser(null);
  };

  //create the user account
  const signUp = async (details) => {
    const r = await api.register(details);

    const token = r?.token ?? r?.data?.token;
    if (!token) throw new Error('Register returned no token');

    //save the token
    setToken(token);

    //set user information
    const u = pickUser(r) ?? pickUser(await api.me());
    setUser(u);
    return u;
  };

  //return functions
  return (
    <AuthContext.Provider
      value={{user, setUser, loading, signIn, signUp, signOut, logout: signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
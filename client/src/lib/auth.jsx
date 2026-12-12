import { createContext, useContext, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
const KEY = 'mindora.user';

export const homeFor = (user) =>
  ({ student: '/student', mentor: '/mentor', admin: '/admin' })[user?.role] ?? '/';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  });

  async function login(userId) {
    const u = await api.login(userId);
    localStorage.setItem(KEY, JSON.stringify(u));
    setUser(u);
    return u;
  }
  function logout() {
    localStorage.removeItem(KEY);
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

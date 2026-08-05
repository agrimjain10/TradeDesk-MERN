import { createContext, useContext, useState } from "react";
import api from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("tradesim_user");
    return raw && localStorage.getItem("tradesim_token") ? JSON.parse(raw) : null;
  });

  const login = async (username, password) => {
    const { data } = await api.post("/auth/login", { username, password });
    localStorage.setItem("tradesim_user", JSON.stringify(data.user));
    localStorage.setItem("tradesim_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (username, password) => {
    const { data } = await api.post("/auth/register", { username, password });
    localStorage.setItem("tradesim_user", JSON.stringify(data.user));
    localStorage.setItem("tradesim_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("tradesim_user");
    localStorage.removeItem("tradesim_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

import React, { createContext, useContext, useState, useEffect } from "react";
import { apiRequest, getAuthToken, setAuthToken, clearAuthToken } from "../services/api";
import { translations } from "../i18n/translations";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem("cou_g6_lang") || "bn";
    } catch {
      return "bn";
    }
  });

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiRequest("/api/auth/me")
      .then(({ ok, data }) => {
        if (ok && data.success) {
          setUser(data.user);
        } else {
          clearAuthToken();
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { ok, data } = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (ok && data.success) {
      setAuthToken(data.token);
      setUser(data.user);
      return { success: true, user: data.user };
    }

    return {
      success: false,
      message: lang === "bn" ? data.messageBn || data.message : data.message,
    };
  };

  const logout = () => {
    clearAuthToken();
    setUser(null);
  };

  const toggleLang = () => {
    const next = lang === "bn" ? "en" : "bn";
    setLang(next);
    try {
      localStorage.setItem("cou_g6_lang", next);
    } catch {}
  };

  const t = translations[lang] || translations.bn;

  return (
    <AuthContext.Provider value={{ user, loading, lang, t, login, logout, toggleLang }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

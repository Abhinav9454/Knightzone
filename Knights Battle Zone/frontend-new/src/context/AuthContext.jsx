import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { authApi } from "../services/api";

const AuthContext = createContext(null);

const parseJwt = (token) => {
  try {
    if (!token) return null;
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const isTokenExpired = (token) => {
  const claims = parseJwt(token);
  if (!claims || !claims.exp) return true;
  return claims.exp * 1000 <= Date.now();
};

const normalizeRole = (role) => {
  if (!role) return "USER";
  const upper = String(role).toUpperCase();
  return upper === "ADMIN" ? "ADMIN" : "USER";
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    const savedToken = authApi.getToken();
    if (!savedToken) return null;
    if (isTokenExpired(savedToken) && !localStorage.getItem("kbz_refresh_token")) {
      localStorage.removeItem("kbz_token");
      localStorage.removeItem("kbz_user");
      return null;
    }
    return savedToken;
  });

  const [user, setUser] = useState(() => {
    const saved = authApi.getCurrentUser();
    const tokenVal = authApi.getToken();
    if (!tokenVal || (isTokenExpired(tokenVal) && !localStorage.getItem("kbz_refresh_token"))) {
      return null;
    }
    const claims = parseJwt(tokenVal);
    if (saved) {
      return {
        ...saved,
        role: normalizeRole(claims?.role || saved.role),
      };
    }
    return null;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleAuthCleared = () => {
      setToken(null);
      setUser(null);
    };
    const handleAuthUpdated = (event) => {
      const data = event?.detail;
      if (data?.token) {
        setToken(data.token);
        const claims = parseJwt(data.token);
        if (data.user) {
          setUser({
            ...data.user,
            role: normalizeRole(claims?.role || data.user.role),
          });
        }
      }
    };
    window.addEventListener("kbz:auth-cleared", handleAuthCleared);
    window.addEventListener("kbz:auth-updated", handleAuthUpdated);
    return () => {
      window.removeEventListener("kbz:auth-cleared", handleAuthCleared);
      window.removeEventListener("kbz:auth-updated", handleAuthUpdated);
    };
  }, []);

  // Re-hydrate authenticated user session from GET /auth/me on mount
  useEffect(() => {
    const activeToken = authApi.getToken();
    if (!activeToken || isTokenExpired(activeToken)) return;
    let active = true;
    authApi
      .getMe()
      .then((freshUser) => {
        if (!active || !freshUser) return;
        const claims = parseJwt(activeToken);
        const merged = {
          ...freshUser,
          role: normalizeRole(claims?.role || freshUser.role),
        };
        setUser(merged);
        localStorage.setItem("kbz_user", JSON.stringify(merged));
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setLoading(true);
    try {
      const data = await authApi.login(credentials);
      setToken(data.token);
      const claims = parseJwt(data.token);
      const userObj = {
        ...(data.user || { email: credentials.email }),
        role: normalizeRole(claims?.role || data.user?.role),
      };
      setUser(userObj);
      localStorage.setItem("kbz_user", JSON.stringify(userObj));
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (userData) => {
    setLoading(true);
    try {
      const data = await authApi.register(userData);
      setToken(data.token);
      const claims = parseJwt(data.token);
      const userObj = {
        ...(data.user || { email: userData.email, name: userData.name }),
        role: normalizeRole(claims?.role || data.user?.role),
      };
      setUser(userObj);
      localStorage.setItem("kbz_user", JSON.stringify(userObj));
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    authApi.logout();
    setUser(null);
    setToken(null);
  }, []);

  const updateUserData = useCallback((updatedFields) => {
    setUser((prev) => {
      const merged = { ...prev, ...updatedFields };
      localStorage.setItem("kbz_user", JSON.stringify(merged));
      return merged;
    });
  }, []);

  const tokenExpired = token ? isTokenExpired(token) : true;
  const hasRefresh = !!localStorage.getItem("kbz_refresh_token");
  const isAuthenticated = !!token && (!tokenExpired || hasRefresh);
  const claims = parseJwt(token);
  const currentRole = normalizeRole(claims?.role || user?.role);
  const isAdmin = isAuthenticated && currentRole === "ADMIN";
  const isUser = !isAdmin;

  // Admin Mode state (defaults to true for admins, allows toggling preview)
  const [adminMode, setAdminModeState] = useState(() => {
    const saved = localStorage.getItem("kbz_admin_mode");
    return saved !== null ? saved === "true" : true;
  });

  const toggleAdminMode = useCallback(() => {
    setAdminModeState((prev) => {
      const next = !prev;
      localStorage.setItem("kbz_admin_mode", String(next));
      return next;
    });
  }, []);

  const setAdminMode = useCallback((val) => {
    setAdminModeState(val);
    localStorage.setItem("kbz_admin_mode", String(val));
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      role: currentRole,
      isAdmin,
      isUser,
      adminMode: isAdmin && adminMode,
      toggleAdminMode,
      setAdminMode,
      isAuthenticated,
      loading,
      login,
      register,
      logout,
      updateUserData,
    }),
    [
      user,
      token,
      currentRole,
      isAdmin,
      isUser,
      adminMode,
      toggleAdminMode,
      setAdminMode,
      isAuthenticated,
      loading,
      login,
      register,
      logout,
      updateUserData,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;

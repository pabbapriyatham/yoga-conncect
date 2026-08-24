import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, UserRole } from "../types";
import { authStorage, onUnauthorized } from "../api/client";
import { authApi } from "../api";

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { email: string; password: string }) => Promise<{ user: User; token: string }>;
  register: (payload: { full_name: string; email: string; password: string; role: "CLIENT" | "INSTRUCTOR"; phone?: string }) => Promise<void>;
  logout: () => void;
  updateUserContext: (updatedUser: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(authStorage.getToken());
  const [user, setUser] = useState<User | null>(authStorage.getUser());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // Sync initial state
    const currentToken = authStorage.getToken();
    const currentUser = authStorage.getUser();
    setToken(currentToken);
    setUser(currentUser);
    setIsLoading(false);

    // Subscribe to 401 events
    const unsubscribe = onUnauthorized(() => {
      setToken(null);
      setUser(null);
    });

    return () => unsubscribe();
  }, []);

  const login = async (credentials: { email: string; password: string }) => {
    const res = await authApi.login(credentials);
    const loggedUser = res.data?.user || (res as any).user;
    const jwtToken = res.data?.token || res.token || "";

    if (!jwtToken) {
      throw new Error("Invalid response from login server");
    }

    authStorage.setToken(jwtToken);
    authStorage.setUser(loggedUser);
    setToken(jwtToken);
    setUser(loggedUser);

    return { user: loggedUser, token: jwtToken };
  };

  const register = async (payload: { full_name: string; email: string; password: string; role: "CLIENT" | "INSTRUCTOR"; phone?: string }) => {
    await authApi.register(payload);
  };

  const logout = () => {
    authStorage.clear();
    setToken(null);
    setUser(null);
  };

  const updateUserContext = (updatedUser: Partial<User>) => {
    if (!user) return;
    const merged = { ...user, ...updatedUser };
    authStorage.setUser(merged);
    setUser(merged);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        register,
        logout,
        updateUserContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

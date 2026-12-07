'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, clearStoredTokens, getStoredAccessToken } from './api';

export interface SessionUser {
  id: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  profile?: {
    fullName: string;
    phone?: string;
    designation?: string;
  };
  memberships?: Array<{
    organizationId: string;
    role: string;
    organization: {
      id: string;
      name: string;
      slug: string;
      isVerified: boolean;
      businessProfile?: {
        id: string;
        businessName: string;
        industry: string;
        verificationStatus: string;
      } | null;
    };
  }>;
}

interface AuthContextValue {
  user: SessionUser | null;
  activeOrgId: string | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setActiveOrgId: (id: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  activeOrgId: null,
  loading: true,
  refreshUser: async () => undefined,
  setActiveOrgId: () => undefined,
  logout: async () => undefined,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<SessionUser>('/auth/me');
      setUser(me);
      const savedOrg = typeof window !== 'undefined' ? localStorage.getItem('tiq_org_id') : null;
      const firstOrg = me.memberships?.[0]?.organizationId ?? null;
      const resolvedOrg =
        savedOrg && me.memberships?.some((m) => m.organizationId === savedOrg) ? savedOrg : firstOrg;
      if (resolvedOrg) {
        localStorage.setItem('tiq_org_id', resolvedOrg);
      }
      setActiveOrgIdState(resolvedOrg);
    } catch {
      clearStoredTokens();
      setUser(null);
      setActiveOrgIdState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setActiveOrgId = (id: string) => {
    localStorage.setItem('tiq_org_id', id);
    setActiveOrgIdState(id);
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('tiq_refresh_token');
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      clearStoredTokens();
      setUser(null);
      setActiveOrgIdState(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, activeOrgId, loading, refreshUser, setActiveOrgId, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

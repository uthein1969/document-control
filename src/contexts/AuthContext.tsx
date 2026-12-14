import React, { createContext, useContext, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import { Profile, Role } from '../types';

interface AuthContextType {
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    role: Exclude<Role, 'admin'>;
    manager_level?: string;
  }) => Promise<void>;
  bootstrapAdmin: (payload: {
    email: string;
    password: string;
    full_name: string;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: false,
  signIn: async () => {},
  register: async () => {},
  bootstrapAdmin: async () => {},
  refreshProfile: async () => {},
  signOut: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading] = useState(false);

  const applySession = (token: string, nextProfile: Profile) => {
    setAuthToken(token);
    setProfile(nextProfile);
  };

  const signIn = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; profile: Profile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    applySession(data.token, data.profile);
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    role: Exclude<Role, 'admin'>;
    manager_level?: string;
  }) => {
    const data = await apiRequest<{ token: string; profile: Profile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applySession(data.token, data.profile);
  };

  const bootstrapAdmin = async (payload: {
    email: string;
    password: string;
    full_name: string;
  }) => {
    const data = await apiRequest<{ token: string; profile: Profile }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applySession(data.token, data.profile);
  };

  const refreshProfile = async () => {
    try {
      const data = await apiRequest<{ profile: Profile }>('/api/auth/me');
      setProfile(data.profile);
    } catch {
      setAuthToken(null);
      setProfile(null);
    }
  };

  const signOut = async () => {
    setAuthToken(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: profile,
        profile,
        loading,
        signIn,
        register,
        bootstrapAdmin,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

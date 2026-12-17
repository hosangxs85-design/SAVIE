import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { deriveInitialUsername } from '../lib/identity';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  clearAuthParamsFromUrl,
  inspectAuthCallbackUrl,
  signOutAccount,
} from '../services/authService';
import { syncAndFetchProfile, updateUserProfile } from '../services/profileService';
import type { SavieUserProfile } from '../types/savie';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: SavieUserProfile | null;
  recoveryMode: boolean;
  emailVerifiedNotice: boolean;
  callbackError: string | null;
  clearNotices: () => void;
  exitRecoveryMode: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: {
    username?: string;
    displayName?: string;
    avatarUrl?: string | null;
  }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<SavieUserProfile | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [emailVerifiedNotice, setEmailVerifiedNotice] = useState(false);
  const [callbackError, setCallbackError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    try {
      const p = await syncAndFetchProfile(u);
      setProfile(p);
    } catch {
      const fallbackName =
        (u.user_metadata?.full_name as string | undefined)?.trim() ||
        (u.user_metadata?.name as string | undefined)?.trim() ||
        'Độc giả SAVIE';
      const fallbackUsername = deriveInitialUsername(
        (u.user_metadata?.username as string | undefined) || fallbackName
      );
      setProfile({
        id: u.id,
        username: fallbackUsername,
        email: u.email || '',
        displayName: fallbackName,
        avatarUrl: (u.user_metadata?.avatar_url as string | undefined) || null,
        role: 'reader',
        createdAt: u.created_at,
        updatedAt: u.created_at,
      });
    }
  }, []);

  useEffect(() => {
    const inspected = inspectAuthCallbackUrl();
    if (inspected.isRecovery) setRecoveryMode(true);
    if (inspected.isEmailVerified) setEmailVerifiedNotice(true);
    if (inspected.errorMessage) setCallbackError(inspected.errorMessage);
    if (inspected.isRecovery || inspected.isEmailVerified || inspected.errorMessage) {
      clearAuthParamsFromUrl();
    }

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        return loadProfileForUser(data.session?.user ?? null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT') {
        setProfile(null);
      } else if (nextSession?.user) {
        void loadProfileForUser(nextSession.user);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadProfileForUser(session.user);
    }
  }, [loadProfileForUser, session?.user]);

  const updateProfile = useCallback(
    async (patch: { username?: string; displayName?: string; avatarUrl?: string | null }) => {
      if (!session?.user) throw new Error('Bạn cần đăng nhập để cập nhật hồ sơ.');
      const updated = await updateUserProfile(patch);
      setProfile(updated);
    },
    [session?.user]
  );

  const signOut = useCallback(async () => {
    await signOutAccount();
    setSession(null);
    setProfile(null);
    setRecoveryMode(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        recoveryMode,
        emailVerifiedNotice,
        callbackError,
        clearNotices: () => {
          setEmailVerifiedNotice(false);
          setCallbackError(null);
        },
        exitRecoveryMode: () => setRecoveryMode(false),
        refreshProfile,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

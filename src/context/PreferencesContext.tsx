import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchUserPreferences,
  loadLocalPreferences,
  saveUserPreferences,
} from '../services/preferencesService';
import { DEFAULT_SAVIE_PREFERENCES, type SaviePreferences } from '../types/savie';
import { useAuth } from './AuthContext';

interface PreferencesContextValue {
  preferences: SaviePreferences;
  updatePreferences: (patch: Partial<SaviePreferences>) => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<SaviePreferences>(() => loadLocalPreferences());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('theme-dark', preferences.themeMode === 'dark');
    root.classList.toggle('theme-paper', preferences.themeMode === 'paper');
    root.classList.toggle('savie-reduced-motion', preferences.reduceMotion);
  }, [preferences.themeMode, preferences.reduceMotion]);

  useEffect(() => {
    let active = true;
    const localScoped = loadLocalPreferences(user?.id ?? null);
    setPreferences(localScoped);
    if (!user?.id) return;
    void fetchUserPreferences(user.id).then((cloud) => {
      if (active) setPreferences(cloud);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const updatePreferences = useCallback(
    (patch: Partial<SaviePreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        void saveUserPreferences(user?.id ?? null, next);
        return next;
      });
    },
    [user?.id]
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_SAVIE_PREFERENCES);
    void saveUserPreferences(user?.id ?? null, DEFAULT_SAVIE_PREFERENCES);
  }, [user?.id]);

  return (
    <PreferencesContext.Provider value={{ preferences, updatePreferences, resetPreferences }}>
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}

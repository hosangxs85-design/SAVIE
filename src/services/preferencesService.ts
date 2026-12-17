import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEFAULT_SAVIE_PREFERENCES, type SaviePreferences } from '../types/savie';

const GUEST_PREFS_KEY = 'savie-preferences-v2';

function prefsKey(userId?: string | null): string {
  return userId ? `savie-preferences-v2:u:${userId}` : GUEST_PREFS_KEY;
}

export function loadLocalPreferences(userId?: string | null): SaviePreferences {
  try {
    const raw = localStorage.getItem(prefsKey(userId));
    if (!raw) return DEFAULT_SAVIE_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<SaviePreferences>;
    return { ...DEFAULT_SAVIE_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_SAVIE_PREFERENCES;
  }
}

export function saveLocalPreferences(
  prefs: SaviePreferences,
  userId?: string | null
): void {
  try {
    localStorage.setItem(prefsKey(userId), JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export async function fetchUserPreferences(userId: string): Promise<SaviePreferences> {
  const local = loadLocalPreferences(userId);
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return local;

  const merged: SaviePreferences = {
    themeMode: data.theme_mode,
    readerSpaceBg: data.reader_space_bg,
    readerPaperBg: data.reader_paper_bg,
    readerFontSize: data.reader_font_size,
    readerFontFamily: data.reader_font_family,
    readerLineHeight: Number(data.reader_line_height),
    readerSpreadMode: data.reader_spread_mode,
    pageFlipAnimation: data.page_flip_animation,
    reduceMotion: data.reduce_motion,
    effectsQuality: data.effects_quality,
    enhancedDisplayEnabled: Boolean(data.enhanced_display_enabled ?? false),
    displayMode:
      data.display_mode === 'shelf3d' || data.display_mode === 'showcase3d' || data.display_mode === '2d'
        ? data.display_mode
        : '2d',
  };
  saveLocalPreferences(merged, userId);
  return merged;
}

export async function saveUserPreferences(
  userId: string | null,
  prefs: SaviePreferences
): Promise<void> {
  saveLocalPreferences(prefs, userId);
  if (!userId || !isSupabaseConfigured || !supabase) return;

  await supabase.from('user_preferences').upsert(
    {
      user_id: userId,
      theme_mode: prefs.themeMode,
      reader_space_bg: prefs.readerSpaceBg,
      reader_paper_bg: prefs.readerPaperBg,
      reader_font_size: prefs.readerFontSize,
      reader_font_family: prefs.readerFontFamily,
      reader_line_height: prefs.readerLineHeight,
      reader_spread_mode: prefs.readerSpreadMode,
      page_flip_animation: prefs.pageFlipAnimation,
      reduce_motion: prefs.reduceMotion,
      effects_quality: prefs.effectsQuality,
      enhanced_display_enabled: prefs.enhancedDisplayEnabled,
      display_mode: prefs.displayMode,
    },
    { onConflict: 'user_id' }
  );
}

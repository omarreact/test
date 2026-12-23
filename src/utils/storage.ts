import type { SavedSnapshot } from '../types/logs';

const SNAPSHOTS_KEY = 'logbridge_snapshots_v1';
const THEME_KEY = 'logbridge_theme_v1';
const MAX_SNAPSHOTS = 12;
const MAX_RAW_CHARS = 450_000;

export function loadSavedSnapshots(): SavedSnapshot[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnapshot(snapshot: SavedSnapshot): { snapshots: SavedSnapshot[]; truncated: boolean } {
  const truncated = snapshot.rawLog.length > MAX_RAW_CHARS;
  const safeSnapshot: SavedSnapshot = {
    ...snapshot,
    rawLog: truncated ? snapshot.rawLog.slice(0, MAX_RAW_CHARS) : snapshot.rawLog,
  };
  const existing = loadSavedSnapshots().filter((s) => s.id !== safeSnapshot.id);
  const next = [safeSnapshot, ...existing].slice(0, MAX_SNAPSHOTS);
  try {
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
  } catch {
    // If quota exceeded, keep only the newest few snapshots.
    const trimmed = next.slice(0, 3);
    try {
      window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(trimmed));
      return { snapshots: trimmed, truncated: true };
    } catch {
      return { snapshots: existing, truncated: true };
    }
  }
  return { snapshots: next, truncated };
}

export function deleteSnapshot(id: string): SavedSnapshot[] {
  const next = loadSavedSnapshots().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
  return next;
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

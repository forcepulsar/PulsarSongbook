import { FONT, SCROLL } from './chordpro/constants';

export interface AppSettings {
  fontSize: number;
  scrollSpeed: number;
  showChords: boolean;
  theme: 'light' | 'dark';
}

const KEY = 'pulsar-settings';
const DEFAULTS: AppSettings = {
  fontSize: FONT.DEFAULT_SIZE,
  scrollSpeed: SCROLL.DEFAULT_SPEED,
  showChords: true,
  theme: 'light',
};

// Storage can be blocked (private mode, disabled site data): fall back to defaults.
export function getSettings(): AppSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function updateSettings(updates: Partial<AppSettings>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getSettings(), ...updates }));
  } catch {
    // Not persisted; the in-memory value still applies for this visit.
  }
}

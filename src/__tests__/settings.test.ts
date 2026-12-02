import { getSettings, updateSettings } from '../lib/settings';
import { FONT, SCROLL } from '../lib/chordpro/constants';

describe('settings', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('returns defaults when nothing is saved', () => {
    expect(getSettings()).toEqual({
      fontSize: FONT.DEFAULT_SIZE, scrollSpeed: SCROLL.DEFAULT_SPEED, showChords: true, theme: 'light',
    });
  });

  it('merges updates and keeps the rest', () => {
    updateSettings({ theme: 'dark' });
    updateSettings({ fontSize: 20 });
    expect(getSettings()).toMatchObject({ theme: 'dark', fontSize: 20, showChords: true });
  });

  it('falls back to defaults on corrupt or non-object data', () => {
    localStorage.setItem('pulsar-settings', '{not json');
    expect(getSettings().fontSize).toBe(FONT.DEFAULT_SIZE);
    localStorage.setItem('pulsar-settings', 'null');
    expect(getSettings().theme).toBe('light');
  });

  it('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => updateSettings({ theme: 'dark' })).not.toThrow();
    expect(getSettings().theme).toBe('light');
  });
});

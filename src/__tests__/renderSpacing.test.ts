import { parseAndFormatChordPro, renderSong } from '../lib/chordpro/renderUtils';

// "go a[|G]way," splits "away" into two columns. Neither piece may be
// padded wider than its text, or a gap opens inside the word.
function render(chordPro: string) {
  const container = document.createElement('div');
  renderSong(container, parseAndFormatChordPro(chordPro), 16, true);
  return [...container.querySelectorAll<HTMLElement>('.column')];
}

describe('mid-word chord spacing', () => {
  it('gives a column without a chord no minimum width', () => {
    const [plain] = render('go a[|G]way,');
    expect(plain.querySelector('.lyrics')!.textContent).toBe('go a');
    expect(plain.style.minWidth).toBe('');
  });

  it('sizes a chord column to the chord in character units', () => {
    const [, withChord] = render('go a[|G]way,');
    expect(withChord.style.minWidth).toBe('3ch'); // "|G" plus one space
  });

  it('adds no side padding to lyrics', () => {
    for (const col of render('ti[G]mes c[Bm7]ried')) {
      const lyrics = col.querySelector<HTMLElement>('.lyrics')!;
      expect(lyrics.style.paddingLeft || '0').toMatch(/^0(px|em)?$/);
      expect(lyrics.style.paddingRight || '0').toMatch(/^0(px|em)?$/);
    }
  });
});

describe('chord label box', () => {
  it('left-aligns the chord with no em-based minimum, so it cannot spill past its column', () => {
    const [col] = render('[C#maj7(#11)/G]a[D]b');
    const chord = col.querySelector<HTMLElement>('.chord')!;
    expect(chord.style.textAlign).toBe('left');
    expect(chord.style.minWidth).toBe('');
    expect(col.style.minWidth).toBe('14ch');
  });

  it('sizes a trailing chord-only column in ch', () => {
    const cols = render('word[G][Am7]');
    const last = cols[cols.length - 1].querySelector<HTMLElement>('.lyrics')!;
    expect(last.style.minWidth).toBe('4ch');
  });
});

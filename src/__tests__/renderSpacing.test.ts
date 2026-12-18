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

// "Father and Son" is stored with a stray space on many lines
// (" {c:Intro}", " \n"). Spacing must not depend on that.
function renderSheet(chordPro: string) {
  const container = document.createElement('div');
  renderSong(container, parseAndFormatChordPro(chordPro), 16, true);
  return container;
}

describe('uniform vertical spacing', () => {
  const messy = ' {c:Intro}\n [G] [C/G]\n \n \n {c:Verse 1}\n It\'s not t[G]ime\n \n{c:Verse 2} \n I was on[G]ce';
  const clean = '{c:Intro}\n[G] [C/G]\n\n{c:Verse 1}\nIt\'s not t[G]ime\n\n{c:Verse 2}\nI was on[G]ce';

  it('renders stray-whitespace content exactly like clean content', () => {
    expect(parseAndFormatChordPro(messy)).toBe(parseAndFormatChordPro(clean));
  });

  it('makes one paragraph per section, with no empty rows or paragraphs', () => {
    const sheet = renderSheet(messy);
    const paragraphs = [...sheet.querySelectorAll('.paragraph')];
    expect(paragraphs).toHaveLength(3);
    for (const row of sheet.querySelectorAll('.row')) {
      expect(row.textContent!.trim()).not.toBe('');
    }
  });

  it('collapses several blank lines into one break', () => {
    const sheet = renderSheet('{c:A}\nla\n\n\n\n{c:B}\nlo');
    expect(sheet.querySelectorAll('.paragraph')).toHaveLength(2);
  });

  it('reserves chord height only on rows that have a chord', () => {
    const sheet = renderSheet('{c:Verse}\nplain lyric line\nwith a [G]chord');
    const [comment, plain, chorded] = [...sheet.querySelectorAll<HTMLElement>('.row')];
    const tops = (row: HTMLElement) =>
      [...row.querySelectorAll<HTMLElement>('.column')].map((c) => c.style.paddingTop);
    expect(tops(comment).every((t) => t === '0px')).toBe(true);
    expect(tops(plain)).toEqual(['0px']);
    expect(tops(chorded).every((t) => t !== '0px')).toBe(true);
  });

  it('keeps whitespace inside tab blocks', () => {
    const html = parseAndFormatChordPro('{sot}\n  e|--0--|\n\n\n  B|--1--|\n{eot}');
    expect(html).toContain('  e|--0--|');
  });
});

describe('chord-only rows', () => {
  it('render as one line: no empty lyric line under the chords', () => {
    const sheet = renderSheet('{c:Intro}\n[G] [C/G 35 13 35 15]\n\n{c:Verse 1}\nla [G]la');
    const [, chordRow, , lyricRow] = [...sheet.querySelectorAll<HTMLElement>('.row')];
    for (const col of chordRow.querySelectorAll<HTMLElement>('.column')) {
      expect(col.style.paddingTop).toBe('0px');
      const lyrics = col.querySelector<HTMLElement>('.lyrics');
      if (lyrics) expect(lyrics.style.display).toBe('none');
      const chord = col.querySelector<HTMLElement>('.chord');
      if (chord?.textContent?.trim()) expect(chord.style.position).toBe('static');
    }
    // a row with lyrics keeps the chord above them
    const chorded = lyricRow.querySelectorAll<HTMLElement>('.column')[1];
    expect(chorded.querySelector<HTMLElement>('.chord')!.style.position).toBe('absolute');
  });
});

describe('spacing review follow-ups', () => {
  function sheetWith(chordPro: string, showChords: boolean) {
    const container = document.createElement('div');
    renderSong(container, parseAndFormatChordPro(chordPro), 16, showChords);
    return container;
  }

  it('with chords hidden, reserves no chord room on any row and hides chord-only rows', () => {
    const sheet = sheetWith('{c:Intro}\n[G] [C]\n\n{c:V}\nla [G]la\nplain line', false);
    const rows = [...sheet.querySelectorAll<HTMLElement>('.row')];
    for (const row of rows.filter((r) => r.style.display !== 'none')) {
      for (const col of row.querySelectorAll<HTMLElement>('.column')) {
        expect(col.style.paddingTop).toBe('0px');
      }
    }
    expect(rows[1].style.display).toBe('none'); // the intro chord row
    expect(rows[3].style.display).not.toBe('none'); // "la la"
  });

  it('ends a tab block whose end tag has a selector', () => {
    const html = parseAndFormatChordPro('{start_of_tab-guitar}\n  e|--0--|\n{end_of_tab-guitar}\n\n\n la');
    expect(html).not.toContain('<div class="paragraph"></div>');
    expect(html).not.toContain('> la');
  });

  it('keeps indentation inside other literal blocks', () => {
    expect(parseAndFormatChordPro('{start_of_textblock}\n   poem\n{end_of_textblock}')).toContain('   poem');
  });

  it('removes a single stray leading space but keeps deliberate indentation', () => {
    const html = parseAndFormatChordPro(' stray\n    (oh yeah)');
    expect(html).toContain('>stray<');
    expect(html).toContain('    (oh yeah)');
  });
});

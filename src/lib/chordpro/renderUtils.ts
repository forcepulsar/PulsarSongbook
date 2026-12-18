// Render utilities for ChordPro content
import { ChordLyricsPair, ChordProParser, HtmlDivFormatter } from 'chordsheetjs';
import { transposeChordLabel } from './transpose';
import * as StyleUtils from './styleUtils';
import * as ChordUtils from './chordUtils';

// Literal sections keep their whitespace: tab, grid, and any other
// start_of_* environment (textblock, abc, ly...) except the lyric
// sections verse, chorus and bridge. Selectors ({eot-guitar}) allowed.
const BLOCK_START = /^\{\s*(sot|sog|start_of_(?!verse|chorus|bridge)\w+)\b/i;
const BLOCK_END = /^\{\s*(eot|eog|end_of_(?!verse|chorus|bridge)\w+)\b/i;

/**
 * Make spacing independent of stray whitespace in the stored song.
 * A line holding only a space is not blank to ChordSheetJS, so it would
 * become an empty row instead of a section break, and a run of blank
 * lines becomes a run of empty paragraphs. Outside literal blocks we
 * therefore: blank out whitespace-only lines, collapse blank runs to one,
 * trim directives and trailing space, and drop one stray leading space
 * (pasted songs often have one on every line). Two or more leading
 * spaces are kept: that is deliberate indentation.
 */
function normalizeWhitespace(chordProContent: string): string {
  const out: string[] = [];
  let inBlock = false;

  for (const raw of chordProContent.split('\n')) {
    const line = raw.trim();
    if (inBlock) {
      out.push(raw.trimEnd());
      if (BLOCK_END.test(line)) inBlock = false;
      continue;
    }
    if (BLOCK_START.test(line)) inBlock = true;
    if (line === '' && (out.length === 0 || out[out.length - 1] === '')) continue;
    if (line === '' || line.startsWith('{')) {
      out.push(line);
    } else {
      out.push(raw.trimEnd().replace(/^[ \t](?![ \t])/, ''));
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

/**
 * Escape '#' characters in plain-text lines so ChordSheetJS
 * does not treat them as comments. We:
 *  - Leave directives ({...}) and comment lines (#...) alone.
 *  - Leave lines containing '[' (ChordPro chords) alone.
 *  - On all other lines, replace '#' with '\#'.
 */
function escapeSharpsInPlainText(chordProContent: string): string {
  if (!chordProContent) {
    return chordProContent;
  }

  return chordProContent
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();

      // ChordPro directive, e.g. {title: ...}
      if (trimmed.startsWith('{')) {
        return line;
      }

      // Explicit ChordPro comment line, e.g. # this is a comment
      if (trimmed.startsWith('#')) {
        return line;
      }

      // Lines containing chord brackets should be left to the parser,
      // since sharps inside [C#7b5] etc. are valid chord syntax.
      if (line.includes('[')) {
        return line;
      }

      // Plain text line: escape all '#' so the parser
      // doesn't treat the remainder as a comment.
      return line.replace(/#/g, '\\#');
    })
    .join('\n');
}

/**
 * Parse ChordPro content and format to HTML
 */
export function parseAndFormatChordPro(chordProContent: string): string {
  return formatTransposedChordPro(chordProContent, 0).html;
}

export function formatTransposedChordPro(chordProContent: string, semitones: number) {
  const parser = new ChordProParser();

  // Protect plain-text lines from '#' being interpreted as comments
  const safeContent = escapeSharpsInPlainText(normalizeWhitespace(chordProContent || ''));

  const unchangedLabels = new Set<string>();
  const original = parser.parse(safeContent);
  const song = semitones === 0 ? original : original.mapItems((item) => {
    if (!(item instanceof ChordLyricsPair) || item.annotation) return item;
    const result = transposeChordLabel(item.chords, semitones);
    if (result.unchanged) unchangedLabels.add(item.chords);
    return item.set({ chords: result.text, chordObj: null });
  });
  // chordsheetjs normalizes chord names by default (Cmaj7 -> Cma7,
  // Gsus4 -> Gsus, DmM7 -> Dm(ma7)). Show them exactly as written.
  const formatter = new HtmlDivFormatter({ normalizeChords: false });
  return { html: formatter.format(song), unchangedLabels: [...unchangedLabels] };
}

/**
 * Render formatted song HTML into a container and apply styles
 */
export function renderSong(
  container: HTMLElement,
  formattedSong: string,
  fontSize: number,
  showChords: boolean
): boolean {
  if (!container) return false;

  container.innerHTML = formattedSong;
  applyAllStyles(container, fontSize, showChords);
  return true;
}

/**
 * Apply all styling to the rendered ChordPro content
 */
export function applyAllStyles(
  container: HTMLElement,
  fontSize: number,
  showChords: boolean
): void {
  const chordSheet = container.querySelector('.chord-sheet') as HTMLElement | null;

  // Apply base styles
  StyleUtils.applyChordSheetStyles(chordSheet, fontSize);
  StyleUtils.applyHeadingStyles(container, fontSize);
  StyleUtils.applyParagraphStyles(container);
  StyleUtils.applyRowStyles(container);

  // Apply chord-specific styles
  container.querySelectorAll('.column').forEach((col) => {
    const element = col as HTMLElement;
    const chord = element.querySelector('.chord') as HTMLElement | null;
    const lyrics = element.querySelector('.lyrics') as HTMLElement | null;

    if (chord) {
      ChordUtils.fixChordNames(chord);
      ChordUtils.applyChordStyles(chord, fontSize, showChords);
    }

    ChordUtils.setupColumnWithChord(element, chord, lyrics, fontSize);
  });

  // Every line is one row high unless it has both chords and lyrics:
  //  - no chord (lyrics, section label): no room reserved above it;
  //  - chords only (an intro row): chords sit inline, no empty lyric line.
  const hasText = (el: Element) => !!el.textContent?.replace(/\u00a0/g, '').trim();
  //  - chords hidden: no row reserves room, and chord-only rows go.
  container.querySelectorAll<HTMLElement>('.row').forEach((row) => {
    const hasChord = [...row.querySelectorAll('.chord')].some(hasText);
    const hasLyrics = [...row.querySelectorAll('.lyrics')].some(hasText);
    if (!showChords && hasChord && !hasLyrics && !row.querySelector('.comment')) {
      row.style.display = 'none';
      return;
    }
    if (hasChord && hasLyrics && showChords) return;
    row.querySelectorAll<HTMLElement>('.column').forEach((col) => {
      col.style.paddingTop = '0';
      if (!hasChord || !showChords) return;
      const chord = col.querySelector<HTMLElement>('.chord');
      if (chord) chord.style.position = 'static';
      const lyrics = col.querySelector<HTMLElement>('.lyrics');
      if (lyrics) lyrics.style.display = 'none';
    });
  });

  // Style lyrics
  container.querySelectorAll('.lyrics').forEach((lyric) => {
    const element = lyric as HTMLElement;
    Object.assign(element.style, {
      position: 'relative',
      whiteSpace: 'pre',
      minHeight: '1em',
      fontSize: `${fontSize}px`,
      // No side padding: it would show as a gap wherever a chord splits a word.
      padding: '0'
    });

    if (element.textContent && element.textContent.includes('\\#')) {
      element.textContent = element.textContent.replace(/\\#/g, '#');
    }
  });

  // Style comments
  container.querySelectorAll('.comment').forEach((comment) => {
    const element = comment as HTMLElement;
    Object.assign(element.style, {
      color: '#28a745',
      fontStyle: 'italic',
      margin: '0.5em 0',
      width: '100%',
      fontSize: `${fontSize}px`
    });
  });

  // Handle consecutive chords
  container.querySelectorAll('.row').forEach((row) => {
    ChordUtils.handleConsecutiveChords(row as HTMLElement);
  });
}

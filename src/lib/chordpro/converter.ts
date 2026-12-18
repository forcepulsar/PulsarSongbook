const CHORD_PATTERN =
  '(?:' +
    'N\\.C\\.' +
    '|' +
    '[A-G]' +
      '(?:#|b)?' +
      '(?:maj|min|m|M|dim|aug|sus|add)?' +
      '[0-9]*' +
      '(?:M[0-9]+)?' +          // minor-major: DmM7
      '(?:(?:sus|add)[0-9]*)?' +
      '(?:b5|#5|b9|#9|#11|b13)?' +
      '(?:\\([^)]+\\))?' +
      '(?:/[A-G](?:#|b)?)?' +
      '\\*?' +                 // performance mark: C*
  ')';

const chordTokenRegex = new RegExp(`^${CHORD_PATTERN}$`);

// A line of chords, optionally with bar lines and repeat marks:
// "C  G  Am" or "| C | C Cmaj7/G | % |". Needs at least one real chord.
function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/);
  return (
    tokens.every((t) => t === '|' || t === '%' || chordTokenRegex.test(t)) &&
    tokens.some((t) => chordTokenRegex.test(t))
  );
}
const chordRegex = new RegExp(CHORD_PATTERN, 'g');

function snapToWordStart(text: string, pos: number): number {
  if (pos <= 0) return 0;
  if (pos >= text.length) return text.length;
  // A hyphen splits a sung word ("spri-ing"), so it starts a syllable.
  if (text[pos - 1] === ' ' || text[pos - 1] === '-') return pos;
  if (text[pos] === ' ') {                     // on a space — skip to next word
    let next = pos;
    while (next < text.length && text[next] === ' ') next++;
    return next;
  }
  // mid-word — walk left to word or syllable start
  let start = pos;
  while (start > 0 && text[start - 1] !== ' ' && text[start - 1] !== '-') start--;
  return start;
}

export function convertToChordPro(input: string): string {
  const lines = input.split('\n');
  const output: string[] = [];
  let inChorus = false;
  let titleFound = false;
  let artistFound = false;
  let previousLineWasSection = false;

  for (let i = 0; i < lines.length; i++) {
    const currentLine = lines[i].trimEnd();

    if (currentLine === '') {
      if (
        !previousLineWasSection &&
        output.length > 0 &&
        output[output.length - 1] !== ''
      ) {
        output.push('');
      }
      continue;
    }

    if (!titleFound) {
      output.push(`{title: ${currentLine}}`);
      titleFound = true;
      continue;
    }
    if (titleFound && !artistFound) {
      output.push(`{st: ${currentLine}}`);
      output.push('');
      artistFound = true;
      continue;
    }

    // "[Verse 1]", or "[Chorus] (key change)" with a trailing note
    const section = currentLine.match(/^\[([^\]]+)\]\s*(\(.*\))?$/);
    if (section) {
      const sectionName = section[2] ? `${section[1]} ${section[2]}` : section[1];

      // Close an open chorus before any new section, a chorus included.
      if (inChorus) {
        while (output.length > 0 && output[output.length - 1] === '') output.pop();
        output.push('{eoc}');
        output.push('');
        inChorus = false;
      }

      if (sectionName === 'Intro') {
        output.push('{c:Intro}');
      } else if (sectionName.toLowerCase().startsWith('chorus')) {
        output.push('{soc}');
        output.push(`{c:${sectionName}}`);
        inChorus = true;
      } else {
        output.push(`{c:${sectionName}}`);
      }
      previousLineWasSection = true;
      continue;
    }

    previousLineWasSection = false;

    const isChord = isChordLine(currentLine);
    const nextLine = i + 1 < lines.length ? lines[i + 1].trimEnd() : '';

    if (isChord) {
      // A bar row ("| C | G |") keeps its bars: emit it whole, as its own
      // label line, and leave any lyric line below for the next pass.
      if (nextLine === '' || /(^|\s)[|%](\s|$)/.test(currentLine)) {
        output.push(`[${currentLine.trim()}]`);
      } else {
        const chords: { chord: string; position: number }[] = [];
        let match: RegExpExecArray | null;
        chordRegex.lastIndex = 0;
        while ((match = chordRegex.exec(currentLine)) !== null) {
          chords.push({ chord: match[0], position: match.index });
        }

        if (chords.length > 0) {
          let lyricLine = nextLine;
          let offset = 0;
          let prevEnd = -1; // index just past the last inserted [chord]

          chords.forEach(({ chord, position }) => {
            const rawPos = position + offset;
            let insertPos =
              rawPos <= lyricLine.length
                ? snapToWordStart(lyricLine, rawPos)
                : lyricLine.length;
            // Snapping back onto the previous chord would stack the two
            // ("[C][G]Hallelujah"); keep this one where it was written.
            // If the written spot is no better (the previous chord was
            // snapped forward over spaces), step one character past it.
            if (insertPos <= prevEnd && rawPos < lyricLine.length) {
              insertPos = rawPos > prevEnd
                ? rawPos
                : Math.min(prevEnd + 1, lyricLine.length);
            }
            lyricLine =
              lyricLine.slice(0, insertPos) +
              `[${chord}]` +
              lyricLine.slice(insertPos);
            offset += chord.length + 2;
            prevEnd = insertPos + chord.length + 2;
          });

          output.push(lyricLine);
          i++;
        }
      }
    } else {
      output.push(currentLine);
    }
  }

  if (inChorus) {
    while (output.length > 0 && output[output.length - 1] === '') output.pop();
    output.push('{eoc}');
    output.push('');
  }

  while (output.length > 0 && output[output.length - 1] === '') output.pop();

  return output.join('\n');
}

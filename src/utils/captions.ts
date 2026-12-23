import { CaptionWord } from '../types';

// Shortest time an inserted word should get before it borrows from a neighbour.
const MIN_WORD_SECONDS = 0.1;

// Compare loosely so fixing case or punctuation keeps a word's original timing.
function normalize(word: string) {
  return word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '') || word;
}

// Longest common subsequence of two word lists, as ordered [a index, b index] pairs.
function matchWords(a: string[], b: string[]): [number, number][] {
  const cols = b.length + 1;
  const lengths = new Uint32Array((a.length + 1) * cols);

  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * cols + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * cols + j + 1] + 1
          : Math.max(lengths[(i + 1) * cols + j], lengths[i * cols + j + 1]);
    }
  }

  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (lengths[(i + 1) * cols + j] >= lengths[i * cols + j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  return pairs;
}

// Share a time span between words in proportion to their length.
function spread(texts: string[], start: number, end: number): CaptionWord[] {
  const totalLength = texts.reduce((sum, text) => sum + text.length, 0);
  let cursor = start;

  return texts.map((text, i) => {
    const wordStart = cursor;

    cursor =
      i === texts.length - 1
        ? end
        : cursor + ((end - start) * text.length) / totalLength;

    return { text, start: wordStart, end: cursor };
  });
}

// Time an edited transcript using the words Whisper originally timed. Unchanged words keep
// their timing; replacements share the span of the words they replaced; pure insertions
// fill the gap they sit in, or split a neighbouring word's span if that gap is too short.
export function realignWords(
  timed: CaptionWord[],
  text: string
): CaptionWord[] {
  const edited = text.split(/\s+/).filter(Boolean);
  const pairs = matchWords(
    timed.map((w) => normalize(w.text)),
    edited.map(normalize)
  );
  const result: CaptionWord[] = [];
  let prevTimed = -1;
  let prevEdited = -1;

  // The trailing sentinel flushes whatever follows the last matched word.
  for (const [ti, ei] of [...pairs, [timed.length, edited.length]]) {
    const inserted = edited.slice(prevEdited + 1, ei);
    const anchor = ti < timed.length ? timed[ti] : undefined;
    let anchorConsumed = false;

    if (inserted.length > 0) {
      const replaced = timed.slice(prevTimed + 1, ti);
      let start = replaced[0]?.start ?? timed[prevTimed]?.end ?? 0;
      let end = replaced.at(-1)?.end ?? anchor?.start ?? start;
      const words = [...inserted];

      if (end - start < inserted.length * MIN_WORD_SECONDS) {
        const previous = result.length > 0 ? result.pop() : undefined;

        if (previous) {
          words.unshift(previous.text);
          start = previous.start;
        } else if (anchor) {
          words.push(edited[ei]);
          end = anchor.end;
          anchorConsumed = true;
        }
      }

      result.push(...spread(words, start, end));
    }

    if (anchor && !anchorConsumed) {
      result.push({ text: edited[ei], start: anchor.start, end: anchor.end });
    }

    prevTimed = ti;
    prevEdited = ei;
  }

  return result;
}

// A longer silence than this starts a new caption.
const MAX_PAUSE_SECONDS = 0.8;
// How long a caption lingers after its last word if nothing follows right away.
const HOLD_SECONDS = 0.6;
const MAX_LINES = 2;

export type CaptionLine = {
  words: CaptionWord[];
  // x of each word relative to the line's left edge
  offsets: number[];
  width: number;
};

export type CaptionCue = {
  start: number;
  end: number;
  lines: CaptionLine[];
};

// Break timed words into on-screen captions of up to MAX_LINES lines that fit maxWidth,
// measured with the context's current font.
export function layoutCaptions(
  ctx: CanvasRenderingContext2D,
  words: CaptionWord[],
  maxWidth: number
): CaptionCue[] {
  const spaceWidth = ctx.measureText(' ').width;
  const cues: CaptionCue[] = [];
  let lines: CaptionLine[] = [];
  let line: CaptionLine | undefined;

  const flush = () => {
    const last = lines.at(-1)?.words.at(-1);

    if (last) {
      cues.push({ start: lines[0].words[0].start, end: last.end, lines });
    }

    lines = [];
    line = undefined;
  };

  words.forEach((word, i) => {
    const width = ctx.measureText(word.text).width;
    const previous = words[i - 1];

    if (previous && word.start - previous.end > MAX_PAUSE_SECONDS) {
      flush();
    }

    // A word wider than maxWidth still gets a line of its own rather than being dropped.
    if (line && line.width + spaceWidth + width > maxWidth) {
      if (lines.length === MAX_LINES) {
        flush();
      }

      line = undefined;
    }

    if (!line) {
      line = { words: [], offsets: [], width: 0 };
      lines.push(line);
    }

    const offset = line.words.length > 0 ? line.width + spaceWidth : 0;

    line.words.push(word);
    line.offsets.push(offset);
    line.width = offset + width;
  });
  flush();

  return cues.map((cue, i) => ({
    ...cue,
    end: Math.min(cue.end + HOLD_SECONDS, cues[i + 1]?.start ?? Infinity)
  }));
}

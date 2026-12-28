export interface LrcWord {
  startMs: number;
  endMs: number | null;
  text: string;
}

export interface LrcLine {
  timeMs: number;
  text: string;
  words: LrcWord[];
}

export interface ParsedLyrics {
  synced: boolean;
  lines: LrcLine[];
  plainLines: string[];
  offsetMs: number;
}

const TIME_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TAG = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

function fractionToMs(fraction: string | undefined): number {
  if (!fraction) {
    return 0;
  }
  if (fraction.length === 1) {
    return Number(fraction) * 100;
  }
  if (fraction.length === 2) {
    return Number(fraction) * 10;
  }
  return Number(fraction.slice(0, 3));
}

function parseTimestamp(minutes: string, seconds: string, fraction?: string): number {
  return Number(minutes) * 60000 + Number(seconds) * 1000 + fractionToMs(fraction);
}

function parseWords(text: string): { text: string; words: LrcWord[] } {
  const words: LrcWord[] = [];
  let plain = "";
  let match: RegExpExecArray | null;
  const regex = new RegExp(WORD_TAG.source, "g");
  const markers: Array<{ index: number; length: number; timeMs: number }> = [];
  while ((match = regex.exec(text)) !== null) {
    markers.push({
      index: match.index,
      length: match[0].length,
      timeMs: parseTimestamp(match[1], match[2], match[3]),
    });
  }
  if (markers.length === 0) {
    return { text: text.trim(), words: [] };
  }
  for (let index = 0; index < markers.length; index += 1) {
    const marker = markers[index];
    const next = markers[index + 1];
    const content = text.slice(marker.index + marker.length, next ? next.index : text.length);
    if (content.length > 0) {
      words.push({
        startMs: marker.timeMs,
        endMs: next ? next.timeMs : null,
        text: content,
      });
    }
    plain += content;
  }
  return { text: plain.trim(), words };
}

export function parseLyrics(content: string): ParsedLyrics {
  const rawLines = content.replace(/\r\n?/g, "\n").split("\n");
  const timed: LrcLine[] = [];
  const plainLines: string[] = [];
  let offsetMs = 0;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    const offsetMatch = line.match(/^\[offset:([+-]?\d+)\]$/i);
    if (offsetMatch) {
      offsetMs = Number(offsetMatch[1]);
      continue;
    }
    if (/^\[(ar|ti|al|by|length|re|ve|au|tool|encoding):/i.test(line)) {
      continue;
    }
    const timestamps: number[] = [];
    const tagRegex = new RegExp(TIME_TAG.source, "g");
    let match: RegExpExecArray | null;
    while ((match = tagRegex.exec(line)) !== null) {
      timestamps.push(parseTimestamp(match[1], match[2], match[3]));
    }
    if (timestamps.length > 0) {
      const remaining = line.replace(new RegExp(TIME_TAG.source, "g"), "").trim();
      const parsed = parseWords(remaining);
      for (const timeMs of timestamps) {
        timed.push({ timeMs: timeMs + offsetMs, text: parsed.text, words: parsed.words });
      }
    } else {
      const parsed = parseWords(line);
      if (parsed.text) {
        plainLines.push(parsed.text);
      }
    }
  }

  if (timed.length > 0) {
    timed.sort((a, b) => a.timeMs - b.timeMs);
    return { synced: true, lines: timed, plainLines, offsetMs };
  }
  return {
    synced: false,
    lines: plainLines.map((text, index) => ({ timeMs: index, text, words: [] })),
    plainLines,
    offsetMs,
  };
}

export function findActiveLine(lines: LrcLine[], positionMs: number): number {
  if (lines.length === 0) {
    return -1;
  }
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (lines[mid].timeMs <= positionMs) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return result;
}

export function findActiveWord(line: LrcLine | undefined | null, positionMs: number): number {
  if (!line || line.words.length === 0 || positionMs < line.timeMs) {
    return -1;
  }
  let active = -1;
  for (let index = 0; index < line.words.length; index += 1) {
    const word = line.words[index];
    if (word.startMs <= positionMs) {
      active = index;
    } else {
      break;
    }
  }
  return active;
}

export function hasWordKaraoke(parsed: ParsedLyrics): boolean {
  return parsed.lines.some((line) => line.words.length > 0);
}

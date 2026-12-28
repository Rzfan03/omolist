export interface ParsedAudioMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  artworkDataUrl: string | null;
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) {
    return "";
  }
  let decoder: TextDecoder;
  if (encoding === 0) {
    decoder = new TextDecoder("windows-1252");
  } else if (encoding === 1) {
    decoder = new TextDecoder("utf-16");
  } else if (encoding === 2) {
    decoder = new TextDecoder("utf-16be");
  } else {
    decoder = new TextDecoder("utf-8");
  }
  const decoded = decoder.decode(bytes);
  const cleaned = decoded.replace(/\u0000+$/g, "").replace(/\u0000/g, " / ");
  return cleaned.trim();
}

function readSynchSafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function findTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let index = start; index + 1 < bytes.length; index += 2) {
      if (bytes[index] === 0 && bytes[index + 1] === 0) {
        return index;
      }
    }
    return bytes.length;
  }
  for (let index = start; index < bytes.length; index += 1) {
    if (bytes[index] === 0) {
      return index;
    }
  }
  return bytes.length;
}

export function parseId3(buffer: ArrayBuffer): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10) {
    return empty;
  }
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return empty;
  }
  const version = bytes[3];
  if (version !== 2 && version !== 3 && version !== 4) {
    return empty;
  }
  const view = new DataView(buffer);
  const tagSize = readSynchSafe(view, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);
  let offset = 10;
  if ((bytes[5] & 0x40) !== 0 && version >= 3 && offset + 4 <= tagEnd) {
    offset += version === 3 ? 4 + view.getUint32(offset) : readSynchSafe(view, offset);
  }
  const result = { ...empty };
  while (offset < tagEnd) {
    let id = "";
    let frameSize = 0;
    let headerSize = 0;
    if (version === 2) {
      if (offset + 6 > tagEnd) {
        break;
      }
      id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
      frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
      headerSize = 6;
    } else {
      if (offset + 10 > tagEnd) {
        break;
      }
      id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
      if (!/^[A-Z0-9]{4}$/.test(id)) {
        break;
      }
      frameSize = version === 4 ? readSynchSafe(view, offset + 4) : view.getUint32(offset + 4);
      headerSize = 10;
    }
    if (frameSize <= 0 || offset + headerSize + frameSize > tagEnd) {
      break;
    }
    const frame = bytes.subarray(offset + headerSize, offset + headerSize + frameSize);
    const frameOffset = offset + headerSize;
    try {
      if (id === "TIT2" || id === "TT2") {
        result.title = decodeText(frame.subarray(1), frame[0]);
      } else if (id === "TPE1" || id === "TP1") {
        result.artist = decodeText(frame.subarray(1), frame[0]);
      } else if (id === "TALB" || id === "TAL") {
        result.album = decodeText(frame.subarray(1), frame[0]);
      } else if (id === "APIC" || id === "PIC") {
        const encoding = frame[0];
        let cursor = 1;
        let mime = "image/jpeg";
        if (id === "PIC") {
          const format = String.fromCharCode(frame[1], frame[2], frame[3]).toUpperCase();
          mime = format === "PNG" ? "image/png" : "image/jpeg";
          cursor = 4;
        } else {
          const mimeEnd = findTerminator(frame, cursor, 0);
          mime = new TextDecoder("windows-1252").decode(frame.subarray(cursor, mimeEnd)).trim() || "image/jpeg";
          cursor = mimeEnd + 1;
        }
        cursor += 1;
        const descEnd = findTerminator(frame, cursor, encoding);
        cursor = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
        if (cursor < frame.length) {
          const imageBytes = frame.subarray(cursor);
          if (imageBytes.length > 0 && imageBytes.length < 6 * 1024 * 1024) {
            if (!mime.startsWith("image/")) {
              mime = "image/jpeg";
            }
            result.artworkDataUrl = `data:${mime};base64,${bytesToBase64(imageBytes)}`;
          }
        }
      }
    } catch {
      // Ignore individual malformed frames and continue with the rest of the tag.
    }
    offset = frameOffset + frameSize;
  }
  return result;
}

export function inferFromFileName(fileName: string): { title: string; artist: string; album: string | null } {
  const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_/g, " ").trim();
  const parts = base.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || "Unknown artist",
      title: parts.slice(1).join(" - ").trim() || base,
      album: null,
    };
  }
  return { title: base || fileName, artist: "Unknown artist", album: null };
}

export function readAudioDuration(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    if (typeof Audio === "undefined") {
      resolve(0);
      return;
    }
    const audio = new Audio();
    let settled = false;
    const finish = (value: number) => {
      if (!settled) {
        settled = true;
        audio.src = "";
        resolve(value);
      }
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0);
    };
    audio.onerror = () => finish(0);
    window.setTimeout(() => finish(0), 12000);
    audio.src = dataUrl;
  });
}

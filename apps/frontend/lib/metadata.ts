export interface ParsedAudioMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  artworkDataUrl: string | null;
}

const MAX_ARTWORK_BYTES = 8 * 1024 * 1024;
const MAX_METADATA_BYTES = 24 * 1024 * 1024;

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] +
    (bytes[offset + 1] << 8) +
    (bytes[offset + 2] << 16) +
    ((bytes[offset + 3] << 24) >>> 0)
  );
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
  return decoded
    .replace(/^\uFEFF/, "")
    .replace(/\u0000+$/g, "")
    .replace(/\u0000/g, " / ")
    .trim();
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

function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function artworkDataUrl(bytes: Uint8Array, declaredMime?: string | null): string | null {
  if (bytes.length === 0 || bytes.length > MAX_ARTWORK_BYTES) {
    return null;
  }
  const mime = sniffImageMime(bytes);
  if (!mime) {
    return null;
  }
  const normalized = declaredMime && declaredMime.startsWith("image/") ? declaredMime : mime;
  return `data:${normalized};base64,${bytesToBase64(bytes)}`;
}

function findTerminator(bytes: Uint8Array, start: number, encoding: number, limit = bytes.length): number {
  if (encoding === 1 || encoding === 2) {
    for (let index = start; index + 1 < limit; index += 2) {
      if (bytes[index] === 0 && bytes[index + 1] === 0) {
        return index;
      }
    }
    return limit;
  }
  for (let index = start; index < limit; index += 1) {
    if (bytes[index] === 0) {
      return index;
    }
  }
  return limit;
}

function deunsync(bytes: Uint8Array): Uint8Array {
  const output: number[] = [];
  for (let index = 0; index < bytes.length; index += 1) {
    const value = bytes[index];
    output.push(value);
    if (value === 0xff && bytes[index + 1] === 0x00) {
      index += 1;
    }
  }
  return new Uint8Array(output);
}

function parseId3Bytes(bytes: Uint8Array, id3Offset: number): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  if (bytes.length < id3Offset + 10) {
    return empty;
  }
  if (
    bytes[id3Offset] !== 0x49 ||
    bytes[id3Offset + 1] !== 0x44 ||
    bytes[id3Offset + 2] !== 0x33
  ) {
    return empty;
  }
  const version = bytes[id3Offset + 3];
  if (version !== 2 && version !== 3 && version !== 4) {
    return empty;
  }
  const header = bytes.subarray(id3Offset, id3Offset + 10);
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const headerFlags = bytes[id3Offset + 5];
  const rawTagSize = readSynchSafe(view, 6);
  const tagEnd = Math.min(bytes.length, id3Offset + 10 + rawTagSize);
  let body = bytes.subarray(id3Offset + 10, tagEnd);
  if (version <= 3 && (headerFlags & 0x80) !== 0) {
    body = deunsync(body);
  }
  let offset = 0;
  if ((headerFlags & 0x40) !== 0 && version >= 3 && body.length >= 4) {
    const bodyView = new DataView(body.buffer, body.byteOffset, body.byteLength);
    if (version === 3) {
      const extSize = bodyView.getUint32(0);
      offset += 4 + extSize;
    } else {
      const extSize = readSynchSafe(bodyView, 0);
      offset += Math.max(extSize, 4);
    }
  }
  const result: ParsedAudioMetadata = { ...empty };
  while (offset < body.length) {
    let id = "";
    let frameSize = 0;
    let headerSize = 0;
    let frameFlags = 0;
    if (version === 2) {
      if (offset + 6 > body.length) {
        break;
      }
      id = String.fromCharCode(body[offset], body[offset + 1], body[offset + 2]);
      frameSize = (body[offset + 3] << 16) | (body[offset + 4] << 8) | body[offset + 5];
      headerSize = 6;
    } else {
      if (offset + 10 > body.length) {
        break;
      }
      id = String.fromCharCode(
        body[offset],
        body[offset + 1],
        body[offset + 2],
        body[offset + 3],
      );
      if (!/^[A-Z0-9]{4}$/.test(id)) {
        break;
      }
      if (version === 4) {
        const frameView = new DataView(body.buffer, body.byteOffset + offset, 10);
        frameSize = readSynchSafe(frameView, 4);
        frameFlags = body[offset + 9];
      } else {
        frameSize =
          (body[offset + 4] << 24) |
          (body[offset + 5] << 16) |
          (body[offset + 6] << 8) |
          body[offset + 7];
        frameFlags = body[offset + 9];
      }
      headerSize = 10;
    }
    if (frameSize <= 0 || offset + headerSize + frameSize > body.length) {
      break;
    }
    let frameOffset = offset + headerSize;
    let frameEnd = frameOffset + frameSize;
    if (version === 4) {
      if ((frameFlags & 0x02) !== 0) {
        const deunsynced = deunsync(body.subarray(frameOffset, frameEnd));
        body = new Uint8Array([
          ...body.subarray(0, frameOffset),
          ...deunsynced,
          ...body.subarray(frameEnd),
        ]);
        frameEnd = frameOffset + deunsynced.length;
        frameSize = deunsynced.length;
      }
      if ((frameFlags & 0x01) !== 0) {
        frameOffset += 4;
      }
    }
    if (frameOffset >= frameEnd) {
      offset = offset + headerSize + frameSize;
      continue;
    }
    const frame = body.subarray(frameOffset, frameEnd);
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
          const declared = new TextDecoder("windows-1252")
            .decode(frame.subarray(cursor, mimeEnd))
            .trim()
            .toLowerCase();
          if (declared) {
            mime = declared === "jpg" ? "image/jpeg" : declared;
          }
          cursor = mimeEnd + 1;
        }
        if (cursor >= frame.length) {
          offset = offset + headerSize + frameSize;
          continue;
        }
        const pictureType = frame[cursor];
        cursor += 1;
        const descEnd = findTerminator(frame, cursor, encoding);
        cursor = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
        if (cursor < frame.length) {
          const imageBytes = frame.subarray(cursor);
          const url = artworkDataUrl(imageBytes, mime);
          if (url && (!result.artworkDataUrl || pictureType === 3)) {
            result.artworkDataUrl = url;
          }
        }
      }
    } catch {
      // Ignore individual malformed frames and continue with the rest of the tag.
    }
    offset = offset + headerSize + frameSize;
  }
  return result;
}

function parseId3v1(bytes: Uint8Array): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  if (bytes.length < 128) {
    return empty;
  }
  const start = bytes.length - 128;
  if (bytes[start] !== 0x54 || bytes[start + 1] !== 0x41 || bytes[start + 2] !== 0x47) {
    return empty;
  }
  const field = (offset: number, length: number) => {
    let end = offset + length;
    while (end > offset && (bytes[end - 1] === 0 || bytes[end - 1] === 32)) {
      end -= 1;
    }
    const decoded = new TextDecoder("windows-1252").decode(bytes.subarray(offset, end));
    return decoded.replace(/\u0000/g, "").trim() || null;
  };
  return {
    title: field(start + 3, 30),
    artist: field(start + 33, 30),
    album: field(start + 63, 30),
    artworkDataUrl: null,
  };
}

function mergeMetadata(primary: ParsedAudioMetadata, fallback: ParsedAudioMetadata): ParsedAudioMetadata {
  return {
    title: primary.title ?? fallback.title,
    artist: primary.artist ?? fallback.artist,
    album: primary.album ?? fallback.album,
    artworkDataUrl: primary.artworkDataUrl ?? fallback.artworkDataUrl,
  };
}

function parseFlacBlocks(bytes: Uint8Array, startOffset = 0): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  let cursor = startOffset;
  if (
    bytes.length < cursor + 4 ||
    bytes[cursor] !== 0x66 ||
    bytes[cursor + 1] !== 0x4c ||
    bytes[cursor + 2] !== 0x61 ||
    bytes[cursor + 3] !== 0x43
  ) {
    return empty;
  }
  cursor += 4;
  const result: ParsedAudioMetadata = { ...empty };
  let last = false;
  while (!last && cursor + 4 <= bytes.length) {
    const header = bytes[cursor];
    last = (header & 0x80) !== 0;
    const type = header & 0x7f;
    const length = (bytes[cursor + 1] << 16) | (bytes[cursor + 2] << 8) | bytes[cursor + 3];
    cursor += 4;
    if (cursor + length > bytes.length) {
      break;
    }
    const block = bytes.subarray(cursor, cursor + length);
    if (type === 4 && block.length >= 8) {
      try {
        let pos = 0;
        const vendorLength = u32le(block, pos);
        pos += 4 + vendorLength;
        if (pos + 4 > block.length) {
          cursor += length;
          continue;
        }
        const count = u32le(block, pos);
        pos += 4;
        const decoder = new TextDecoder("utf-8");
        for (let index = 0; index < count && pos + 4 <= block.length; index += 1) {
          const commentLength = u32le(block, pos);
          pos += 4;
          if (pos + commentLength > block.length) {
            break;
          }
          const comment = decoder.decode(block.subarray(pos, pos + commentLength));
          pos += commentLength;
          const equals = comment.indexOf("=");
          if (equals <= 0) {
            continue;
          }
          const key = comment.slice(0, equals).toUpperCase();
          const value = comment.slice(equals + 1).trim();
          if (!value) {
            continue;
          }
          if (key === "TITLE" && !result.title) {
            result.title = value;
          } else if (key === "ARTIST" && !result.artist) {
            result.artist = value;
          } else if (key === "ALBUM" && !result.album) {
            result.album = value;
          } else if (key === "ALBUMARTIST" && !result.artist) {
            result.artist = value;
          }
        }
      } catch {
        // Ignore malformed Vorbis comments.
      }
    } else if (type === 6 && block.length >= 32) {
      try {
        let pos = 0;
        const pictureType = u32be(block, pos);
        pos += 4;
        const mimeLength = u32be(block, pos);
        pos += 4;
        if (pos + mimeLength > block.length) {
          cursor += length;
          continue;
        }
        const mime = new TextDecoder("windows-1252")
          .decode(block.subarray(pos, pos + mimeLength))
          .toLowerCase();
        pos += mimeLength;
        const descLength = u32be(block, pos);
        pos += 4 + descLength;
        pos += 16;
        if (pos + 4 > block.length) {
          cursor += length;
          continue;
        }
        const dataLength = u32be(block, pos);
        pos += 4;
        if (pos + dataLength <= block.length) {
          const url = artworkDataUrl(block.subarray(pos, pos + dataLength), mime);
          if (url && (!result.artworkDataUrl || pictureType === 3)) {
            result.artworkDataUrl = url;
          }
        }
      } catch {
        // Ignore malformed FLAC pictures.
      }
    }
    cursor += length;
  }
  return result;
}

interface Mp4Box {
  type: string;
  start: number;
  dataStart: number;
  end: number;
}

function readMp4Boxes(bytes: Uint8Array, start: number, end: number): Mp4Box[] {
  const boxes: Mp4Box[] = [];
  let cursor = start;
  while (cursor + 8 <= end) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + cursor, Math.min(16, end - cursor));
    let size = view.getUint32(0);
    const type = String.fromCharCode(
      bytes[cursor + 4],
      bytes[cursor + 5],
      bytes[cursor + 6],
      bytes[cursor + 7],
    );
    let headerSize = 8;
    if (size === 1) {
      if (cursor + 16 > end) {
        break;
      }
      const high = view.getUint32(8);
      const low = view.getUint32(12);
      size = high * 4294967296 + low;
      headerSize = 16;
    } else if (size === 0) {
      size = end - cursor;
    }
    if (size < headerSize || cursor + size > end) {
      break;
    }
    boxes.push({ type, start: cursor, dataStart: cursor + headerSize, end: cursor + size });
    cursor += size;
  }
  return boxes;
}

function findMp4Box(boxes: Mp4Box[], type: string): Mp4Box | null {
  return boxes.find((box) => box.type === type) ?? null;
}

function parseMp4Metadata(bytes: Uint8Array): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  const result: ParsedAudioMetadata = { ...empty };
  const top = readMp4Boxes(bytes, 0, bytes.length);
  const moov = findMp4Box(top, "moov");
  if (!moov) {
    return result;
  }
  let ilst: Mp4Box | null = null;
  const visit = (start: number, end: number) => {
    const boxes = readMp4Boxes(bytes, start, end);
    for (const box of boxes) {
      if (box.type === "ilst") {
        ilst = box;
        return;
      }
      if (box.type === "moov" || box.type === "udta") {
        visit(box.dataStart, box.end);
      } else if (box.type === "meta") {
        visit(box.dataStart + 4, box.end);
      }
    }
  };
  visit(moov.dataStart, moov.end);
  if (!ilst) {
    return result;
  }
  const items = readMp4Boxes(bytes, (ilst as Mp4Box).dataStart, (ilst as Mp4Box).end);
  const decoder = new TextDecoder("utf-8");
  for (const item of items) {
    const dataBoxes = readMp4Boxes(bytes, item.dataStart, item.end).filter((box) => box.type === "data");
    if (dataBoxes.length === 0) {
      continue;
    }
    const key = item.type;
    if (key === "covr") {
      const dataBox = dataBoxes[0];
      const payloadStart = dataBox.dataStart + 8;
      if (payloadStart < dataBox.end) {
        const image = bytes.subarray(payloadStart, dataBox.end);
        const declared = image.length >= 4 && image[0] === 0x89 ? "image/png" : "image/jpeg";
        const url = artworkDataUrl(image, declared);
        if (url) {
          result.artworkDataUrl = url;
        }
      }
      continue;
    }
    if (key !== "\u00a9nam" && key !== "\u00a9ART" && key !== "\u00a9alb" && key !== "aART") {
      continue;
    }
    const dataBox = dataBoxes[0];
    const payloadStart = dataBox.dataStart + 8;
    if (payloadStart >= dataBox.end) {
      continue;
    }
    const text = decoder
      .decode(bytes.subarray(payloadStart, dataBox.end))
      .replace(/\u0000+$/g, "")
      .trim();
    if (!text) {
      continue;
    }
    if (key === "\u00a9nam" && !result.title) {
      result.title = text;
    } else if (key === "\u00a9ART" && !result.artist) {
      result.artist = text;
    } else if (key === "\u00a9alb" && !result.album) {
      result.album = text;
    } else if (key === "aART" && !result.artist) {
      result.artist = text;
    }
  }
  return result;
}

function startsWithAscii(bytes: Uint8Array, text: string, offset = 0): boolean {
  if (bytes.length < offset + text.length) {
    return false;
  }
  for (let index = 0; index < text.length; index += 1) {
    if (bytes[offset + index] !== text.charCodeAt(index)) {
      return false;
    }
  }
  return true;
}

export function parseAudioWithBytes(bytes: Uint8Array): ParsedAudioMetadata {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  if (startsWithAscii(bytes, "ID3")) {
    const id3 = parseId3Bytes(bytes, 0);
    const tagSize = readSynchSafe(
      new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
      6,
    );
    const afterTag = 10 + tagSize;
    if (startsWithAscii(bytes, "fLaC", afterTag)) {
      return mergeMetadata(id3, parseFlacBlocks(bytes, afterTag));
    }
    if (afterTag + 8 <= bytes.length) {
      const nextType = String.fromCharCode(
        bytes[afterTag + 4],
        bytes[afterTag + 5],
        bytes[afterTag + 6],
        bytes[afterTag + 7],
      );
      if (nextType === "ftyp" || nextType === "ftyp" || nextType === "moov") {
        return mergeMetadata(id3, parseMp4Metadata(bytes.subarray(afterTag)));
      }
    }
    return mergeMetadata(id3, parseId3v1(bytes));
  }
  if (startsWithAscii(bytes, "fLaC")) {
    return parseFlacBlocks(bytes);
  }
  if (startsWithAscii(bytes, "ftyp", 4) || startsWithAscii(bytes, "moov", 4) || startsWithAscii(bytes, "free", 4)) {
    return parseMp4Metadata(bytes);
  }
  const id3v1 = parseId3v1(bytes);
  if (id3v1.title || id3v1.artist || id3v1.album) {
    return id3v1;
  }
  return empty;
}

async function readSlice(file: Blob, start: number, end: number): Promise<Uint8Array> {
  const clampedEnd = Math.min(end, file.size);
  if (clampedEnd <= start) {
    return new Uint8Array(0);
  }
  const buffer = await file.slice(start, clampedEnd).arrayBuffer();
  return new Uint8Array(buffer);
}

async function parseId3FromFile(file: Blob): Promise<ParsedAudioMetadata> {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  const header = await readSlice(file, 0, 10);
  if (header.length < 10 || !startsWithAscii(header, "ID3")) {
    return empty;
  }
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const tagSize = readSynchSafe(view, 6);
  const tagBytes = await readSlice(
    file,
    0,
    Math.min(file.size, 10 + tagSize, MAX_METADATA_BYTES),
  );
  const parseEnd = Math.min(tagBytes.length, 10 + tagSize);
  const id3 = parseId3Bytes(tagBytes.subarray(0, parseEnd), 0);
  if (file.size <= 128) {
    return id3;
  }
  const tail = await readSlice(file, file.size - 128, file.size);
  return mergeMetadata(id3, parseId3v1(tail));
}

async function parseFlacFromFile(file: Blob): Promise<ParsedAudioMetadata> {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  const result: ParsedAudioMetadata = { ...empty };
  let cursor = 0;
  const magic = await readSlice(file, 0, 4);
  if (!startsWithAscii(magic, "fLaC")) {
    return empty;
  }
  cursor = 4;
  let last = false;
  let guard = 0;
  while (!last && cursor < file.size && guard < 64) {
    guard += 1;
    const header = await readSlice(file, cursor, cursor + 4);
    if (header.length < 4) {
      break;
    }
    last = (header[0] & 0x80) !== 0;
    const type = header[0] & 0x7f;
    const length = (header[1] << 16) | (header[2] << 8) | header[3];
    const dataStart = cursor + 4;
    cursor = dataStart + length;
    if (type !== 4 && type !== 6) {
      continue;
    }
    const limit = Math.min(length, MAX_METADATA_BYTES);
    const block = await readSlice(file, dataStart, dataStart + limit);
    if (type === 6 && block.length >= 32) {
      const picture = parseFlacPictureBlock(block);
      if (picture && (!result.artworkDataUrl || picture.type === 3)) {
        result.artworkDataUrl = picture.url;
      }
    } else if (type === 4) {
      const parsed = parseFlacCommentBlock(block);
      if (parsed.title) {
        result.title = parsed.title;
      }
      if (parsed.artist) {
        result.artist = parsed.artist;
      }
      if (parsed.album) {
        result.album = parsed.album;
      }
    }
  }
  return result;
}

function parseFlacPictureBlock(block: Uint8Array): { type: number; url: string } | null {
  if (block.length < 32) {
    return null;
  }
  let pos = 0;
  const pictureType = u32be(block, pos);
  pos += 4;
  const mimeLength = u32be(block, pos);
  pos += 4;
  if (pos + mimeLength + 4 > block.length) {
    return null;
  }
  const mime = new TextDecoder("windows-1252")
    .decode(block.subarray(pos, pos + mimeLength))
    .toLowerCase();
  pos += mimeLength;
  const descLength = u32be(block, pos);
  pos += 4 + descLength + 16;
  if (pos + 4 > block.length) {
    return null;
  }
  const dataLength = u32be(block, pos);
  pos += 4;
  if (pos + dataLength > block.length) {
    return null;
  }
  const url = artworkDataUrl(block.subarray(pos, pos + dataLength), mime);
  return url ? { type: pictureType, url } : null;
}

function parseFlacCommentBlock(block: Uint8Array): {
  title: string | null;
  artist: string | null;
  album: string | null;
} {
  const result = { title: null as string | null, artist: null as string | null, album: null as string | null };
  if (block.length < 8) {
    return result;
  }
  let pos = 0;
  const vendorLength = u32le(block, pos);
  pos += 4 + vendorLength;
  if (pos + 4 > block.length) {
    return result;
  }
  const count = u32le(block, pos);
  pos += 4;
  const decoder = new TextDecoder("utf-8");
  for (let index = 0; index < count && pos + 4 <= block.length; index += 1) {
    const commentLength = u32le(block, pos);
    pos += 4;
    if (pos + commentLength > block.length) {
      break;
    }
    const comment = decoder.decode(block.subarray(pos, pos + commentLength));
    pos += commentLength;
    const equals = comment.indexOf("=");
    if (equals <= 0) {
      continue;
    }
    const key = comment.slice(0, equals).toUpperCase();
    const value = comment.slice(equals + 1).trim();
    if (!value) {
      continue;
    }
    if (key === "TITLE" && !result.title) {
      result.title = value;
    } else if (key === "ARTIST" && !result.artist) {
      result.artist = value;
    } else if (key === "ALBUM" && !result.album) {
      result.album = value;
    } else if (key === "ALBUMARTIST" && !result.artist) {
      result.artist = value;
    }
  }
  return result;
}

async function parseMp4FromFile(file: Blob): Promise<ParsedAudioMetadata> {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  let cursor = 0;
  let guard = 0;
  while (cursor + 8 <= file.size && guard < 512) {
    guard += 1;
    const header = await readSlice(file, cursor, cursor + 16);
    if (header.length < 8) {
      break;
    }
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    let size = view.getUint32(0);
    const type = String.fromCharCode(header[4], header[5], header[6], header[7]);
    let headerSize = 8;
    if (size === 1) {
      if (header.length < 16) {
        break;
      }
      size = view.getUint32(8) * 4294967296 + view.getUint32(12);
      headerSize = 16;
    } else if (size === 0) {
      size = file.size - cursor;
    }
    if (size < headerSize || cursor + size > file.size) {
      break;
    }
    if (type === "moov") {
      const limit = Math.min(size, MAX_METADATA_BYTES);
      const moovBytes = await readSlice(file, cursor, cursor + limit);
      return parseMp4Metadata(moovBytes);
    }
    cursor += size;
  }
  return empty;
}

export async function parseAudioMetadata(file: Blob): Promise<ParsedAudioMetadata> {
  const empty: ParsedAudioMetadata = { title: null, artist: null, album: null, artworkDataUrl: null };
  const head = await readSlice(file, 0, 12);
  if (head.length === 0) {
    return empty;
  }
  if (startsWithAscii(head, "ID3")) {
    const id3 = await parseId3FromFile(file);
    const header = await readSlice(file, 0, 10);
    if (header.length >= 10) {
      const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
      const afterTag = 10 + readSynchSafe(view, 6);
      const next = await readSlice(file, afterTag, afterTag + 8);
      if (startsWithAscii(next, "fLaC")) {
        return mergeMetadata(id3, await parseFlacFromFile(file.slice(afterTag)));
      }
      if (next.length >= 8) {
        const type = String.fromCharCode(next[4], next[5], next[6], next[7]);
        if (type === "ftyp" || type === "moov" || type === "free" || type === "mdat") {
          return mergeMetadata(id3, await parseMp4FromFile(file.slice(afterTag)));
        }
      }
    }
    return id3;
  }
  if (startsWithAscii(head, "fLaC")) {
    return parseFlacFromFile(file);
  }
  if (startsWithAscii(head, "ftyp", 4) || startsWithAscii(head, "moov", 4) || startsWithAscii(head, "free", 4)) {
    return parseMp4FromFile(file);
  }
  if (head.length >= 12 && startsWithAscii(head, "RIFF") && startsWithAscii(head, "WAVE", 8)) {
    return empty;
  }
  if (file.size >= 128) {
    const tail = await readSlice(file, file.size - 128, file.size);
    return parseId3v1(tail);
  }
  return empty;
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

export function readAudioDuration(source: string): Promise<number> {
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
    audio.src = source;
  });
}

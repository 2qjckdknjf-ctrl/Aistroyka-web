/**
 * Bounded document text extraction for advisory analysis.
 * No new parser dependency: PDF literals / Flate streams and DOCX XML only.
 * Unreadable binaries return empty text — never invented content.
 */

import { inflateSync } from "node:zlib";

export type DocumentFileKind = "image" | "pdf" | "docx" | "text" | "unsupported";

const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const TEXT_EXT = new Set(["txt", "csv", "md"]);

export function extensionFromPath(path: string | null | undefined): string {
  if (!path) return "";
  const base = path.split("/").pop() ?? path;
  const dot = base.lastIndexOf(".");
  if (dot < 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function classifyDocumentFile(
  objectPath: string | null | undefined,
  mimeType?: string | null
): DocumentFileKind {
  const ext = extensionFromPath(objectPath);
  const mime = (mimeType ?? "").toLowerCase();
  if (IMAGE_EXT.has(ext) || mime.startsWith("image/")) return "image";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (
    ext === "docx" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (TEXT_EXT.has(ext) || mime.startsWith("text/")) return "text";
  return "unsupported";
}

function decodePdfLiteral(literal: string): string {
  return literal
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function collectPdfLiterals(source: string): string[] {
  const out: string[] = [];
  const re = /\((?:\\.|[^\\)])*\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const inner = match[0].slice(1, -1);
    const decoded = decodePdfLiteral(inner).trim();
    if (decoded) out.push(decoded);
  }
  return out;
}

function inflatePdfStreams(raw: string): string[] {
  const inflated: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    const payload = match[1];
    if (!payload) continue;
    try {
      const bytes = Buffer.from(payload, "latin1");
      inflated.push(inflateSync(bytes).toString("latin1"));
    } catch {
      inflated.push(payload);
    }
  }
  return inflated;
}

/** Best-effort PDF text. Empty string means the file content was not readable. */
export function extractPdfText(bytes: Uint8Array): string {
  if (bytes.length < 5) return "";
  const raw = Buffer.from(bytes).toString("latin1");
  if (!raw.startsWith("%PDF")) return "";
  const chunks = [...collectPdfLiterals(raw)];
  for (const stream of inflatePdfStreams(raw)) {
    chunks.push(...collectPdfLiterals(stream));
  }
  return chunks.join(" ").replace(/\s+/g, " ").trim().slice(0, 20_000);
}

function findZipEntry(bytes: Uint8Array, entryName: string): Uint8Array | null {
  const buf = Buffer.from(bytes);
  let offset = 0;
  while (offset + 30 <= buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const name = buf.subarray(nameStart, nameStart + nameLen).toString("utf8");
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) return null;
    if (name === entryName) {
      const payload = buf.subarray(dataStart, dataEnd);
      if (method === 0) return payload;
      if (method === 8) {
        try {
          return inflateSync(payload);
        } catch {
          return null;
        }
      }
      return null;
    }
    offset = dataEnd;
  }
  return null;
}

export function extractDocxText(bytes: Uint8Array): string {
  const xml = findZipEntry(bytes, "word/document.xml");
  if (!xml) return "";
  const text = Buffer.from(xml)
    .toString("utf8")
    .replace(/<w:tab\b[^/]*\/>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  return text.slice(0, 20_000);
}

export function extractPlainText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("utf8").replace(/\s+/g, " ").trim().slice(0, 20_000);
}

export function extractDocumentFileText(
  kind: DocumentFileKind,
  bytes: Uint8Array
): { text: string; fileReadable: boolean } {
  switch (kind) {
    case "pdf": {
      const text = extractPdfText(bytes);
      return { text, fileReadable: text.length > 0 };
    }
    case "docx": {
      const text = extractDocxText(bytes);
      return { text, fileReadable: text.length > 0 };
    }
    case "text": {
      const text = extractPlainText(bytes);
      return { text, fileReadable: text.length > 0 };
    }
    case "image":
      return { text: "", fileReadable: bytes.length > 0 };
    case "unsupported":
      return { text: "", fileReadable: false };
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

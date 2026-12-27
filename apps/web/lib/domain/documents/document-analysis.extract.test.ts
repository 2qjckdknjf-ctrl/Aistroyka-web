import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import {
  classifyDocumentFile,
  extractDocxText,
  extractDocumentFileText,
  extractPdfText,
} from "./document-analysis.extract";

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function storedZip(entryName: string, content: string): Uint8Array {
  const name = Buffer.from(entryName, "utf8");
  const data = Buffer.from(content, "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0, 6);
  header.writeUInt16LE(0, 8);
  header.writeUInt32LE(crc32(data), 14);
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(0, 28);
  return Buffer.concat([header, name, data]);
}

describe("document analysis extraction", () => {
  it("classifies common upload types", () => {
    expect(classifyDocumentFile("a/b/plan.pdf")).toBe("pdf");
    expect(classifyDocumentFile("site.PNG")).toBe("image");
    expect(classifyDocumentFile("notes.docx")).toBe("docx");
    expect(classifyDocumentFile("sheet.xlsx")).toBe("unsupported");
  });

  it("reads uncompressed PDF literals", () => {
    const pdf = Buffer.from("%PDF-1.1\nBT (Kitchen tiling) Tj ET\n%%EOF\n", "latin1");
    expect(extractPdfText(pdf)).toContain("Kitchen tiling");
  });

  it("reads Flate-compressed PDF streams", () => {
    const inner = "BT (Bathroom plumbing) Tj ET";
    const compressed = deflateSync(Buffer.from(inner, "latin1"));
    const pdf = Buffer.concat([
      Buffer.from("%PDF-1.1\nstream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\n%%EOF\n", "latin1"),
    ]);
    expect(extractPdfText(pdf)).toContain("Bathroom plumbing");
  });

  it("returns empty text for unreadable PDF bytes", () => {
    expect(extractPdfText(Buffer.from("%PDF-1.1\nstream\nxxxx\nendstream\n", "latin1"))).toBe("");
  });

  it("reads DOCX document.xml text", () => {
    const zip = storedZip(
      "word/document.xml",
      "<w:document><w:p><w:t>Hallway plaster</w:t></w:p></w:document>"
    );
    expect(extractDocxText(zip)).toContain("Hallway plaster");
  });

  it("marks unsupported office sheets as unreadable file content", () => {
    const result = extractDocumentFileText("unsupported", Buffer.from("PK"));
    expect(result.fileReadable).toBe(false);
    expect(result.text).toBe("");
  });
});

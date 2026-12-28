import { describe, expect, it } from "vitest";
import mammoth from "mammoth";
import { strToU8, zipSync } from "fflate";

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** A one-paragraph .docx carrying its own mammoth style map, which mammoth reads by default. */
function docxWithStyleMap(styleMap: string): Uint8Array {
  return zipSync({
    "[Content_Types].xml": strToU8(`${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`),
    "_rels/.rels": strToU8(`${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/document.xml": strToU8(`${HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Hello</w:t></w:r></w:p></w:body></w:document>`),
    "mammoth/style-map": strToU8(styleMap),
  });
}

describe("Word to PDF with an untrusted .docx", () => {
  // GHSA-fp33-4hh4-xjj5: the old tokenizer took exponential time on an unterminated
  // string of escapes. 26 escapes is about a second there, and a few ms once fixed.
  it("reads a malformed embedded style map without stalling", async () => {
    const bytes = docxWithStyleMap("p[style-name='" + "\\a".repeat(26));
    const started = performance.now();
    const { value } = await mammoth.convertToHtml({ arrayBuffer: bytes.slice().buffer, buffer: Buffer.from(bytes) } as Parameters<typeof mammoth.convertToHtml>[0]);
    expect(value).toBe("<p>Hello</p>");
    expect(performance.now() - started).toBeLessThan(400);
  });
});

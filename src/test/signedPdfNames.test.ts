import { describe, it, expect, vi, afterEach } from "vitest";
import { PDFDocument, PDFPage } from "pdf-lib";
import { generateCertifiedPdf } from "../utils/pdfGenerator";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

async function generate(name: string, logs: unknown[] = []) {
  const source = await PDFDocument.create();
  source.addPage([612, 792]);
  const bytes = await source.save();
  const drawn: string[] = [];
  const original = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, "drawText").mockImplementation(function (this: PDFPage, text, options) {
    drawn.push(text);
    return original.call(this, text, options);
  });
  const now = "2026-12-27T10:00:00Z";
  await generateCertifiedPdf(
    bytes.buffer as ArrayBuffer,
    { id: "doc-1", title: "Lease", status: "completed", created_at: now, updated_at: now },
    [{ id: "signer-1", name, email: "sam@example.com", order_num: 1, status: "signed", signed_at: now }],
    [{ id: "f1", field_type: "name", signatory_id: "signer-1", x_position: 100, y_position: 100, width: 150, height: 36 }],
    logs as never[],
  );
  return drawn;
}

describe("names on the signed PDF", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps punctuation the PDF fonts support", async () => {
    expect(await generate("Sam O’Brien")).toContain("Sam O’Brien");
  });

  it("draws names in other scripts as images instead of question marks", async () => {
    const rendered: string[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: () => ({ width: 200, actualBoundingBoxAscent: 30, actualBoundingBoxDescent: 10 }),
      fillText: (text: string) => rendered.push(text),
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(PNG);
    const images = vi.spyOn(PDFPage.prototype, "drawImage");

    const drawn = await generate("தமிழ் செல்வன்");
    expect(rendered).toContain("தமிழ் செல்வன்");
    expect(images).toHaveBeenCalledTimes(rendered.length);
    expect(drawn.join("\n")).not.toContain("?");
  });

  it("names the signer in the audit trail instead of System", async () => {
    const event = (action: string, details: string) => ({ id: action, document_id: "doc-1", action, details, created_at: "2026-12-27T10:00:00Z" });
    const drawn = await generate("Sam Signer", [event("signed", "Sam Signer (sam@example.com) signed the document."), event("opened", "Document opened by owner (olive@example.com)")]);
    expect(drawn).toContain("Sam Signer");
    expect(drawn).toContain("olive@example.com");
    expect(drawn).not.toContain("System");
  });
});

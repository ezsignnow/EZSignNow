import { describe, it, expect, vi, afterEach } from "vitest";
import { PDFDocument, PDFPage, StandardFonts, type PDFPageDrawTextOptions } from "pdf-lib";
import { encodeSignerData } from "../lib/signing/workflow";
import { generateCertifiedPdf } from "../utils/pdfGenerator";

const FIELD = { id: "f1", field_type: "text", signatory_id: "signer-1", x_position: 100, y_position: 100, width: 140, height: 36 };
// A US Letter page is shown on the 600 x 780 canvas at this scale.
const SCALE = Math.max(612 / 600, 792 / 780);

/** What the signed PDF draws for the field's answer. */
async function drawAnswer(answer: string, field = FIELD) {
  const source = await PDFDocument.create();
  source.addPage([612, 792]);
  const calls: Array<{ text: string; options: PDFPageDrawTextOptions }> = [];
  const original = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, "drawText").mockImplementation(function (this: PDFPage, text, options) {
    calls.push({ text, options: options! });
    return original.call(this, text, options);
  });
  const now = "2027-01-01T10:00:00Z";
  await generateCertifiedPdf(
    (await source.save()).buffer as ArrayBuffer,
    { id: "doc-1", title: "Lease", status: "completed", created_at: now, updated_at: now },
    [{ id: "signer-1", name: "Sam", email: "sam@example.com", order_num: 1, status: "signed", signed_at: now, signature_data: encodeSignerData({ values: { f1: answer } }) }],
    [field],
    [],
  );
  const { text, options } = calls[0]; // the page's own fields come before the certificate
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  const lines = text.split("\n");
  return { lines, size: options.size!, y: options.y!, width: Math.max(...lines.map((l) => font.widthOfTextAtSize(l, options.size!))), height: options.size! + (lines.length - 1) * (options.lineHeight ?? 0) };
}

describe("answers on the signed PDF", () => {
  afterEach(() => vi.restoreAllMocks());

  it("leaves a short answer as it was", async () => {
    const drawn = await drawAnswer("Springfield");
    expect(drawn.lines).toEqual(["Springfield"]);
    expect(drawn.size).toBeCloseTo(10 * SCALE);
    expect(drawn.y).toBeCloseTo((792 + 780 * SCALE) / 2 - 100 * SCALE - 36 * SCALE + (36 / 2 - 4) * SCALE);
  });

  it.each([
    ["an address", "12 Long Meadow Avenue, Apartment 14, Springfield, Illinois 62704"],
    ["one long word", "averylongaddress.with.many.parts@a-rather-long-company-name.example.com"],
  ])("keeps %s inside its field", async (_name, answer) => {
    const drawn = await drawAnswer(answer);
    expect(drawn.width).toBeLessThanOrEqual(FIELD.width * SCALE);
    expect(drawn.height).toBeLessThanOrEqual(FIELD.height * SCALE);
    expect(drawn.lines.join("").replace(/\s/g, "")).toBe(answer.replace(/\s/g, ""));
  });

  it("never cuts off an answer that can't fit", async () => {
    const answer = "word ".repeat(100).trim();
    const drawn = await drawAnswer(answer);
    expect(drawn.lines.join(" ")).toBe(answer);
    expect(drawn.width).toBeLessThanOrEqual(FIELD.width * SCALE);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument, PDFPage, StandardFonts } from "pdf-lib";
import { generateCertifiedPdf } from "../utils/pdfGenerator";

// A 1x1 image: square, so stretching it over a wide field is easy to see.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

async function generate(title: string) {
  const source = await PDFDocument.create();
  source.addPage([612, 792]);
  const bytes = await source.save();
  const texts: Array<{ text: string; x: number; y: number; size: number }> = [];
  const drawText = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, "drawText").mockImplementation(function (this: PDFPage, text, options) {
    texts.push({ text, x: options?.x ?? 0, y: options?.y ?? 0, size: options?.size ?? 0 });
    return drawText.call(this, text, options);
  });
  const images = vi.spyOn(PDFPage.prototype, "drawImage");
  const now = "2026-12-31T10:00:00Z";
  await generateCertifiedPdf(
    bytes.buffer as ArrayBuffer,
    { id: "doc-1", title, status: "completed", created_at: now, updated_at: now },
    [{ id: "signer-1", name: "Sam", email: "sam@example.com", order_num: 1, status: "signed", signed_at: now, signature_data: PNG }],
    [{ id: "f1", field_type: "signature", signatory_id: "signer-1", x_position: 100, y_position: 100, width: 140, height: 36 }],
    [],
  );
  return { texts, images: images.mock.calls.map(([, options]) => options!) };
}

describe("signed PDF layout", () => {
  afterEach(() => vi.restoreAllMocks());

  it("doesn't stretch signatures", async () => {
    const { images } = await generate("Lease");
    expect(images[0].width).toBeCloseTo(images[0].height!);
  });

  it.each([
    "Master Services Agreement between Northwind Traders and Contoso Limited 2026 renewal",
    "x".repeat(400),
  ])("keeps a long title clear of the dates: %.20s", async (title) => {
    const { texts } = await generate(title);
    const label = texts.find((t) => t.text === "DOCUMENT TITLE")!;
    const dates = texts.find((t) => t.text === "CREATED ON")!;
    const nextLabel = texts.find((t) => t.text === "DOCUMENT ID")!;
    const lines = texts.filter((t) => t.x === label.x && t.y < label.y && t.y > nextLabel.y && t.text);
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l.x + font.widthOfTextAtSize(l.text, l.size)).toBeLessThan(dates.x);
    if (title.includes(" ")) expect(lines.map((l) => l.text).join(" ")).toBe(title);
  });

  it("keeps a short title on one line", async () => {
    expect((await generate("Lease")).texts.map((t) => t.text)).toContain("Lease");
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { placeField } from "@/utils/pdfCanvasLayout";
import { generateCertifiedPdf } from "@/utils/pdfGenerator";
import { pdfjsLib } from "@/lib/pdfjs";
import { encodeSignerData } from "@/lib/signing/workflow";
import { usePdfjsWorker } from "./pdftools/helpers";

beforeAll(usePdfjsWorker);

const field = { x: 60, y: 300, width: 140, height: 36 };

/**
 * Where a canvas pixel should be on the page, worked out the way the browser
 * does it: PDF.js rotates the page, then object-contain centres it in 600x780.
 */
function shownOnCanvas(x: number, y: number, page: { width: number; height: number; rotation: number }) {
  const { width: w, height: h, rotation } = page;
  const [px, py, sw, sh] =
    rotation === 90 ? [y, x, h, w]
    : rotation === 180 ? [w - x, y, w, h]
    : rotation === 270 ? [h - y, w - x, h, w]
    : [x, h - y, w, h];
  const fit = Math.min(600 / sw, 780 / sh);
  return { x: px * fit + (600 - sw * fit) / 2, y: py * fit + (780 - sh * fit) / 2 };
}

describe("signature placement on the signed PDF", () => {
  const pages = [
    { name: "US Letter", width: 612, height: 792, rotation: 0 },
    { name: "A4", width: 595.28, height: 841.89, rotation: 0 },
    { name: "landscape", width: 792, height: 612, rotation: 0 },
    { name: "rotated 90", width: 792, height: 612, rotation: 90 },
    { name: "rotated 180", width: 612, height: 792, rotation: 180 },
    { name: "rotated 270", width: 792, height: 612, rotation: 270 },
  ];

  it.each(pages)("puts a field where the signer saw it: $name", (page) => {
    const placed = placeField(field, { x: 0, y: 0, ...page });
    const corner = (right: number, up: number) => {
      const p = placed.at(right, up);
      return shownOnCanvas(p.x, p.y, page);
    };
    const bottomLeft = corner(0, 0);
    expect(bottomLeft.x).toBeCloseTo(field.x, 3);
    expect(bottomLeft.y).toBeCloseTo(field.y + field.height, 3);
    const topRight = corner(placed.width, placed.height);
    expect(topRight.x).toBeCloseTo(field.x + field.width, 3);
    expect(topRight.y).toBeCloseTo(field.y, 3);
  });

  it("allows for a crop box that doesn't start at 0,0", () => {
    const plain = placeField(field, { x: 0, y: 0, width: 612, height: 792, rotation: 0 }).at(0, 0);
    const cropped = placeField(field, { x: 30, y: 50, width: 612, height: 792, rotation: 0 }).at(0, 0);
    expect(cropped.x - plain.x).toBeCloseTo(30);
    expect(cropped.y - plain.y).toBeCloseTo(50);
  });

  it("keeps a field dropped on the blank band above a landscape page on the page", () => {
    const placed = placeField({ ...field, y: 10 }, { x: 0, y: 0, width: 792, height: 612, rotation: 0 });
    expect(placed.at(0, placed.height).y).toBeCloseTo(612);
  });

  it.each(pages)("writes the signer's text at that spot in the file: $name", async (page) => {
    const source = await PDFDocument.create();
    source.addPage([page.width, page.height]).setRotation(degrees(page.rotation));
    const signer = {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Sam Signer",
      email: "sam@example.com",
      order_num: 1,
      status: "signed",
      signed_at: "2026-12-26T10:00:00Z",
      signature_data: encodeSignerData({ values: { f1: "PLACED" } }),
    };
    const bytes = await generateCertifiedPdf(
      new Uint8Array(await source.save()).buffer,
      { id: "22222222-2222-4222-8222-222222222222", title: "T", status: "completed", created_at: signer.signed_at, updated_at: signer.signed_at },
      [signer],
      [{ id: "f1", signatory_id: signer.id, field_type: "text", x_position: field.x, y_position: field.y, width: field.width, height: field.height }],
      [],
    );

    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    const first = await pdf.getPage(1);
    const item = (await first.getTextContent()).items.find((i) => "str" in i && i.str === "PLACED") as { transform: number[] };
    const seen = shownOnCanvas(item.transform[4], item.transform[5], page);
    expect(seen.x).toBeCloseTo(field.x + 6, 1);
    expect(seen.y).toBeGreaterThan(field.y);
    expect(seen.y).toBeLessThan(field.y + field.height);
    // Upright and reading left to right for whoever opens the file.
    const [a, b, c, d] = first.getViewport({ scale: 1 }).transform;
    const [ta, tb] = item.transform;
    expect(a * ta + c * tb).toBeGreaterThan(0);
    expect(b * ta + d * tb).toBeCloseTo(0, 3);
  });
});

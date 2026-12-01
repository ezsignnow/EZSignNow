// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { usePdfjsWorker } from "./helpers";

// getExistingFields maps form-field rectangles from PDF space to screen space.
// It used PageViewport.convertToViewportRectangle, which PDF.js 6 removed.
describe("getExistingFields", () => {
  beforeAll(usePdfjsWorker);

  it("returns existing form fields with their on-screen rectangle", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    doc.getForm().createTextField("full_name").addToPage(page, { x: 50, y: 600, width: 200, height: 24 });
    const bytes = await doc.save();

    const { openPdfJs } = await import("@/lib/pdfjs");
    const { getExistingFields } = await import("@/components/editor/pdfSource");
    const pdf = await openPdfJs(bytes);
    const fields = await getExistingFields(pdf);

    expect(fields).toHaveLength(1);
    expect(fields[0].name).toBe("full_name");
    expect(fields[0].pageIndex).toBe(0);
    // PDF y=600..624 on a 792pt page is y=168..192 from the top at scale 1
    // (pdf-lib pads the widget by its border, so allow a point or two).
    expect(Math.abs(fields[0].rect.x - 50)).toBeLessThanOrEqual(2);
    expect(Math.abs(fields[0].rect.y - 168)).toBeLessThanOrEqual(2);
    expect(Math.abs(fields[0].rect.w - 200)).toBeLessThanOrEqual(2);
    expect(Math.abs(fields[0].rect.h - 24)).toBeLessThanOrEqual(2);
  });
});

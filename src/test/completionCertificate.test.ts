import { afterEach, describe, it, expect, vi } from "vitest";
import { PDFDocument, PDFPage } from "pdf-lib";
import { generateCertifiedPdf } from "@/utils/pdfGenerator";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute)).toISOString();
const signer = (n: number) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  name: `Person ${n}`,
  email: `p${n}@example.com`,
  order_num: 1,
  status: "signed",
  signed_at: at(n),
});
const event = (action: string, minute: number) => ({ id: `${action}-${minute}`, document_id: "d", action, details: "", created_at: at(minute) });

/** Generates the certificate and records every piece of text with where it was drawn. */
async function certificate(signers: any[], logs: any[]) {
  const original = await PDFDocument.create();
  original.addPage([612, 792]);
  const drawn: { text: string; y: number }[] = [];
  const realDrawText = PDFPage.prototype.drawText;
  vi.spyOn(PDFPage.prototype, "drawText").mockImplementation(function (this: PDFPage, text, options) {
    drawn.push({ text, y: options?.y ?? 0 });
    return realDrawText.call(this, text, options);
  });
  const bytes = await generateCertifiedPdf(
    (await original.save()).buffer as ArrayBuffer,
    { id: "11111111-1111-4111-8111-111111111111", title: "Lease", status: "completed", created_at: at(0), updated_at: at(59) },
    signers,
    [],
    logs,
  );
  return { drawn, pages: (await PDFDocument.load(bytes)).getPageCount() };
}

describe("completion certificate", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists every audit event, including signatures that come after many views", async () => {
    const logs = [...Array.from({ length: 40 }, (_, i) => event("opened", i)), event("signed", 41), event("completed", 42)];
    const { drawn } = await certificate([signer(1)], logs);
    expect(drawn.filter((d) => d.text === "Opened")).toHaveLength(40);
    expect(drawn.some((d) => d.text === "Signed")).toBe(true);
    expect(drawn.some((d) => d.text === "Completed")).toBe(true);
  });

  it("keeps all 25 signers above the footer, on as many pages as they need", async () => {
    const { drawn, pages } = await certificate(Array.from({ length: 25 }, (_, i) => signer(i + 1)), []);
    const names = drawn.filter((d) => /^Signer \d+:/.test(d.text));
    expect(names).toHaveLength(25);
    expect(Math.min(...names.map((d) => d.y))).toBeGreaterThan(85);
    expect(pages).toBeGreaterThan(2);
  });

  it("still fits a short document's certificate on one page", async () => {
    const { pages } = await certificate([signer(1), signer(2)], [event("opened", 1), event("signed", 2), event("signed", 3)]);
    expect(pages).toBe(2);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { htmlToTextPdf } from "@/lib/pdftools/htmlLayout";
import { textOf, usePdfjsWorker } from "./helpers";

beforeAll(usePdfjsWorker);

const opts = { pageWidth: 595.28, pageHeight: 841.89, margin: 54, family: "Times" as const, fontSize: 11 };

/** The text of each line on page 1, top to bottom, left to right. */
async function lines(html: string): Promise<string[]> {
  const { pdfjsFor } = await import("@/lib/pdftools/tools/render");
  const page = await (await pdfjsFor(new Uint8Array(await htmlToTextPdf(html, opts)))).getPage(1);
  const byY = new Map<number, string>();
  for (const i of (await page.getTextContent()).items) {
    if (!("str" in i) || !i.str.trim()) continue;
    const y = Math.round(i.transform[5]);
    byY.set(y, `${byY.get(y) ?? ""} ${i.str.trim()}`);
  }
  return [...byY.entries()].sort((a, b) => b[0] - a[0]).map(([, t]) => t.trim());
}

describe("table cells with several paragraphs", () => {
  // Word files reach this layout as HTML, with one <p> per paragraph in a cell.
  it("puts each paragraph on its own line", async () => {
    expect(await lines("<table><tr><td><p>12 High Street</p><p>Chennai</p><p>600001</p></td></tr></table>")).toEqual(["12 High Street", "Chennai", "600001"]);
  });
  it("keeps list items apart, with their bullets and numbers", async () => {
    expect(await lines("<table><tr><td><p>Bring:</p><ul><li>Passport</li><li>Visa</li></ul><ol><li>Sign</li><li>Return</li></ol></td></tr></table>")).toEqual(["Bring:", "• Passport", "• Visa", "1. Sign", "2. Return"]);
  });
  it("starts a new line for text that follows a block, without doubling line breaks", async () => {
    expect(await lines("<table><tr><td><div>Total</div>due <b>now</b><br><div>Thanks</div></td></tr></table>")).toEqual(["Total", "due now", "Thanks"]);
  });
  it("leaves ordinary paragraphs as they were", async () => {
    const [text] = await textOf(await htmlToTextPdf("<h1>Title</h1><p>Hello <b>bold</b> world</p>", opts));
    expect(text.replace(/\s+/g, " ")).toContain("Hello bold world");
  });
});

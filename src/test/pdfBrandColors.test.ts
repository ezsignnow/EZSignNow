import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PDF_BRAND_HEX, hexToRgb01 } from "@/utils/pdfGenerator";

const tailwind = readFileSync(resolve(__dirname, "../../tailwind.config.ts"), "utf8");
const generator = readFileSync(resolve(__dirname, "../utils/pdfGenerator.ts"), "utf8");

describe("signed PDF and certificate colours", () => {
  it("uses colours from the site's Tailwind blue scale", () => {
    const blueLine = tailwind.split("\n").find((l) => /^\s*blue:\s*\{/.test(l)) ?? "";
    for (const hex of Object.values(PDF_BRAND_HEX)) {
      expect(blueLine.toLowerCase()).toContain(`'${hex}'`);
    }
  });

  it("has no leftover green brand colours from the old theme", () => {
    // #5ba114, #172d07, #477c13, #f4fbec and #3a6215 as pdf-lib rgb() values
    for (const old of ["0.357, 0.631, 0.078", "0.09, 0.176, 0.027", "0.278, 0.486, 0.075", "0.957, 0.984, 0.925", "0.227, 0.384, 0.082"]) {
      expect(generator).not.toContain(`rgb(${old})`);
    }
  });

  it("converts hex to pdf-lib's 0..1 channels", () => {
    expect(hexToRgb01("#0040ff")).toEqual([0, 64 / 255, 1]);
  });
});

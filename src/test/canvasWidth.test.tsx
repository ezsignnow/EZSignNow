import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { CANVAS_PAGE_WIDTH } from "@/utils/pdfCanvasLayout";

vi.mock("@/lib/pdfjs", () => {
  const page = {
    getViewport: () => ({ width: 1224, height: 1584 }),
    render: () => ({ promise: Promise.resolve() }),
  };
  const lib = { getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => page }) }) };
  return { ...lib, default: lib, pdfjsLib: lib };
});

import { DocumentCanvas } from "@/components/documents/DocumentCanvas";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Field positions are pixels on a page exactly CANVAS_PAGE_WIDTH wide. If the
// page shrinks to fit a phone or tablet, every field sits over the wrong spot.
it("never lets the page shrink under its fields on a narrow screen", async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
  render(<DocumentCanvas fields={[]} onFieldsChange={() => undefined} signatories={[]} selectedSignatory={null} fileUrl="blob:x" />);

  const canvas = (await screen.findByAltText("Page 1")).parentElement!;
  expect(canvas.className).toContain(`w-[${CANVAS_PAGE_WIDTH}px]`);
  expect(canvas.classList).toContain("shrink-0");
  // Centred with justify-center, the left edge of a wide page can't be scrolled to.
  expect(canvas.parentElement!.classList).not.toContain("justify-center");
});

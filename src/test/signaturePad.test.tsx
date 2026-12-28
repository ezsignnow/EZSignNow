import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, createEvent } from "@testing-library/react";
import { SignaturePad } from "@/components/signature/SignaturePad";

// The initials pad is a 240px wide canvas shown about 330px wide. Ink has to
// land under the pointer, all the way to the right edge.
describe("SignaturePad", () => {
  const inkAt: Array<[number, number]> = [];

  beforeEach(() => {
    inkAt.length = 0;
    const ctx = new Proxy(
      { arc: (x: number, y: number) => inkAt.push([x, y]) } as Record<string, unknown>,
      { get: (target, key: string) => target[key] ?? (() => undefined), set: () => true },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(
      { left: 100, top: 50, width: 360, height: 165, right: 460, bottom: 215, x: 100, y: 50 } as DOMRect,
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["middle", 100 + 180, 50 + 75, 120, 50],
    ["right edge", 100 + 342, 50 + 75, 228, 50],
  ])("puts ink under the pointer when the pad is shown stretched (%s)", (_name, clientX, clientY, x, y) => {
    render(<SignaturePad width={240} height={110} />);
    const canvas = screen.getByLabelText("Draw your signature");

    for (const [target, event] of [
      [canvas, createEvent.mouseDown(canvas, { clientX, clientY })],
      [document, createEvent.mouseUp(document, { clientX, clientY })],
    ] as const) {
      // signature_pad reads event.which, which jsdom doesn't fill in.
      Object.defineProperty(event, "which", { value: 1 });
      fireEvent(target, event);
    }

    expect(inkAt.length).toBeGreaterThan(0);
    expect(inkAt[0][0]).toBeCloseTo(x);
    expect(inkAt[0][1]).toBeCloseTo(y);
  });
});

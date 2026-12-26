/**
 * Shared layout constants for the document-preparation canvas.
 *
 * DocumentCanvas.tsx renders each PDF page as a fixed-size image stacked
 * vertically (w-[600px] h-[780px], Tailwind `gap-6` between pages). Field
 * x/y coordinates are captured as absolute pixel offsets within that
 * stacked layout, with no explicit page number stored per field.
 *
 * pdfGenerator.ts has to reverse-engineer which page a field belongs to
 * (and its position on that page) from those same absolute coordinates —
 * so it must use the *exact* same page size/gap the canvas actually
 * renders with. These were previously two independently hardcoded magic
 * numbers (canvas used a 24px gap, the generator assumed 16px), which
 * silently misplaced — and on long enough documents, misattributed to
 * the wrong page entirely — any field placed on page 2 or later.
 */
export const CANVAS_PAGE_WIDTH = 600;
export const CANVAS_PAGE_HEIGHT = 780;
export const CANVAS_PAGE_GAP = 24; // Tailwind `gap-6` = 1.5rem = 24px
export const CANVAS_PAGE_STRIDE = CANVAS_PAGE_HEIGHT + CANVAS_PAGE_GAP;

export interface PdfPageBox {
  /** Visible area of the page (its crop box) in PDF points, before rotation. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The page's /Rotate value in degrees. */
  rotation: number;
}

export interface FieldPlacement {
  /** PDF points per canvas pixel. */
  scale: number;
  /** Field size in PDF points, as the reader sees it. */
  width: number;
  height: number;
  /** Angle to draw at so content is upright on the rotated page. */
  angle: number;
  /** PDF position `right` and `up` points from the field's bottom-left corner. */
  at: (right: number, up: number) => { x: number; y: number };
}

/**
 * Maps a field's canvas position on one page to PDF user space.
 *
 * The canvas shows each page the way a reader does (rotated by /Rotate) and
 * fits it inside the 600x780 slot with `object-contain`, so any page that
 * isn't close to US Letter portrait has blank bands beside or above it.
 * Both have to be undone here or the field lands somewhere the signer never
 * saw it. Fields dropped on a blank band are pulled back onto the page.
 */
export function placeField(
  field: { x: number; y: number; width: number; height: number },
  page: PdfPageBox,
): FieldPlacement {
  const angle = ((Math.round(page.rotation / 90) * 90) % 360 + 360) % 360;
  const sideways = angle % 180 !== 0;
  const shownWidth = sideways ? page.height : page.width;
  const shownHeight = sideways ? page.width : page.height;

  const scale = Math.max(shownWidth / CANVAS_PAGE_WIDTH, shownHeight / CANVAS_PAGE_HEIGHT);
  const bandX = (CANVAS_PAGE_WIDTH * scale - shownWidth) / 2;
  const bandY = (CANVAS_PAGE_HEIGHT * scale - shownHeight) / 2;

  const width = field.width * scale;
  const height = field.height * scale;
  const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max));
  const left = clamp(field.x * scale - bandX, shownWidth - width);
  const bottom = shownHeight - height - clamp(field.y * scale - bandY, shownHeight - height);

  const at = (right: number, up: number) => {
    // Distance from the left and bottom edges of the page as shown.
    const h = left + right;
    const v = bottom + up;
    switch (angle) {
      case 90:
        return { x: page.x + page.width - v, y: page.y + h };
      case 180:
        return { x: page.x + page.width - h, y: page.y + page.height - v };
      case 270:
        return { x: page.x + v, y: page.y + page.height - h };
      default:
        return { x: page.x + h, y: page.y + v };
    }
  };

  return { scale, width, height, angle, at };
}

import { degrees, PDFDocument, PDFFont, PDFPage, PDFPageDrawTextOptions } from "pdf-lib";

/** Pixels per PDF point, so text drawn as an image still prints sharply. */
const SCALE = 4;

/** Browsers return an empty image from a canvas that is too wide. This is 2048 points, wider than ordinary pages. */
const MAX_CANVAS_WIDTH = 8192;

function canEncode(font: PDFFont, text: string): boolean {
  try {
    font.encodeText(text);
    return true;
  } catch {
    return false;
  }
}

function cssColor(color: PDFPageDrawTextOptions["color"]): string {
  if (color?.type !== "RGB") return "#000";
  return `rgb(${[color.red, color.green, color.blue].map((c) => Math.round(c * 255)).join(",")})`;
}

/** One line of text as a transparent PNG, or null where there is no canvas. Sizes are in points. */
function renderLine(text: string, font: PDFFont, size: number, color: PDFPageDrawTextOptions["color"]) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const style = `${/Oblique/.test(font.name) ? "italic " : ""}${/Bold/.test(font.name) ? "bold " : ""}`;
  const cssFont = `${style}${size * SCALE}px Helvetica, Arial, sans-serif`;
  ctx.font = cssFont;
  const box = ctx.measureText(text);
  const ascent = Math.ceil(Math.max(box.actualBoundingBoxAscent, size * SCALE));
  const descent = Math.ceil(Math.max(box.actualBoundingBoxDescent, size * SCALE * 0.3));
  canvas.width = Math.min(MAX_CANVAS_WIDTH, Math.max(1, Math.ceil(box.width)));
  canvas.height = ascent + descent;
  // Resizing a canvas resets it.
  ctx.font = cssFont;
  ctx.fillStyle = cssColor(color);
  ctx.fillText(text, 0, ascent);
  return { png: canvas.toDataURL("image/png"), width: canvas.width / SCALE, height: canvas.height / SCALE, descent: descent / SCALE };
}

/**
 * pdf-lib's standard fonts only cover Western European letters and throw on
 * anything else. This makes drawText on every page of the document, including
 * pages added later, draw such lines (Hindi, Tamil, Polish, ...) with the
 * browser's own fonts, as an image. Call the returned function before saving.
 */
export function supportAnyScript(pdfDoc: PDFDocument): () => Promise<void> {
  const pending: Array<() => Promise<void>> = [];

  const wrap = (page: PDFPage): PDFPage => {
    const drawText = page.drawText.bind(page);
    page.drawText = (text, options = {}) => {
      const { font, size = 12, x = 0, y = 0, color, rotate } = options;
      if (!font || text.split("\n").every((line) => canEncode(font, line))) return drawText(text, options);

      const angle = rotate ? (rotate.type === "degrees" ? (rotate.angle * Math.PI) / 180 : rotate.angle) : 0;
      const below = (distance: number) => ({ x: x + distance * Math.sin(angle), y: y - distance * Math.cos(angle) });

      text.split("\n").forEach((line, i) => {
        const drop = i * (options.lineHeight ?? size * 1.2);
        const image = canEncode(font, line) ? null : renderLine(line, font, size, color);
        if (!image) {
          const plain = [...line].map((ch) => (canEncode(font, ch) ? ch : "?")).join("");
          drawText(plain, { ...options, ...below(drop) });
          return;
        }
        pending.push(async () => {
          const png = await pdfDoc.embedPng(image.png);
          page.drawImage(png, {
            ...below(drop + image.descent),
            width: image.width,
            height: image.height,
            rotate: degrees((angle * 180) / Math.PI),
          });
        });
      });
    };
    return page;
  };

  pdfDoc.getPages().forEach(wrap);
  const addPage = pdfDoc.addPage.bind(pdfDoc);
  pdfDoc.addPage = (page) => wrap(addPage(page));

  return async () => {
    for (const draw of pending) await draw();
  };
}

import type { PDFFont } from "pdf-lib";

const LINE_HEIGHT = 1.2;

/** Width of text in points, estimated for letters the PDF font doesn't have. */
function widthOf(font: PDFFont, text: string, size: number): number {
  try {
    return font.widthOfTextAtSize(text, size);
  } catch {
    return [...text].reduce((sum, ch) => {
      try {
        return sum + font.widthOfTextAtSize(ch, size);
      } catch {
        return sum + size * (ch >= "\u2E80" ? 1 : 0.7); // Chinese, Japanese and Korean letters are wider
      }
    }, 0);
  }
}

/** Splits text into lines no wider than `width`. Null if a word is too wide and may not be split. */
function wrap(font: PDFFont, text: string, size: number, width: number, splitWords: boolean): string[] | null {
  const fits = (s: string) => widthOf(font, s, size) <= width;
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (fits(line ? `${line} ${word}` : word)) {
        line = line ? `${line} ${word}` : word;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      if (fits(word)) continue;
      if (!splitWords) return null;
      line = "";
      for (const letter of word.match(/.\p{M}*/gsu) ?? []) {
        if (line && !fits(line + letter)) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Fits an answer in its field on the signed PDF: first on more lines, then in
 * smaller letters. Nothing is ever cut off, so an answer that is too long even
 * in the smallest letters continues below its field.
 */
export function fitText(font: PDFFont, text: string, width: number, height: number, size: number) {
  const smallest = size * 0.4;
  for (const splitWords of [false, true]) {
    // Prefer smaller letters to splitting a word, as long as they're easy to read.
    const end = splitWords ? smallest : size * 0.7;
    for (let s = size; s >= end - 0.001; s -= size * 0.05) {
      const lines = wrap(font, text, s, width, splitWords);
      if (lines && lines.length * s * LINE_HEIGHT <= Math.max(height, s * LINE_HEIGHT)) {
        return { lines, size: s, lineHeight: s * LINE_HEIGHT };
      }
    }
  }
  return { lines: wrap(font, text, smallest, width, true)!, size: smallest, lineHeight: smallest * LINE_HEIGHT };
}

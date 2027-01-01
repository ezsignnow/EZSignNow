import { PDFDocument, type LoadOptions } from "pdf-lib";

/** An encrypted PDF always names its encryption settings in plain text. */
function isEncrypted(bytes: Uint8Array): boolean {
  return new TextDecoder("latin1").decode(bytes).includes("/Encrypt");
}

async function withoutProtection(bytes: Uint8Array): Promise<Uint8Array> {
  const { unlock } = await import("@/lib/pdftools/tools/security");
  const [file] = await unlock([{ id: "document", name: "document.pdf", type: "application/pdf", bytes }], { password: "" }, { progress: () => {} });
  return file.bytes;
}

/**
 * Opens a PDF for editing. Many PDFs open without a password but are encrypted
 * to restrict printing or editing; pdf-lib refuses those, so decrypt them first.
 */
export async function openPdf(data: ArrayBuffer | Uint8Array, options?: LoadOptions): Promise<PDFDocument> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  try {
    return await PDFDocument.load(bytes, options);
  } catch (err) {
    if (!isEncrypted(bytes)) throw err;
    return PDFDocument.load(await withoutProtection(bytes), options);
  }
}

/** True for a protected PDF that can't be opened without its password. */
export async function needsPassword(bytes: Uint8Array): Promise<boolean> {
  if (!isEncrypted(bytes)) return false;
  try {
    await openPdf(bytes);
    return false;
  } catch {
    return true;
  }
}

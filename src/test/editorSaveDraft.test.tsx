import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PdfEditor from "../pages/PdfEditor";

const db = vi.hoisted(() => ({ status: "draft", updated: false, uploaded: [] as string[], removed: [] as string[] }));
const OLD = "u1/100.pdf";

vi.mock("@/integrations/supabase/client", () => {
  const row = { id: "doc-1", title: "Lease", file_name: "lease.pdf", file_url: `https://x.supabase.co/storage/v1/object/public/documents/u1/100.pdf`, status: "draft" };
  const from = () => {
    let updating = false;
    const filters: Record<string, string> = {};
    const q: any = {
      select: () => q,
      eq: (k: string, v: string) => ((filters[k] = v), q),
      single: async () => ({ data: row, error: null }),
      update: () => ((updating = true), q),
      then: (resolve: (r: unknown) => unknown) => {
        const hit = !filters.status || filters.status === db.status;
        if (updating && hit) db.updated = true;
        return resolve({ data: hit ? [{ id: row.id }] : [], error: null });
      },
    };
    return q;
  };
  const bucket = {
    download: async () => ({ data: { arrayBuffer: async () => new ArrayBuffer(8) }, error: null }),
    upload: async (path: string) => (db.uploaded.push(path), { error: null }),
    remove: async (paths: string[]) => (db.removed.push(...paths), { error: null }),
    getPublicUrl: (path: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/documents/${path}` } }),
  };
  return { supabase: { from, storage: { from: () => bucket } } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user }) };
});
vi.mock("@/components/editor/pdfSource", async (original) => ({
  ...(await original<object>()),
  loadPdf: async () => ({ doc: { numPages: 0 }, pages: [{ id: "p1", sourceIndex: null, width: 612, height: 792, rotation: 0 }] }),
  getExistingFields: async () => [],
}));
vi.mock("@/components/editor/exportPdf", async (original) => ({
  ...(await original<object>()),
  exportPdf: async () => ({ bytes: new Uint8Array(4), replacedCharacters: 0 }),
}));

async function saveDraft() {
  render(
    <MemoryRouter initialEntries={["/document/doc-1/edit"]}>
      <Routes>
        <Route path="/document/:id/edit" element={<PdfEditor />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.keyDown(await screen.findByRole("button", { name: /apply changes/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /save to my documents/i }));
  await waitFor(() => expect(db.removed).toHaveLength(1));
}

describe("saving an edited draft", () => {
  beforeEach(() => Object.assign(db, { status: "draft", updated: false, uploaded: [], removed: [] }));

  it("deletes the PDF it replaces", async () => {
    await saveDraft();
    expect(db.updated).toBe(true);
    expect(db.removed).toEqual([OLD]);
  });

  it("leaves the PDF alone when the document was sent from another tab", async () => {
    db.status = "pending";
    await saveDraft();
    expect(db.updated).toBe(false);
    expect(db.removed).toEqual(db.uploaded);
  });
});

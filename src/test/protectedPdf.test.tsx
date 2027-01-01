import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { protect } from "@/lib/pdftools/tools/security";
import { exportPdf } from "@/components/editor/exportPdf";
import { generateCertifiedPdf } from "@/utils/pdfGenerator";
import { DocumentUpload } from "../components/documents/DocumentUpload";
import { asFile, ctx, makePdf, textOf, usePdfjsWorker } from "./pdftools/helpers";

const seen = vi.hoisted(() => ({ uploads: 0, toasts: [] as string[] }));

vi.mock("@/integrations/supabase/client", () => {
  const q: Record<string, unknown> = {
    select: () => q,
    eq: () => q,
    insert: () => q,
    single: async () => ({ data: { id: "doc-1" }, error: null }),
    then: (resolve: (r: unknown) => unknown) => resolve({ data: [], count: 0, error: null }),
  };
  const bucket = {
    upload: async () => {
      seen.uploads++;
      return { error: null };
    },
    getPublicUrl: () => ({ data: { publicUrl: "https://x.supabase.co/storage/v1/object/public/documents/u1/1.pdf" } }),
  };
  return { supabase: { from: () => q, storage: { from: () => bucket } } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user }) };
});
vi.mock("@/hooks/use-toast", () => {
  const toast = (t: { title: string }) => seen.toasts.push(t.title);
  return { useToast: () => ({ toast }) };
});
vi.mock("@/utils/auditLogger", () => ({ logDocumentEvent: async () => undefined }));

/** Opens without a password, but only the owner may edit it. */
const ownerOnly = async () => (await protect([asFile("lease.pdf", await makePdf([["Lease agreement"]]))], { ownerPassword: "owner" }, ctx))[0].bytes;
const locked = async () => (await protect([asFile("lease.pdf", await makePdf([["Lease agreement"]]))], { userPassword: "secret" }, ctx))[0].bytes;

describe("protected PDFs", () => {
  beforeAll(usePdfjsWorker);
  beforeEach(() => {
    seen.uploads = 0;
    seen.toasts = [];
  });

  it("makes the signed PDF from one that opens without a password", async () => {
    const now = "2027-01-01T10:00:00Z";
    const signed = await generateCertifiedPdf(
      (await ownerOnly()).slice().buffer as ArrayBuffer,
      { id: "doc-1", title: "Lease", status: "completed", created_at: now, updated_at: now },
      [{ id: "signer-1", name: "Sam", email: "sam@example.com", order_num: 1, status: "signed", signed_at: now }],
      [{ id: "f1", field_type: "name", signatory_id: "signer-1", x_position: 100, y_position: 300, width: 150, height: 36 }],
      [],
    );
    expect((await textOf(signed))[0]).toMatch(/Lease agreement[\s\S]*Sam/);
  });

  it("keeps the page content when the editor saves one", async () => {
    const { bytes } = await exportPdf(await ownerOnly(), {
      pages: [{ id: "p1", sourceIndex: 0, width: 595, height: 842, rotation: 0, baseRotation: 0, transform: [1, 0, 0, -1, 0, 842] }],
      objects: [],
      existingFieldEdits: [],
      attachments: [],
      fieldValues: {},
    } as never);
    expect((await textOf(bytes))[0]).toContain("Lease agreement");
  });

  it.each([
    ["refuses a PDF that needs a password", locked, 0],
    ["accepts a PDF that opens without one", ownerOnly, 1],
    ["accepts an ordinary PDF", () => makePdf([["Lease agreement"]]), 1],
  ])("upload %s", async (_name, make, uploads) => {
    const file = new File([(await make()) as BlobPart], "lease.pdf", { type: "application/pdf" });
    file.arrayBuffer ??= async () => (await make()).slice().buffer as ArrayBuffer;
    const { container } = render(
      <MemoryRouter>
        <DocumentUpload />
      </MemoryRouter>,
    );
    const input = await waitFor(() => {
      const el = container.querySelector('input[accept=".pdf"]');
      expect(el).not.toBeNull();
      return el!;
    });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(await screen.findByRole("button", { name: /prepare document/i }));
    await waitFor(() => expect(seen.toasts).toContain(uploads ? "Document uploaded!" : "This PDF needs a password to open"));
    expect(seen.uploads).toBe(uploads);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PrepareDocument from "../pages/PrepareDocument";

const db = vi.hoisted(() => ({ status: "draft", deletes: [] as string[] }));
const toast = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const doc = () => ({ id: "doc-1", owner_id: "u1", title: "Lease", file_url: "", status: db.status });
    const q: any = {
      select: () => q,
      eq: () => q,
      order: () => q,
      insert: () => q,
      delete: () => {
        db.deletes.push(table);
        return q;
      },
      single: async () => ({ data: doc(), error: null }),
      then: (resolve: (r: unknown) => unknown) => resolve({ data: [], error: null }),
    };
    return q;
  };
  return { supabase: { from } };
});

vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com", user_metadata: {} };
  return { useAuth: () => ({ user, loading: false, signOut: vi.fn() }) };
});
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/components/documents/DocumentCanvas", () => ({ DocumentCanvas: () => null }));

function open() {
  render(
    <MemoryRouter initialEntries={["/document/doc-1/prepare"]}>
      <Routes>
        <Route path="/document/:id/prepare" element={<PrepareDocument />} />
        <Route path="/document/:id/view" element={<div>signing page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("preparing a document that was already sent", () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
    db.status = "draft";
    db.deletes = [];
    toast.mockClear();
  });

  it.each(["pending", "completed"])("opens a %s document read-only instead of the prepare page", async (status) => {
    db.status = status;
    open();
    expect(await screen.findByText("signing page")).toBeInTheDocument();
  });

  it("keeps the signers when the document was sent from another tab", async () => {
    open();
    const save = await screen.findByRole("button", { name: /save draft/i });
    db.status = "pending";
    fireEvent.click(save);
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: "This document was already sent" })));
    expect(db.deletes).toEqual([]);
  });

  it("still saves a draft", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: /save draft/i }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: "Changes saved" }));
    expect(db.deletes).toEqual(["signatories", "signature_fields"]);
  });
});

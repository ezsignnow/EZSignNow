import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import PrepareDocument from "../pages/PrepareDocument";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ signers: [] as Row[], fields: [] as Row[], updates: [] as Row[] }));
const toast = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let rows: Row[] = table === "signatories" ? db.signers : table === "signature_fields" ? db.fields : [];
    const q: Record<string, unknown> = {
      select: () => q,
      eq: () => q,
      order: () => q,
      delete: () => q,
      insert: (added: Row[]) => {
        rows = added.map((r, i) => ({ id: `new-${i}`, status: "pending", ...r }));
        return q;
      },
      update: (patch: Row) => {
        db.updates.push(patch);
        return q;
      },
      single: async () => ({ data: { id: "doc-1", owner_id: "u1", title: "Lease", file_url: "", status: "draft" }, error: null }),
      then: (resolve: (r: unknown) => unknown) => resolve({ data: rows, error: null }),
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
vi.mock("@/components/documents/DocumentCanvas", () => ({ DocumentCanvas: () => <div>canvas</div> }));

const setUp = (names: string[]) => {
  db.signers = names.map((name) => ({ id: name, name, email: `${name}@example.com`, order_num: 1, status: "pending" }));
  db.fields = names.map((name) => ({
    id: `f-${name}`, field_type: "signature", signatory_id: name, x_position: 0, y_position: 0, width: 140, height: 36, required: true,
  }));
};

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/document/doc-1/prepare"]}>
      <TooltipProvider>
        <Routes>
          <Route path="/document/:id/prepare" element={<PrepareDocument />} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

function send() {
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

async function removeFirstSignerAndSend() {
  renderPage();
  fireEvent.click((await screen.findAllByRole("button", { name: /remove/i }))[0]);
  send();
}

describe("fields of a removed signer", () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));
    db.updates = [];
    toast.mockClear();
  });

  it("stop the document from being sent while several people sign", async () => {
    setUp(["Ann", "Ben", "Cat"]);
    await removeFirstSignerAndSend();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Some fields have no signer" })));
    expect(db.updates).toEqual([]);
    expect(screen.getByText("canvas")).toBeInTheDocument();
  });

  it("still have no signer after the draft is saved and opened again", async () => {
    setUp(["Ann", "Ben"]);
    db.fields.push({ ...db.fields[0], id: "f-orphan", signatory_id: null });
    renderPage();
    await screen.findAllByRole("button", { name: /remove/i });
    send();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Some fields have no signer" })));
    expect(db.updates).toEqual([]);
  });

  it("go to the only signer left", async () => {
    setUp(["Ann", "Ben"]);
    await removeFirstSignerAndSend();
    await waitFor(() => expect(db.updates).toEqual([{ status: "pending" }]));
  });
});

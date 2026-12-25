import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DocumentList } from "../components/documents/DocumentList";

const calls = vi.hoisted(() => ({ removed: [] as string[][], deletedRows: 0, fileError: null as Error | null }));
const doc = {
  id: "doc-1",
  title: "Lease",
  file_name: "lease.pdf",
  file_url: "https://x.supabase.co/storage/v1/object/public/documents/u1/123.pdf",
  status: "completed",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const q: any = {
      select: () => q,
      eq: () => q,
      order: () => q,
      delete: () => {
        calls.deletedRows++;
        return q;
      },
      then: (resolve: (r: unknown) => unknown) => resolve({ data: [doc], error: null }),
    };
    return q;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  const bucket = {
    remove: async (paths: string[]) => {
      calls.removed.push(paths);
      return { data: [], error: calls.fileError };
    },
  };
  return { supabase: { from, channel: () => channel, removeChannel: vi.fn(), storage: { from: () => bucket } } };
});

vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user }) };
});

async function deleteTheDocument() {
  render(
    <MemoryRouter>
      <DocumentList />
    </MemoryRouter>,
  );
  fireEvent.keyDown(await screen.findByRole("button", { name: /options/i }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /delete file/i }));
  fireEvent.click(await screen.findByRole("button", { name: /delete file/i }));
  await waitFor(() => expect(calls.removed).toHaveLength(1));
}

describe("deleting a document", () => {
  beforeEach(() => {
    calls.removed = [];
    calls.deletedRows = 0;
    calls.fileError = null;
  });

  it("deletes the stored PDF along with the record", async () => {
    await deleteTheDocument();
    expect(calls.removed).toEqual([["u1/123.pdf"]]);
    await waitFor(() => expect(calls.deletedRows).toBe(1));
  });

  it("keeps the record when the PDF couldn't be deleted, so it can be retried", async () => {
    calls.fileError = new Error("offline");
    await deleteTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.deletedRows).toBe(0);
  });
});

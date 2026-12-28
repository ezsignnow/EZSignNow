import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createPasscodeCheck, encodeSignerData } from "@/lib/signing/workflow";

const DOC = "11111111-1111-4111-8111-111111111111";
const db = vi.hoisted(() => ({ rows: {} as Record<string, unknown[]> }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/utils/fallbackService", () => ({
  fallbackService: { createAuditLog: async () => undefined, fetchAuditLogs: async () => [] },
}));
vi.mock("@/integrations/supabase/client", () => {
  const query = (table: string) => {
    const result = { data: db.rows[table] ?? [], error: null };
    const q = {
      select: () => q,
      insert: () => q,
      eq: () => q,
      order: () => q,
      single: () => Promise.resolve({ data: result.data[0] ?? null, error: null }),
      then: (resolve: (r: typeof result) => unknown) => Promise.resolve(result).then(resolve),
    };
    return q;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    setSigningDocumentScope: () => {},
    supabase: {
      from: query,
      channel: () => channel,
      removeChannel: () => undefined,
      storage: { from: () => ({ download: async () => ({ data: null, error: null }) }) },
    },
  };
});

import ViewDocument from "@/pages/ViewDocument";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("asks a signer for the passcode on a device that has never seen the document", async () => {
  db.rows = {
    documents: [{ id: DOC, title: "NDA", status: "pending", file_url: "", file_name: "nda.pdf" }],
    signatories: [
      {
        id: "s1", document_id: DOC, name: "Ann", email: "ann@example.com", order_num: 1, status: "pending",
        signature_data: encodeSignerData({ passcode: await createPasscodeCheck("482913") }),
      },
    ],
  };
  render(
    <MemoryRouter initialEntries={[`/document/${DOC}/view?signer=s1`]}>
      <Routes>
        <Route path="/document/:id/view" element={<ViewDocument />} />
      </Routes>
    </MemoryRouter>,
  );

  const input = await screen.findByPlaceholderText("Enter access passcode");
  expect(screen.queryByText("nda.pdf")).toBeNull();

  fireEvent.change(input, { target: { value: "000000" } });
  fireEvent.click(screen.getByText("Unlock Document"));
  await screen.findByText(/Incorrect passcode/, undefined, { timeout: 4000 });
  expect(screen.queryByText("nda.pdf")).toBeNull();

  fireEvent.change(input, { target: { value: "482913" } });
  fireEvent.click(screen.getByText("Unlock Document"));
  await screen.findByText("nda.pdf", undefined, { timeout: 4000 });
}, 15000);

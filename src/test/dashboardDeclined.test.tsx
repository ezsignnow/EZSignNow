import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const docs = [
  { id: "declined-doc", status: "pending", signatories: [{ status: "declined" }, { status: "pending" }] },
  { id: "waiting-doc", status: "pending", signatories: [{ status: "pending" }] },
];

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const q = {
      select: () => q,
      eq: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: docs[0], error: null }),
      then: (resolve: (r: unknown) => unknown) => resolve({ data: docs, error: null }),
    };
    return q;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { from, channel: () => channel, removeChannel: vi.fn() } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user, loading: false, signOut: vi.fn() }) };
});
vi.mock("@/components/documents/DocumentList", () => ({ DocumentList: () => null }));
vi.mock("@/components/documents/DocumentUpload", () => ({ DocumentUpload: () => null }));

import Dashboard from "@/pages/Dashboard";

const Opened = () => <p>opened {useLocation().pathname}</p>;

it("leaves declined documents out of the waiting count and kiosk mode", async () => {
  render(
    <MemoryRouter initialEntries={["/dashboard?tab=documents"]}>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/document/:id/view" element={<Opened />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByText("Waiting for signatures").parentElement!.textContent).toMatch(/1$/));
  fireEvent.click(screen.getByRole("button", { name: /start kiosk mode/i }));
  await screen.findByText("opened /document/waiting-doc/view");
});

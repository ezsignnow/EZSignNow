import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DocumentList } from "../components/documents/DocumentList";

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
const docs = [1, 20, 90].map((n) => ({
  id: `doc-${n}`,
  title: `Sent ${n} days ago`,
  file_name: "a.pdf",
  file_url: "",
  status: "draft",
  created_at: daysAgo(n),
  updated_at: daysAgo(n),
}));

vi.mock("@/integrations/supabase/client", () => {
  const q: any = { select: () => q, eq: () => q, order: () => q, then: (resolve: (r: unknown) => unknown) => resolve({ data: docs, error: null }) };
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { from: () => q, channel: () => channel, removeChannel: vi.fn() } };
});

vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user }) };
});

describe("date filter on the Documents list", () => {
  it.each([
    ["all", 3],
    ["month", 2],
    ["week", 1],
  ])("%s shows %i documents", async (filter, count) => {
    render(
      <MemoryRouter>
        <DocumentList />
      </MemoryRouter>,
    );
    const select = await screen.findByDisplayValue("Any date");
    fireEvent.change(select, { target: { value: filter } });
    expect(screen.getAllByText(/^Sent \d+ days ago$/)).toHaveLength(count);
  });
});

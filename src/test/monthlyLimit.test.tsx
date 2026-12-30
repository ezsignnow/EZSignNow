import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DocumentUpload } from "@/components/documents/DocumentUpload";

const db = vi.hoisted(() => ({ created: [] as string[] }));

vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    let rows = db.created;
    const q = {
      select: () => q,
      eq: () => q,
      gte: (_column: string, from: string) => {
        rows = rows.filter((c) => c >= from);
        return q;
      },
      then: (resolve: (r: unknown) => unknown) => resolve({ count: rows.length, error: null }),
    };
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1", email: "owner@example.com" };
  return { useAuth: () => ({ user }) };
});

const show = () => render(<MemoryRouter><DocumentUpload /></MemoryRouter>);

beforeEach(() => localStorage.clear());

it("doesn't count last month's documents towards this month's limit", async () => {
  db.created = Array(5).fill("2020-01-15T12:00:00.000Z");
  show();
  await screen.findByText("File Uploader");
  expect(screen.queryByText("Monthly Request Limit Reached")).toBeNull();
});

it("still stops free accounts at three documents this month", async () => {
  db.created = Array(3).fill(new Date().toISOString());
  show();
  await screen.findByText("Monthly Request Limit Reached");
});

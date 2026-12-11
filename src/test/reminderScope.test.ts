import { describe, it, expect, vi, beforeEach } from "vitest";

// The reminder scheduler runs in every signed-in user's browser. It must only
// look at (and email signers of) documents that user owns. While the public
// signing RLS policy lets anyone read every pending document, an unscoped
// query returns other users' documents too.

const OWNER = "owner-1";
const OTHER = "owner-2";

const docs = [
  { id: "doc-mine", title: "Mine", owner_id: OWNER, status: "pending" },
  { id: "doc-theirs", title: "Theirs", owner_id: OTHER, status: "pending" },
];

const filtersSeen: Array<[string, unknown]> = [];

function documentsQuery() {
  let rows = docs.slice();
  const q = {
    select: () => q,
    eq: (col: string, val: unknown) => {
      filtersSeen.push([col, val]);
      rows = rows.filter((r) => (r as Record<string, unknown>)[col] === val);
      return q;
    },
    then: (resolve: (v: unknown) => void) => resolve({ data: rows, error: null }),
  };
  return q;
}

function signatoriesQuery() {
  let docId = "";
  const q = {
    select: () => q,
    eq: (_col: string, val: string) => {
      docId = val;
      return q;
    },
    then: (resolve: (v: unknown) => void) =>
      resolve({
        data: [{ id: `sig-${docId}`, document_id: docId, email: `${docId}@example.test`, name: "Signer", order_num: 1, status: "pending", role: "signer" }],
        error: null,
      }),
  };
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: OWNER, email: "owner@example.test", user_metadata: {} } } } }),
    },
    from: (table: string) => (table === "documents" ? documentsQuery() : signatoriesQuery()),
  },
}));

vi.mock("@/utils/fallbackService", () => ({ fallbackService: { createAuditLog: vi.fn(async () => undefined) } }));

describe("reminderScheduler", () => {
  beforeEach(() => {
    filtersSeen.length = 0;
    localStorage.clear();
  });

  it("only scans and reminds signers of the signed-in user's own documents", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true }) as Response);
    vi.stubGlobal("fetch", fetchMock);
    const { reminderScheduler } = await import("@/utils/reminderScheduler");

    const result = await reminderScheduler.scanAndRemind();

    expect(filtersSeen).toContainEqual(["owner_id", OWNER]);
    expect(result.checkedCount).toBe(1);
    const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));
    expect(bodies.map((b) => b.documentId)).toEqual(["doc-mine"]);
    vi.unstubAllGlobals();
  });
});

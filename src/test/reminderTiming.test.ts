import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

let signers: Array<Record<string, unknown>> = [];
const createAuditLog = vi.fn(async (..._args: unknown[]) => undefined);

const query = (rows: () => unknown[]) => {
  const q = {
    select: () => q,
    eq: () => q,
    then: (resolve: (v: unknown) => void) => resolve({ data: rows(), error: null }),
  };
  return q;
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "owner", email: "owner@example.test", user_metadata: {} } } } }),
    },
    from: (table: string) =>
      query(() => (table === "documents" ? [{ id: "doc", title: "Lease", owner_id: "owner", status: "pending" }] : signers)),
  },
}));
vi.mock("@/utils/fallbackService", () => ({ fallbackService: { createAuditLog: (...args: unknown[]) => createAuditLog(...args) } }));

const signer = (id: string, step: number, extra: Record<string, unknown> = {}) => ({
  id, document_id: "doc", name: id, email: `${id}@example.test`, order_num: step, status: "pending", created_at: ago(48), ...extra,
});

async function scan(ok = true) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({ ok }) as Response);
  vi.stubGlobal("fetch", fetchMock);
  const { reminderScheduler } = await import("@/utils/reminderScheduler");
  const result = await reminderScheduler.scanAndRemind();
  const emailed = fetchMock.mock.calls.map((c) => JSON.parse(c[1].body as string).signatories[0].name);
  return { emailed, result };
}

describe("automatic reminders", () => {
  beforeEach(() => {
    localStorage.clear();
    createAuditLog.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("don't go out right after the document is sent", async () => {
    signers = [signer("Ann", 1, { created_at: ago(0) })];
    expect((await scan()).emailed).toEqual([]);
  });

  it("go out once a signer has had a day", async () => {
    signers = [signer("Ann", 1, { created_at: ago(25) })];
    expect((await scan()).emailed).toEqual(["Ann"]);
    expect(createAuditLog).toHaveBeenCalledTimes(1);
  });

  it("wait a day from when a later signer's turn started", async () => {
    signers = [signer("Ann", 1, { status: "signed", signed_at: ago(1) }), signer("Ben", 2)];
    expect((await scan()).emailed).toEqual([]);
    signers = [signer("Ann", 1, { status: "signed", signed_at: ago(25) }), signer("Ben", 2)];
    expect((await scan()).emailed).toEqual(["Ben"]);
  });

  it("aren't recorded as sent when the email fails, and don't retry on every scan", async () => {
    signers = [signer("Ann", 1)];
    const first = await scan(false);
    expect(first.emailed).toEqual(["Ann"]);
    expect(first.result.dispatchedCount).toBe(0);
    expect(createAuditLog).not.toHaveBeenCalled();
    expect((await scan(false)).emailed).toEqual([]);
  });
});

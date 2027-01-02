// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn(async (_params: unknown) => ({ client_secret: "secret_123" })));
vi.mock("stripe", () => ({
  default: class {
    paymentIntents = { create };
  },
}));
import handler from "../../api/create-payment-intent.js";

const DOC = "2b7c2f4e-1111-4222-8333-444455556666";

async function post(body: unknown, headers: Record<string, string> = {}) {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader() {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(value: unknown) {
      this.body = value;
      return this;
    },
  };
  await handler({ method: "POST", headers, body } as never, res as never);
  return res;
}

/** Supabase's answer to "which signers of this document can the caller see?" */
function visibleSigners(rows: unknown[]) {
  const f = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(rows)));
  vi.stubGlobal("fetch", f);
  return f;
}

describe("/api/create-payment-intent only serves people signing a document", () => {
  beforeEach(() => create.mockClear());
  afterEach(() => vi.unstubAllGlobals());

  it("refuses a request that names no document", async () => {
    const f = visibleSigners([{ email: "a@example.com" }]);
    expect((await post({ amount: 2500 })).statusCode).toBe(403);
    expect((await post({ amount: 2500, documentId: "not-an-id" })).statusCode).toBe(403);
    expect(f).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a document the caller can't open", async () => {
    visibleSigners([]);
    expect((await post({ amount: 2500, documentId: DOC })).statusCode).toBe(403);
    expect(create).not.toHaveBeenCalled();
  });

  it("starts the payment for someone who can open the document", async () => {
    const f = visibleSigners([{ email: "signer@example.com", signature_data: null }]);
    const res = await post({ amount: 2500, documentId: DOC }, { authorization: "Bearer user-token" });
    expect(res.body).toEqual({ clientSecret: "secret_123" });
    expect(create).toHaveBeenCalledWith({ amount: 2500, currency: "usd" });
    const sent = f.mock.calls[0][1]!.headers as Record<string, string>;
    expect(sent["x-signing-document"]).toBe(DOC);
    expect(sent.Authorization).toBe("Bearer user-token");
  });
});

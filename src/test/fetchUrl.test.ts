import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../api/_lib/fetchUrl.js", () => ({
  fetchPublicHtml: vi.fn(async () => ({
    html: "<html><script>alert(document.domain)</script></html>",
    finalUrl: "https://example.com/",
  })),
}));

import handler from "../../api/fetch-url.js";

function mockRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    headers,
    setHeader(k: string, v: string) { headers[k.toLowerCase()] = v; return res; },
    status(c: number) { res.statusCode = c; return res; },
    send(b: unknown) { res.body = b; return res; },
    json(b: unknown) { res.body = b; return res; },
    end() { return res; },
  };
  return res;
}

describe("/api/fetch-url", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the fetched page as inert text, never as HTML the browser would run", async () => {
    const res = mockRes();
    await handler({ method: "GET", headers: {}, query: { url: "https://example.com/" }, url: "/api/fetch-url?url=https://example.com/" }, res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("<script>");
    expect(res.headers["content-type"]).toMatch(/^text\/plain/);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toMatch(/sandbox/);
  });
});

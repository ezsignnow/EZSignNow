import { describe, it, expect, vi } from "vitest";

// Simulates a DNS rebinding attack: a name that looks public when it is
// checked, but points at a private address when the request connects.
vi.mock("node:dns/promises", async () => {
  const net = await import("node:net");
  // IP literals resolve to themselves, as they do in real DNS lookups.
  const lookup = vi.fn(async (host: string) =>
    net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : [{ address: "93.184.215.14", family: 4 }],
  );
  return { default: { lookup }, lookup };
});
vi.mock("node:dns", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lookup = vi.fn((_host: string, opts: any, cb: any) => {
    const done = typeof opts === "function" ? opts : cb;
    const all = typeof opts === "object" && opts?.all;
    if (all) done(null, [{ address: "127.0.0.1", family: 4 }]);
    else done(null, "127.0.0.1", 4);
  });
  return { default: { lookup }, lookup };
});

import { fetchPublicHtml } from "../../api/_lib/fetchUrl.js";

describe("HTML to PDF page fetcher blocks private addresses", () => {
  it.each([
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:7f00:1]/",
    "http://[::ffff:a9fe:a9fe]/",
  ])("rejects %s", async (url) => {
    await expect(fetchPublicHtml(url)).rejects.toThrow("That address isn't allowed");
  });

  it("checks the address it actually connects to, so a rebinding name can't reach a private address", async () => {
    await expect(fetchPublicHtml("http://rebind.example.invalid/")).rejects.toThrow("That address isn't allowed");
  });

  it("still rejects non-web schemes and ports", async () => {
    await expect(fetchPublicHtml("file:///etc/passwd")).rejects.toThrow("Only http and https");
    await expect(fetchPublicHtml("http://example.com:8080/")).rejects.toThrow("Only standard web ports");
  });
});

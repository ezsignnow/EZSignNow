import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const inserted: Record<string, any>[] = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: (row: Record<string, any>) => {
        inserted.push(row);
        return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
      },
    }),
  },
}));

import { fallbackService } from "@/utils/fallbackService";
import { logDocumentEvent } from "@/utils/auditLogger";

const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;

describe("IP address and location in the audit trail", () => {
  beforeEach(() => {
    inserted.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("records nothing, rather than a made-up address, when the lookup is blocked", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("blocked")));
    await fallbackService.createAuditLog("doc", "signed", "Signed");
    await logDocumentEvent("doc", "signature");
    expect(inserted).toHaveLength(2);
    for (const row of inserted) {
      expect(row.ip_address).toBeNull();
      expect(row.location).toBeNull();
    }
  });

  it("keeps the real address when only the location lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("ipify") ? json({ ip: "203.0.113.7" }) : json({}, false))));
    await fallbackService.createAuditLog("doc", "signed", "Signed");
    expect(inserted[0]).toMatchObject({ ip_address: "203.0.113.7", location: null });
  });

  it("records both when the lookups work", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.includes("ipify") ? json({ ip: "203.0.113.7" }) : json({ city: "Lyon", region: "ARA", country_name: "France" }))),
    );
    await fallbackService.createAuditLog("doc", "signed", "Signed");
    expect(inserted[0]).toMatchObject({ ip_address: "203.0.113.7", location: "Lyon, ARA, France" });
  });
});

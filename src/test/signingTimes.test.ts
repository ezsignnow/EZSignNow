import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.resolve(__dirname, "../../supabase/migrations");
const migrations = readdirSync(migrationsDir).sort().map((f) => readFileSync(path.join(migrationsDir, f), "utf8"));
/** The last migration containing the text wins, as it does in the database. */
const latestWith = (text: string) => migrations.filter((sql) => sql.includes(text)).pop() ?? "";

describe("signing times come from the database clock", () => {
  it("sets signed_at when a signer signs, whatever the device sent", () => {
    const sql = latestWith("FUNCTION public.stamp_signed_at()");
    expect(sql).toMatch(/NEW\.status = 'signed' AND OLD\.status IS DISTINCT FROM 'signed' THEN\s+NEW\.signed_at := now\(\)/);
    expect(sql).toMatch(/BEFORE INSERT OR UPDATE ON public\.signatories/);
  });

  it.each(["documents", "audit_logs", "document_audit_logs"])("sets created_at on %s", (table) => {
    const sql = latestWith("FUNCTION public.stamp_created_at()");
    expect(sql).toMatch(new RegExp(`BEFORE INSERT OR UPDATE ON public\\.${table}\\s+FOR EACH ROW EXECUTE FUNCTION public\\.stamp_created_at\\(\\)`));
  });
});

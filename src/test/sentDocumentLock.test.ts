import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.resolve(__dirname, "../../supabase/migrations");
const migrations = readdirSync(migrationsDir).sort().map((f) => readFileSync(path.join(migrationsDir, f), "utf8"));
const lastIndexOf = (text: string) => migrations.map((sql) => sql.includes(text)).lastIndexOf(true);
/** The last migration containing the text wins, as it does in the database. */
const latestWith = (text: string) => migrations.filter((sql) => sql.includes(text)).pop() ?? "";

describe("sent documents are locked in the database", () => {
  it("lets a sent document change status only", () => {
    const guard = latestWith("FUNCTION public.guard_document_change()");
    expect(guard).toMatch(/BEFORE INSERT OR UPDATE ON public\.documents/);
    expect(guard).toMatch(/to_jsonb\(NEW\) - ARRAY\['status', 'updated_at'\]\) IS DISTINCT FROM/);
    expect(guard).toMatch(/NEW\.status = 'completed' AND public\.signing_document_all_signed\(OLD\.id\)/);
  });

  it("only lets drafts gain, lose or change signers and fields", () => {
    const guard = latestWith("FUNCTION public.guard_draft_only()");
    expect(guard).toMatch(/BEFORE INSERT OR DELETE ON public\.signatories/);
    expect(guard).toMatch(/BEFORE INSERT OR UPDATE OR DELETE ON public\.signature_fields/);
  });

  it("doesn't let owners edit or delete audit events", () => {
    const lastDrop = lastIndexOf('DROP POLICY IF EXISTS "Document owners can manage audit logs"');
    const lastCreate = lastIndexOf('CREATE POLICY "Document owners can manage audit logs"');
    expect(lastDrop).toBeGreaterThan(lastCreate);
  });

  it("doesn't let a sent document's file name be reused", () => {
    expect(latestWith('CREATE POLICY "Users can upload documents"')).toMatch(/d\.status <> 'draft'/);
  });
});

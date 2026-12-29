import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.resolve(__dirname, "../../supabase/migrations");
const migrations = readdirSync(migrationsDir).sort().map((f) => readFileSync(path.join(migrationsDir, f), "utf8"));
/** The last migration containing the text wins, as it does in the database. */
const latestWith = (text: string) => migrations.filter((sql) => sql.includes(text)).pop() ?? "";

describe("signed records are locked in the database", () => {
  const guard = latestWith("FUNCTION public.guard_signatory_update()");

  it("only lets a pending signer sign or decline", () => {
    expect(guard).toMatch(/BEFORE UPDATE ON public\.signatories/);
    expect(guard).toMatch(/OLD\.status <> 'pending'/);
    expect(guard).toMatch(/NEW\.status NOT IN \('signed', 'declined'\)/);
  });

  it("allows every column the signing page saves", () => {
    const allowed = [...(guard.match(/answer_columns constant text\[\] := ARRAY\[([^\]]+)\]/)?.[1] ?? "").matchAll(/'(\w+)'/g)].map((m) => m[1]);
    const page = readFileSync(path.resolve(__dirname, "../pages/ViewDocument.tsx"), "utf8");
    const updates = [...page.matchAll(/\.from\("signatories"\)\s*\.update\(\{([\s\S]*?)\n {8}\}/g)].map((m) => m[1]);
    expect(updates).toHaveLength(2); // sign and decline
    const saved = updates.flatMap((body) => [...body.matchAll(/^ {10}(\w+):/gm)].map((m) => m[1]));
    expect(saved).toContain("signature_data");
    expect(saved.filter((column) => !allowed.includes(column))).toEqual([]);
  });

  it("only opens files in the document owner's own folder", () => {
    const policy = latestWith('CREATE POLICY "Signing link can download its document file"');
    expect(policy).toMatch(/\(storage\.foldername\(objects\.name\)\)\[1\] = d\.owner_id::text/);
  });
});

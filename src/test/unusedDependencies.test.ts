import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// zod < 4.6.6 has a high-severity advisory (GHSA-mrhx-c7xc-m3w5). The app never
// imports zod, so it should not ship as a production dependency at all.
const root = join(__dirname, "..", "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "node_modules" ? [] : sourceFiles(p);
    return /\.(ts|tsx|js|mjs|cjs)$/.test(name) ? [p] : [];
  });
}

describe("production dependencies", () => {
  it("does not list zod unless the app imports it", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const imported = ["src", "api", "server"]
      .flatMap((d) => sourceFiles(join(root, d)))
      .filter((f) => !f.endsWith("unusedDependencies.test.ts"))
      .some((f) => /from\s+["']zod["']|require\(["']zod["']\)/.test(readFileSync(f, "utf8")));
    if (!imported) expect(pkg.dependencies?.zod).toBeUndefined();
  });
});

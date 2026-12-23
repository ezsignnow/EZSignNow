import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// server/ has its own lockfile, so `npm audit` at the repo root never sees it.
// These are the first releases without the advisories fixed in December 2026.
const PATCHED: Record<string, string> = {
  "body-parser": "2.4.0",
  nodemailer: "10.1.4",
  "proxy-addr": "2.0.8",
  qs: "6.16.1",
};

const lock = JSON.parse(readFileSync(join(__dirname, "../../server/package-lock.json"), "utf8"));

function atLeast(actual: string, minimum: string): boolean {
  const a = actual.split(".").map(Number);
  const m = minimum.split(".").map(Number);
  const i = a.findIndex((part, n) => part !== m[n]);
  return i === -1 || a[i] > m[i];
}

describe("local payment server dependencies", () => {
  it.each(Object.entries(PATCHED))("%s is locked at %s or later", (name, minimum) => {
    const { version } = lock.packages[`node_modules/${name}`];
    expect(atLeast(version, minimum), `${name} ${version}`).toBe(true);
  });
});

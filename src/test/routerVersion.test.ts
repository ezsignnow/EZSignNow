import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function version(pkg: string): number[] {
  const path = require.resolve(`${pkg}/package.json`);
  const v = JSON.parse(readFileSync(path, "utf8")).version as string;
  return v.split(".").map((n) => parseInt(n, 10));
}

function atLeast(v: number[], min: number[]): boolean {
  for (let i = 0; i < min.length; i++) {
    if ((v[i] ?? 0) !== min[i]) return (v[i] ?? 0) > min[i];
  }
  return true;
}

describe("React Router version", () => {
  // 7.18.3 fixes GHSA-x8j4-g9rr-8j87 (ReDoS in matchPath/matchRoutes) and the
  // open-redirect advisories that affect every 6.x release.
  it("is at least 7.18.3", () => {
    expect(atLeast(version("react-router"), [7, 18, 3])).toBe(true);
    expect(atLeast(version("react-router-dom"), [7, 18, 3])).toBe(true);
  });
});

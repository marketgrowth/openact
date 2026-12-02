import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { readLock, lockFiles, violations, licenseOk } from "../scripts/sbom.mjs";

/*
 * Licensing rules. Read docs/licensing.md.
 * - REUSE.toml gives every path one license.
 * - package.json files match it.
 * - A file with an SPDX line matches it.
 * - Premium and enterprise code stays out of this repository.
 * - Production dependencies use allowed licenses.
 */

const root = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(root, p), "utf8");

interface Annotation { paths: string[]; license: string }

/** Reads the annotations of REUSE.toml. The file uses only plain tables, strings and string lists. */
function parseReuse(): Annotation[] {
  const text = read("REUSE.toml");
  const out: Annotation[] = [];
  for (const block of text.split("[[annotations]]").slice(1)) {
    const pathMatch = block.match(/path\s*=\s*(\[[\s\S]*?\]|"[^"]*")/);
    const licMatch = block.match(/SPDX-License-Identifier\s*=\s*"([^"]+)"/);
    assert.ok(pathMatch && licMatch, "An annotation needs a path and an SPDX-License-Identifier.");
    const paths = [...pathMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    out.push({ paths, license: licMatch[1] });
  }
  return out;
}

function globToRegExp(glob: string): RegExp {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += ".*";
      i++;
      if (glob[i + 1] === "/") i++;
    } else if (c === "*") re += "[^/]*";
    else re += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

const annotations = parseReuse();

/** The license of a path. The last matching annotation wins. */
function licenseOf(path: string): string | undefined {
  let found: string | undefined;
  for (const a of annotations) if (a.paths.some((p) => globToRegExp(p).test(path))) found = a.license;
  return found;
}

const SKIP = new Set(["node_modules", ".git", "dist", ".astro", ".wrangler", ".openact", "sbom", "cache"]);
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(root, dir))) {
    if (SKIP.has(name)) continue;
    const rel = dir ? `${dir}/${name}` : name;
    if (statSync(join(root, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

test("the root LICENSE is the Mozilla Public License 2.0", () => {
  assert.match(read("LICENSE"), /^Mozilla Public License Version 2\.0/);
  assert.equal(read("LICENSE"), read("LICENSES/MPL-2.0.txt"));
});

test("every license in REUSE.toml has a text in LICENSES", () => {
  for (const id of new Set(annotations.map((a) => a.license))) {
    assert.ok(existsSync(join(root, "LICENSES", `${id}.txt`)), `LICENSES/${id}.txt is missing`);
  }
  assert.ok(existsSync(join(root, "LICENSES", "LicenseRef-OpenAct-Proprietary.txt")));
});

test("everything that MarketGrowth writes is MPL-2.0, and third-party files keep their own license", () => {
  assert.equal(licenseOf("packages/core/src/server/worker.ts"), "MPL-2.0");
  assert.equal(licenseOf("packages/core/src/server/plans.ts"), "MPL-2.0");
  assert.equal(licenseOf("packages/core/src/shared/plans.ts"), "MPL-2.0");
  assert.equal(licenseOf("packages/core/src/server/billing.ts"), "MPL-2.0");
  assert.equal(licenseOf("src/worker.ts"), "MPL-2.0");
  assert.equal(licenseOf("apps/projects/src/server/index.ts"), "MPL-2.0");
  assert.equal(licenseOf("examples/hello/package.json"), "MPL-2.0");
  assert.equal(licenseOf("packages/core/src/server/mcp-rpc.ts"), "MPL-2.0");
  assert.equal(licenseOf("packages/core/src/server/apps.ts"), "MPL-2.0");
  assert.equal(licenseOf("docs/plans.md"), "MPL-2.0");
  assert.equal(licenseOf("packages/ui/src/components/button.tsx"), "MIT");
  assert.equal(licenseOf("packages/ui/src/arc/foo/index.tsx"), "MIT");
});

test("REUSE.toml uses only MPL-2.0 and the MIT files of other people", () => {
  assert.deepEqual([...new Set(annotations.map((a) => a.license))].sort(), ["MIT", "MPL-2.0"]);
  for (const a of annotations.filter((x) => x.license === "MIT")) {
    for (const p of a.paths) assert.ok(p.startsWith("packages/ui/src/"), `${p} is MIT. Only third-party UI code keeps MIT.`);
  }
});

test("the license gate stays under the MPL 2.0", () => {
  // AGENTS.md rule 16: the plan gate and the license keys stay in the MPL 2.0 core.
  for (const p of [
    "packages/core/src/server/permissions.ts",
    "packages/core/src/server/license.ts",
    "packages/core/src/server/license-keys.ts",
    "packages/core/src/server/license-store.ts",
    "packages/core/src/server/director.ts"
  ]) assert.equal(licenseOf(p), "MPL-2.0", p);
});

test("every package.json license matches REUSE.toml", () => {
  const pkgs = ["package.json", "packages/core/package.json", "packages/ui/package.json", "www/package.json"]
    .filter((p) => existsSync(join(root, p)));
  const appPkgs = walk("apps").concat(walk("examples")).filter((p) => p.endsWith("/package.json") && p.split("/").length === 3);
  for (const p of appPkgs) {
    const pkg = JSON.parse(read(p));
    assert.equal(pkg.license, "MPL-2.0", `${p} is a starter app or an example and must be MPL-2.0`);
    assert.equal(licenseOf(p), "MPL-2.0", p);
  }
  const rootPkg = JSON.parse(read("package.json"));
  assert.ok(rootPkg.license.includes("MPL-2.0"), "the root package must include MPL-2.0");
  for (const p of ["packages/core/package.json", "packages/ui/package.json"]) {
    const lic: string = JSON.parse(read(p)).license;
    assert.ok(lic.includes("MPL-2.0"), `${p} must include MPL-2.0`);
  }
  assert.ok(pkgs.length > 0);
});

test("a file with an SPDX line matches REUSE.toml", () => {
  for (const rel of walk("")) {
    if (!/\.(ts|tsx|mjs|js)$/.test(rel) || rel.startsWith("www/") || rel.startsWith("LICENSES/")) continue;
    const head = readFileSync(join(root, rel), "utf8").slice(0, 300);
    const m = head.match(/SPDX-License-Identifier:\s*([A-Za-z0-9.\-]+)/);
    if (!m) continue;
    assert.equal(m[1], licenseOf(rel), `${rel} has the SPDX line ${m[1]}, but REUSE.toml says ${licenseOf(rel)}`);
  }
});

test("no source file carries an Apache SPDX line", () => {
  for (const rel of walk("packages").concat(walk("scripts"), walk("apps"), walk("src"))) {
    if (!/\.(ts|tsx|mjs|js)$/.test(rel)) continue;
    const head = readFileSync(join(root, rel), "utf8").slice(0, 300);
    assert.ok(!/SPDX-License-Identifier:\s*Apache/.test(head), `${rel} has an Apache SPDX line. Everything is MPL-2.0.`);
  }
});

test("a path in REUSE.toml exists", () => {
  const files = walk("");
  for (const a of annotations) {
    for (const p of a.paths) {
      if (p === "**") continue;
      assert.ok(files.some((f) => globToRegExp(p).test(f)), `REUSE.toml lists ${p}, but no file matches it`);
    }
  }
});

test("premium and enterprise code stays out of this repository", () => {
  for (const dir of ["apps", "director", "enterprise", "premium"]) {
    if (!existsSync(join(root, dir))) continue;
    for (const name of readdirSync(join(root, dir))) {
      if (!statSync(join(root, dir, name)).isDirectory()) continue;
      assert.ok(!["docs", "advisory", "esign"].includes(name), `${dir}/${name} is a paid app and belongs in marketgrowth/openact-director`);
      const manifestPath = join(root, dir, name, "package.json");
      if (!existsSync(manifestPath)) continue;
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      assert.ok(!manifest.openact?.plan, `${dir}/${name} sets "plan". Paid apps do not belong in this repository.`);
      assert.notEqual(manifest.license, "SEE LICENSE IN LICENSE", `${dir}/${name} has a custom license. Paid apps do not belong in this repository.`);
    }
  }
  const text = (p: string) => (existsSync(join(root, p)) ? read(p) : "");
  assert.ok(!/OpenAct Director License/.test(text("LICENSE")));
});

test("no file in this repository carries the Director license identifier", () => {
  const allowed = new Set([
    "REUSE.toml", "LICENSES/LicenseRef-OpenAct-Proprietary.txt", "LICENSING.md", "NOTICE", "test/licensing.test.ts",
    "docs/licensing.md", "docs/code-separation.md"
  ]);
  for (const rel of walk("")) {
    if (allowed.has(rel) || !/\.(ts|tsx|mjs|js|json|toml|md|txt)$/.test(rel) || rel.endsWith("package-lock.json")) continue;
    if (relative("", rel).startsWith("www/public")) continue;
    assert.ok(!/SPDX-License-Identifier:\s*LicenseRef-OpenAct-(Director|Proprietary)/.test(read(rel)), `${rel} is a premium file`);
  }
});

test("the governance documents exist", () => {
  for (const p of [
    "LICENSING.md", "COMMERCIAL-LICENSE.md", "CLA.md", "TRADEMARKS.md", "legal/ip-assignment-template.md", "NOTICE",
    "docs/licensing.md", "docs/sbom.md", "docs/code-separation.md",
    "docs/legal/terms-of-service.md", "docs/legal/terms-of-use.md", "docs/legal/trademark-policy.md",
    "docs/legal/commercial-license.md", "docs/legal/cla.md"
  ]) assert.ok(existsSync(join(root, p)), `${p} is missing`);
});

test("production dependencies use allowed licenses", () => {
  const pkgs = lockFiles().flatMap((l: { file: string }) => readLock(l.file));
  assert.ok(pkgs.length > 100);
  assert.deepEqual(violations(pkgs).map((p: { name: string; license: string }) => `${p.name} ${p.license}`), []);
});

test("license expressions: OR needs one allowed side and AND needs all", () => {
  assert.equal(licenseOk("MIT OR Apache-2.0"), true);
  assert.equal(licenseOk("MIT AND GPL-3.0-only"), false);
  assert.equal(licenseOk("GPL-3.0-only OR MIT"), true);
  assert.equal(licenseOk("AGPL-3.0-only"), false);
  assert.equal(licenseOk(""), false);
});

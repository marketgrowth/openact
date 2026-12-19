#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/*
 * The OpenAct Software Bill of Materials (SBOM) tool. See docs/sbom.md.
 *
 *   npm run sbom                 Writes sbom/openact.cdx.json (CycloneDX 1.5) from the lock files.
 *   npm run sbom -- --check      Checks the licenses of production dependencies against the policy.
 *   npm run sbom -- --summary    Prints how many packages use each license.
 *
 * The tool reads package-lock.json and www/package-lock.json. It needs no network and no install.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Licenses that production dependencies can use. Add a license here only after a legal review. */
export const ALLOWED = new Set([
  "MIT", "MIT-0", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Apache-2.0", "MPL-2.0",
  "CC0-1.0", "CC-BY-4.0", "Unlicense", "BlueOak-1.0.0", "Python-2.0", "Zlib", "WTFPL"
]);

/** Licenses that production dependencies must never use. They force the Company to share proprietary code. */
export const DENIED = /^(A?GPL|SSPL|BUSL|Commons-Clause|Elastic|CPAL|OSL|EUPL)/i;

/** Splits an SPDX expression. "A OR B" needs one allowed side. "A AND B" needs every side allowed. */
export function licenseOk(expr, allowed = ALLOWED) {
  if (!expr) return false;
  const clean = expr.replace(/[()]/g, " ").trim();
  return clean.split(/\s+OR\s+/i).some((alt) =>
    alt.split(/\s+AND\s+/i).every((id) => allowed.has(id.trim().replace(/\+$/, "")))
  );
}

/** Reads one lock file and returns its packages. */
export function readLock(file) {
  const lock = JSON.parse(readFileSync(file, "utf8"));
  const out = [];
  for (const [key, pkg] of Object.entries(lock.packages ?? {})) {
    // Keep only installed npm packages. Workspace and extraneous entries have no node_modules path.
    const at = key.lastIndexOf("node_modules/");
    if (at < 0 || pkg.link || pkg.extraneous) continue;
    const name = pkg.name ?? key.slice(at + "node_modules/".length);
    out.push({
      name,
      version: pkg.version,
      license: typeof pkg.license === "string" ? pkg.license : pkg.license?.type ?? "",
      dev: Boolean(pkg.dev || pkg.devOptional),
      optional: Boolean(pkg.optional),
      resolved: pkg.resolved,
      integrity: pkg.integrity
    });
  }
  return out;
}

/** The lock files that the SBOM covers. */
export function lockFiles() {
  return [
    { label: "openact", file: join(root, "package-lock.json") },
    { label: "www", file: join(root, "www", "package-lock.json") }
  ].filter((l) => existsSync(l.file));
}

/** Production packages whose license the policy does not allow. */
export function violations(pkgs) {
  return pkgs.filter((p) => !p.dev && !p.optional && (!licenseOk(p.license) || DENIED.test(p.license)));
}

const purl = (p) => `pkg:npm/${p.name.startsWith("@") ? "%40" + p.name.slice(1) : p.name}@${p.version}`;

/** Builds a CycloneDX 1.5 document. */
export function buildSbom(now = new Date()) {
  const components = [];
  const seen = new Set();
  for (const { label, file } of lockFiles()) {
    for (const p of readLock(file)) {
      const id = purl(p);
      if (seen.has(id)) continue;
      seen.add(id);
      const comp = {
        type: "library",
        "bom-ref": id,
        name: p.name,
        version: p.version,
        purl: id,
        scope: p.dev || p.optional ? "optional" : "required",
        properties: [{ name: "openact:lockfile", value: label }]
      };
      if (p.license) comp.licenses = [{ expression: p.license }];
      if (p.integrity) {
        const [alg, b64] = p.integrity.split("-");
        const hex = Buffer.from(b64 ?? "", "base64").toString("hex");
        const name = { sha512: "SHA-512", sha384: "SHA-384", sha256: "SHA-256", sha1: "SHA-1" }[alg];
        if (name && hex) comp.hashes = [{ alg: name, content: hex }];
      }
      components.push(comp);
    }
  }
  components.sort((a, b) => a["bom-ref"].localeCompare(b["bom-ref"]));
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    version: 1,
    metadata: {
      timestamp: now.toISOString(),
      component: { type: "application", name: "openact", version: pkg.version, licenses: [{ expression: pkg.license }] },
      supplier: { name: "MarketGrowth" }
    },
    components
  };
}

function main() {
  const args = process.argv.slice(2);
  const all = lockFiles().flatMap((l) => readLock(l.file));
  if (args.includes("--summary")) {
    const count = {};
    for (const p of all) count[p.license || "UNKNOWN"] = (count[p.license || "UNKNOWN"] ?? 0) + 1;
    for (const [lic, n] of Object.entries(count).sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(5), lic);
    return;
  }
  if (args.includes("--check")) {
    const bad = violations(all);
    if (bad.length) {
      console.error("These production dependencies have a license that the policy does not allow:");
      for (const p of bad) console.error(`  ${p.name}@${p.version}  ${p.license || "no license field"}`);
      console.error("Replace the package, or ask for a legal review and update ALLOWED in scripts/sbom.mjs.");
      process.exit(1);
    }
    console.log(`License check passed for ${all.filter((p) => !p.dev && !p.optional).length} production packages.`);
    return;
  }
  const sbom = buildSbom();
  mkdirSync(join(root, "sbom"), { recursive: true });
  const out = join(root, "sbom", "openact.cdx.json");
  writeFileSync(out, JSON.stringify(sbom, null, 2) + "\n");
  console.log(`Wrote ${out} with ${sbom.components.length} components.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

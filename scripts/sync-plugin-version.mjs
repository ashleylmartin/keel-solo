#!/usr/bin/env node
// Keeps package.json version, plugin manifests, KIT_VERSION in scripts/keel.mjs,
// configVersion in dogfooded and worked-example configs, and byte-identical
// mirrors of scripts/keel.mjs in lockstep.
//
// With --check, changes nothing and exits 1 if any file differs.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");

const { version } = JSON.parse(
  readFileSync(join(repo, "package.json"), "utf8"),
);

const manifestPaths = [
  join(repo, "plugin.json"),
  join(repo, ".antigravity-plugin", "plugin.json"),
  join(repo, ".claude-plugin", "plugin.json"),
];

const keelSrcPath = join(repo, "scripts", "keel.mjs");
const mirrorPaths = [
  join(repo, "skills", "setup", "scripts", "keel.mjs"),
  join(repo, "skills", "doctor", "scripts", "keel.mjs"),
];
const configVersionPaths = [
  join(repo, ".agents", "context", "config.json"),
  join(repo, "examples", "reading-log", ".agents", "context", "config.json"),
];
if (existsSync(join(repo, ".agents", "context"))) {
  mirrorPaths.push(join(repo, ".agents", "context", "keel.mjs"));
}

let outOfSync = false;

function flagDrift(msg) {
  console.error(msg);
  outOfSync = true;
}

// 1. Sync version across manifests
for (const manifestPath of manifestPaths) {
  if (!existsSync(manifestPath)) {
    flagDrift(`Missing manifest: ${manifestPath}`);
    continue;
  }
  const source = readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(source);
  if (manifest.version === version) {
    console.log(`${manifestPath} version is ${version} — in sync`);
    continue;
  }
  if (checkOnly) {
    flagDrift(`${manifestPath} version is ${manifest.version}, package.json is ${version}.`);
    continue;
  }
  const updated = source.replace(/("version"\s*:\s*")[^"]*(")/, `$1${version}$2`);
  if (JSON.parse(updated).version !== version) {
    console.error(`Could not find a version field to replace in ${manifestPath}.`);
    process.exit(1);
  }
  writeFileSync(manifestPath, updated);
  console.log(`${manifestPath} version ${manifest.version} -> ${version}`);
}

// 2. Sync KIT_VERSION in scripts/keel.mjs
let keelSource = readFileSync(keelSrcPath, "utf8");
const kitMatch = keelSource.match(/export const KIT_VERSION = "([^"]+)";/);
if (!kitMatch) {
  console.error(`Could not find KIT_VERSION in ${keelSrcPath}.`);
  process.exit(1);
}
if (kitMatch[1] === version) {
  console.log(`${keelSrcPath} KIT_VERSION is ${version} — in sync`);
} else if (checkOnly) {
  flagDrift(`${keelSrcPath} KIT_VERSION is ${kitMatch[1]}, package.json is ${version}.`);
} else {
  keelSource = keelSource.replace(
    /export const KIT_VERSION = "[^"]+";/,
    `export const KIT_VERSION = "${version}";`,
  );
  writeFileSync(keelSrcPath, keelSource);
  console.log(`${keelSrcPath} KIT_VERSION ${kitMatch[1]} -> ${version}`);
}

// 3. Sync configVersion in dogfooded and example configs if present
for (const configPath of configVersionPaths) {
  if (!existsSync(configPath)) continue;
  const cfgSource = readFileSync(configPath, "utf8");
  const cfg = JSON.parse(cfgSource);
  if (cfg.configVersion === version) {
    console.log(`${configPath} configVersion is ${version} — in sync`);
  } else if (checkOnly) {
    flagDrift(`${configPath} configVersion is ${cfg.configVersion}, package.json is ${version}.`);
  } else {
    const updatedCfg = cfgSource.replace(
      /("configVersion"\s*:\s*")[^"]*(")/,
      `$1${version}$2`,
    );
    writeFileSync(configPath, updatedCfg);
    console.log(`${configPath} configVersion ${cfg.configVersion} -> ${version}`);
  }
}

// 4. Mirror scripts/keel.mjs byte-for-byte
const keelBytes = readFileSync(keelSrcPath);
for (const mirrorPath of mirrorPaths) {
  if (existsSync(mirrorPath) && readFileSync(mirrorPath).equals(keelBytes)) {
    console.log(`${mirrorPath} mirror — in sync`);
    continue;
  }
  if (checkOnly) {
    flagDrift(`${mirrorPath} is missing or out of sync with ${keelSrcPath}.`);
    continue;
  }
  mkdirSync(dirname(mirrorPath), { recursive: true });
  copyFileSync(keelSrcPath, mirrorPath);
  chmodSync(mirrorPath, 0o755);
  console.log(`${mirrorPath} synced from ${keelSrcPath}`);
}

if (checkOnly && outOfSync) {
  console.error("Run `npm run sync` to fix.");
  process.exit(1);
}

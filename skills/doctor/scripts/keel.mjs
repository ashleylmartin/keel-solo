#!/usr/bin/env node
// Keel Solo CLI — zero-dependency project context and drift-guard runtime.
// Runs standalone when vendored into <repo>/.agents/context/keel.mjs, or directly
// from the Keel Solo plugin (e.g. during setup or upgrade).
//
// Requires Node >= 18. Built-in node:* modules only.
//
// Subcommands:
//   status [repo-root]
//   check [repo-root]
//   doctor [repo-root] [--ci] [--json]
//   lock <acquire|release|check> [session-id] [repo-root]
//   hook <session-start|pre-compact> [repo-root]
//   upgrade [repo-root] [--plan|--apply]
//   help

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { hostname } from "node:os";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const KIT_VERSION = "1.0.0";

const CONTEXT_DIR = ".agents/context";
const CONFIG_REL = ".agents/context/config.json";
const LOCK_TTL_SECONDS = 1800;
const MAX_BULLET_CHARS = 300;
const POINTER_START = "<!-- keel:pointers:start -->";
const POINTER_END = "<!-- keel:pointers:end -->";
const PLAN_SCAN_DIRS = [
  ".agents/plans",
  "specs",
  "changes",
  "docs/plans",
];
const SECRET_FILE_RE = /^(?:\.npmrc|\.env(?:\..+)?)$/i;
const SECRET_TEMPLATE_RE = /^\.env\.(?:example|sample|template)$/i;
const ENV_KEY_RE = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/;

// ---------------------------------------------------------------------------
// Core helpers
// ---------------------------------------------------------------------------

function toPosix(p) {
  return p.replace(/\\/g, "/");
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function boundedRe(s, flags = "") {
  return new RegExp(`(?<!\\w)${escapeRe(s)}(?!\\w)`, flags);
}

export function globToRegExp(glob) {
  const g = toPosix(glob).replace(/^\.\//, "");
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*" && g[i + 1] === "*") {
      if (g[i + 2] === "/") {
        re += "(?:.*/)?";
        i += 2;
      } else {
        re += ".*";
        i += 1;
      }
    } else if (c === "/" && g[i + 1] === "*" && g[i + 2] === "*") {
      if (g[i + 3] === "/") {
        re += "(?:/.*)?/";
        i += 3;
      } else {
        re += "(?:/.*)?";
        i += 2;
      }
    } else if (c === "*") {
      re += "[^/]*";
    } else if (c === "?") {
      re += "[^/]";
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${re}$`);
}

function asArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function readTextSafe(absPath) {
  try {
    const buf = readFileSync(absPath);
    if (buf.includes(0)) return null; // binary file
    return buf.toString("utf8");
  } catch {
    return null;
  }
}

function readJsonSafe(absPath) {
  const raw = readTextSafe(absPath);
  if (raw == null) return { ok: false, error: "File missing or unreadable", data: null };
  try {
    return { ok: true, error: null, data: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${err.message}`, data: null };
  }
}

function lineOfIndex(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function countLines(text) {
  if (text.length === 0) return 0;
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) count++;
  }
  return text.endsWith("\n") ? count : count + 1;
}

function runGit(repoRoot, args) {
  try {
    const out = execFileSync("git", args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ok: true, stdout: out.trimEnd(), stderr: "" };
  } catch (err) {
    return {
      ok: false,
      stdout: (err.stdout ?? "").toString().trimEnd(),
      stderr: (err.stderr ?? "").toString().trimEnd(),
      status: err.status ?? 1,
    };
  }
}

function isGitRepo(repoRoot) {
  const res = runGit(repoRoot, ["rev-parse", "--is-inside-work-tree"]);
  return res.ok && res.stdout.trim() === "true";
}

function hasCommits(repoRoot) {
  return runGit(repoRoot, ["rev-parse", "--verify", "HEAD"]).ok;
}

function currentBranch(repoRoot) {
  const sym = runGit(repoRoot, ["symbolic-ref", "--short", "HEAD"]);
  if (sym.ok && sym.stdout.trim()) return sym.stdout.trim();
  const show = runGit(repoRoot, ["branch", "--show-current"]);
  if (show.ok && show.stdout.trim()) return show.stdout.trim();
  return hasCommits(repoRoot) ? "HEAD (detached)" : "main (unborn)";
}

function headShort(repoRoot) {
  if (!hasCommits(repoRoot)) return "unborn";
  const res = runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return res.ok ? res.stdout.trim() : "unknown";
}

function hasOrigin(repoRoot) {
  return runGit(repoRoot, ["remote", "get-url", "origin"]).ok;
}

function originUrl(repoRoot) {
  const res = runGit(repoRoot, ["remote", "get-url", "origin"]);
  return res.ok ? res.stdout.trim() : null;
}

function hasUpstream(repoRoot, branch) {
  if (!branch || branch.includes(" ")) return false;
  return runGit(repoRoot, ["rev-parse", "--verify", `origin/${branch}`]).ok;
}

function trackedFiles(repoRoot) {
  if (!isGitRepo(repoRoot)) return [];
  const res = runGit(repoRoot, ["ls-files", "-z"]);
  if (!res.ok || !res.stdout) return [];
  return res.stdout.split("\0").filter(Boolean).map(toPosix);
}

function isTracked(repoRoot, relPath) {
  if (!isGitRepo(repoRoot)) return false;
  return runGit(repoRoot, ["ls-files", "--error-unmatch", "--", relPath]).ok;
}

function isIgnoredByGit(repoRoot, relPath) {
  if (!isGitRepo(repoRoot)) return false;
  return runGit(repoRoot, ["check-ignore", "-q", "--", relPath]).ok;
}

function extractSessionState(memText) {
  if (!memText) return "";
  const lines = memText.split(/\r?\n/);
  let inSection = false;
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      inSection = line.trim() === "## Session State";
      continue;
    }
    if (inSection && /^- /.test(line)) {
      return line.replace(/^- /, "").trim();
    }
  }
  return "";
}

function listActivePlans(repoRoot, planSources) {
  const found = [];
  if (!planSources.length) return found;
  const candidates = new Set(trackedFiles(repoRoot));
  for (const glob of planSources) {
    const dirPart = toPosix(glob).split("*")[0].replace(/\/$/, "") || ".";
    const absDir = join(repoRoot, dirPart);
    if (!existsSync(absDir)) continue;
    try {
      for (const entry of readdirSync(absDir, { withFileTypes: true })) {
        if (entry.isFile()) {
          candidates.add(toPosix(dirPart === "." ? entry.name : `${dirPart}/${entry.name}`));
        }
      }
    } catch {
      // ignore unreadable dirs
    }
  }
  const regexes = planSources.map(globToRegExp);
  for (const rel of candidates) {
    if (rel.includes("/archive/")) continue;
    if (regexes.some((re) => re.test(rel))) found.push(rel);
  }
  return found.sort();
}

function scanPlanDirDrift(repoRoot) {
  const hits = [];
  for (const dir of PLAN_SCAN_DIRS) {
    const absDir = join(repoRoot, dir);
    if (!existsSync(absDir)) continue;
    try {
      const files = readdirSync(absDir, { withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => e.name);
      if (files.length > 0) hits.push({ dir, count: files.length, sample: files[0] });
    } catch {
      // ignore
    }
  }
  return hits;
}

// ---------------------------------------------------------------------------
// Config discovery
// ---------------------------------------------------------------------------

export function loadConfig(repoRoot) {
  const abs = join(repoRoot, CONFIG_REL);
  if (!existsSync(abs)) {
    return { found: false, valid: false, error: null, configPath: null };
  }
  const parsed = readJsonSafe(abs);
  if (!parsed.ok) {
    return { found: true, valid: false, error: `${CONFIG_REL}: ${parsed.error}`, configPath: CONFIG_REL };
  }
  const raw = parsed.data;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { found: true, valid: false, error: `${CONFIG_REL}: top-level value must be a JSON object.`, configPath: CONFIG_REL };
  }
  const config = {
    projectName: raw.projectName ?? "",
    configVersion: raw.configVersion ?? null,
    memoryMode: raw.memoryMode ?? "tracked",
    memoryFile: raw.memoryFile ?? "",
    memoryReadme: raw.memoryReadme ?? `${CONTEXT_DIR}/README.md`,
    budgetLines: raw.budgetLines ?? 80,
    ownershipDoc: raw.ownershipDoc ?? null,
    canonicalDocs: Array.isArray(raw.canonicalDocs) ? raw.canonicalDocs : [],
    planSources: Array.isArray(raw.planSources) ? raw.planSources : [],
    qualityGate: Array.isArray(raw.qualityGate) ? raw.qualityGate : [],
    driftRegistry: raw.driftRegistry ?? null,
    patternPromotionTarget: raw.patternPromotionTarget ?? "AGENTS.md",
    neverStage: Array.isArray(raw.neverStage) ? raw.neverStage : [],
    releaseNotesFile: raw.releaseNotesFile ?? null,
    commitFooter: raw.commitFooter ?? null,
  };
  return { found: true, valid: true, error: null, configPath: CONFIG_REL, contextDir: CONTEXT_DIR, raw, config };
}

// ---------------------------------------------------------------------------
// Memory budget & shape lints
// ---------------------------------------------------------------------------

export function lintMemory(repoRoot, config) {
  const issues = [];
  const memRel = config.memoryFile;
  if (!memRel) {
    return { exists: false, lines: 0, sessionBullets: 0, longBullets: [], issues: ["config.json is missing memoryFile."] };
  }
  const text = readTextSafe(join(repoRoot, memRel));
  if (text == null) {
    if (config.memoryMode === "local") {
      return { exists: false, lines: 0, sessionBullets: 0, longBullets: [], issues: [] };
    }
    return { exists: false, lines: 0, sessionBullets: 0, longBullets: [], issues: [`Memory file missing: ${memRel}`] };
  }

  const linesCount = countLines(text);
  const rawLines = text.split(/\r?\n/);
  let section = "";
  let sessionBullets = 0;
  const longBullets = [];
  let bulletLine = 0;
  let bulletLen = 0;

  const flushBullet = () => {
    if (bulletLine > 0 && bulletLen > MAX_BULLET_CHARS) {
      longBullets.push({ line: bulletLine, chars: bulletLen });
    }
    bulletLine = 0;
    bulletLen = 0;
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (/^##\s+/.test(line)) {
      flushBullet();
      section = line.trim();
      continue;
    }
    if (/^- /.test(line)) {
      flushBullet();
      if (section === "## Session State") sessionBullets++;
      bulletLine = i + 1;
      bulletLen = line.length;
    } else if (/^  +[^ ]/.test(line) && bulletLine > 0) {
      bulletLen += line.length;
    } else {
      flushBullet();
    }
  }
  flushBullet();

  if (linesCount > config.budgetLines) {
    issues.push(`MEMORY BUDGET: ${memRel} is ${linesCount} lines (budget: ${config.budgetLines}). Run wrap-up to synthesize.`);
  }
  if (sessionBullets > 1) {
    issues.push(`MEMORY DRIFT: ${memRel} has ${sessionBullets} bullets under "## Session State" (max 1 — replace each wrap, never append).`);
  }
  for (const lb of longBullets) {
    issues.push(`MEMORY SHAPE: ${memRel}:${lb.line} bullet is ${lb.chars} chars (max ${MAX_BULLET_CHARS}). Keep bullets to one concise sentence.`);
  }
  return { exists: true, lines: linesCount, sessionBullets, longBullets, issues };
}

// ---------------------------------------------------------------------------
// Secret-file & .env.example hygiene lints (names only — never read values)
// ---------------------------------------------------------------------------

function extractEnvKeys(text) {
  const keys = new Set();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(ENV_KEY_RE);
    if (m) keys.add(m[1]);
  }
  return keys;
}

export function lintEnvHygiene(repoRoot, { ci = false } = {}) {
  const errors = [];
  const warnings = [];

  for (const relPath of trackedFiles(repoRoot)) {
    const base = posix.basename(relPath);
    if (SECRET_FILE_RE.test(base) && !SECRET_TEMPLATE_RE.test(base)) {
      errors.push(
        `SECRET FILE TRACKED: ${relPath} is git-tracked — untrack it (\`git rm --cached ${relPath}\`), add it to .gitignore, and keep only variable names in .env.example.`,
      );
    }
  }

  if (!ci) {
    const inGit = isGitRepo(repoRoot);
    for (const f of [".env", ".env.local", ".npmrc"]) {
      if (!existsSync(join(repoRoot, f))) continue;
      if (inGit && !isTracked(repoRoot, f) && !isIgnoredByGit(repoRoot, f)) {
        warnings.push(
          `${f} exists locally and is not matched by .gitignore — add it to .gitignore so secrets are never committed accidentally.`,
        );
      }
    }

    const presentEnvFiles = [".env", ".env.local"].filter((f) => existsSync(join(repoRoot, f)));
    if (presentEnvFiles.length > 0) {
      const localKeys = new Set();
      for (const f of presentEnvFiles) {
        const text = readTextSafe(join(repoRoot, f));
        if (text == null) continue;
        for (const k of extractEnvKeys(text)) localKeys.add(k);
      }
      const templateFile = [".env.example", ".env.sample", ".env.template"].find((f) =>
        existsSync(join(repoRoot, f)),
      );
      if (!templateFile && localKeys.size > 0) {
        warnings.push(
          `Local ${presentEnvFiles.join("/")} exists without a tracked .env.example — create .env.example with variable names (empty values) so hosting deploys stay in sync.`,
        );
      } else if (templateFile) {
        const templateKeys = extractEnvKeys(readTextSafe(join(repoRoot, templateFile)) || "");
        const missing = [...localKeys].filter((k) => !templateKeys.has(k)).sort();
        if (missing.length > 0) {
          warnings.push(
            `Env var(s) in local ${presentEnvFiles.join("/")} missing from ${templateFile}: ${missing.join(", ")} (add names only, leave values empty).`,
          );
        }
      }
    }
  }

  return { errors, warnings };
}

// ---------------------------------------------------------------------------
// Import extraction for seamBoundaries (cross-language, regex/text-level)
// ---------------------------------------------------------------------------

function extractImports(relPath, content) {
  const ext = posix.extname(toPosix(relPath)).toLowerCase();
  const isJsTs = [".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".mts", ".cts"].includes(ext);
  const isPy = ext === ".py";
  const isGo = ext === ".go";
  const isRs = ext === ".rs";
  const results = [];
  const lines = content.split(/\r?\n/);

  let inGoImportBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    const trimmed = line.trim();

    if (isGo || !ext) {
      if (/^import\s*\(/.test(trimmed)) {
        inGoImportBlock = true;
        continue;
      }
      if (inGoImportBlock) {
        if (trimmed.startsWith(")")) {
          inGoImportBlock = false;
          continue;
        }
        const m = trimmed.match(/^(?:[A-Za-z0-9_.]+\s+)?"([^"]+)"/);
        if (m) results.push({ specifier: m[1], line: lineNo, lang: "go" });
        continue;
      }
      const goSingle = trimmed.match(/^import\s+(?:[A-Za-z0-9_.]+\s+)?"([^"]+)"/);
      if (goSingle) results.push({ specifier: goSingle[1], line: lineNo, lang: "go" });
    }

    if (isJsTs || !ext) {
      const patterns = [
        /\b(?:import|export)\s+(?:type\s+)?[^"'`;]*?\bfrom\s+["']([^"']+)["']/g,
        /^\s*\}\s*from\s+["']([^"']+)["']/g,
        /^\s*import\s+["']([^"']+)["']/g,
        /\brequire\(\s*["']([^"']+)["']\s*\)/g,
        /\bimport\(\s*["']([^"']+)["']\s*\)/g,
      ];
      for (const re of patterns) {
        for (const m of line.matchAll(re)) {
          results.push({ specifier: m[1], line: lineNo, lang: "js" });
        }
      }
    }

    if (isPy) {
      const pyFrom = trimmed.match(/^from\s+(\.*[\w.]+)\s+import\b/);
      if (pyFrom) results.push({ specifier: pyFrom[1], line: lineNo, lang: "py" });
      const pyImp = trimmed.match(/^import\s+(.+)$/);
      if (pyImp && !trimmed.startsWith('import "')) {
        for (const part of pyImp[1].split(",")) {
          const name = part.trim().split(/\s+as\s+/)[0].trim();
          if (name && /^[\w.]+$/.test(name)) {
            results.push({ specifier: name, line: lineNo, lang: "py" });
          }
        }
      }
    }

    if (isRs) {
      const rsUse = trimmed.match(/^(?:pub(?:\([^)]*\))?\s+)?use\s+([^;{]+)/);
      if (rsUse) results.push({ specifier: rsUse[1].trim(), line: lineNo, lang: "rs" });
      const rsExt = trimmed.match(/^extern\s+crate\s+(\w+)/);
      if (rsExt) results.push({ specifier: rsExt[1], line: lineNo, lang: "rs" });
    }
  }

  return results;
}

function resolveSpecifier(relPath, specifier, lang) {
  if (lang === "js" && (specifier.startsWith("./") || specifier.startsWith("../"))) {
    const dir = posix.dirname(toPosix(relPath));
    return posix.normalize(dir === "." ? specifier : `${dir}/${specifier}`).replace(/^\.\//, "");
  }
  return specifier;
}

function matchesForbid(rawSpec, resolvedSpec, forbidToken) {
  const f = toPosix(forbidToken).replace(/\/+$/, "");
  const fEsc = escapeRe(f);
  const segRe = new RegExp(`(?:^|/|::|\\.)${fEsc}(?:$|/|::|\\.)`);
  for (const s of [rawSpec, resolvedSpec]) {
    if (s === f) return true;
    if (s.startsWith(`${f}/`) || s.startsWith(`${f}.`) || s.startsWith(`${f}::`)) return true;
    if (segRe.test(s)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Drift-guard checks (5 check kinds)
// ---------------------------------------------------------------------------

export function runDriftChecks(repoRoot, config, registryRelPath) {
  const findings = [];
  const counts = {
    bannedSynonyms: 0,
    codeReferences: 0,
    valueAgreement: 0,
    seamBoundaries: 0,
    forbiddenPatterns: 0,
  };
  if (!registryRelPath) return { findings, counts, configured: false };

  const parsed = readJsonSafe(join(repoRoot, registryRelPath));
  if (!parsed.ok) {
    findings.push(`DRIFT REGISTRY: configured at ${registryRelPath} — ${parsed.error}`);
    return { findings, counts, configured: true };
  }
  const registry = parsed.data;
  const registryPosix = toPosix(registryRelPath);
  const ignoreRes = asArray(registry.ignore).map(globToRegExp);
  const isIgnored = (relPath) => {
    const p = toPosix(relPath);
    if (p === "CHANGELOG.md" || p.endsWith("/CHANGELOG.md")) return true;
    if (p === registryPosix) return true;
    return ignoreRes.some((re) => re.test(p));
  };

  const files = trackedFiles(repoRoot).filter((f) => !isIgnored(f));
  const contentCache = new Map();
  const contentOf = (rel) => {
    if (!contentCache.has(rel)) contentCache.set(rel, readTextSafe(join(repoRoot, rel)));
    return contentCache.get(rel);
  };

  // 1. bannedSynonyms
  for (const entry of asArray(registry.bannedSynonyms)) {
    counts.bannedSynonyms++;
    const { term, avoid = [], sourceDoc } = entry;
    const srcPosix = sourceDoc ? toPosix(sourceDoc) : null;
    for (const synonym of asArray(avoid)) {
      const wordRe = boundedRe(synonym, "i");
      for (const relPath of files) {
        if (srcPosix && relPath === srcPosix) continue;
        const content = contentOf(relPath);
        if (!content || !wordRe.test(content)) continue;
        const lines = content.split(/\r?\n/);
        const hitLine = lines.findIndex((l) => wordRe.test(l)) + 1;
        findings.push(
          `BANNED SYNONYM: "${synonym}" in ${relPath}:${hitLine || 1} — term "${term}"${sourceDoc ? ` (${sourceDoc})` : ""} avoids this.`,
        );
      }
    }
  }

  // 2. codeReferences
  for (const entry of asArray(registry.codeReferences)) {
    counts.codeReferences++;
    const { term, symbol, sourceDoc } = entry;
    const srcPosix = sourceDoc ? toPosix(sourceDoc) : null;
    const symbolRe = boundedRe(symbol);
    let found = false;
    for (const relPath of files) {
      if (srcPosix && relPath === srcPosix) continue;
      const content = contentOf(relPath);
      if (content && symbolRe.test(content)) {
        found = true;
        break;
      }
    }
    if (!found) {
      findings.push(
        `MISSING CODE REFERENCE: "${symbol}" for term "${term}"${sourceDoc ? ` (${sourceDoc})` : ""} has zero matches in tracked files.`,
      );
    }
  }

  // 3. valueAgreement
  for (const entry of asArray(registry.valueAgreement)) {
    counts.valueAgreement++;
    const { name, files: agreementFiles = [] } = entry;
    const values = [];
    for (const { path: filePath, pattern } of asArray(agreementFiles)) {
      const content = readTextSafe(join(repoRoot, filePath));
      if (content == null) {
        findings.push(`VALUE AGREEMENT: "${name}" expected ${filePath} to exist — not found.`);
        continue;
      }
      const match = content.match(new RegExp(pattern));
      if (!match) {
        findings.push(`VALUE AGREEMENT: "${name}" pattern found no match in ${filePath}.`);
        continue;
      }
      values.push({ path: filePath, value: match[1] ?? match[0] });
    }
    const distinct = new Set(values.map((v) => v.value));
    if (distinct.size > 1) {
      findings.push(
        `VALUE AGREEMENT: "${name}" disagrees — ${values.map((v) => `${v.path}=${v.value}`).join(", ")}`,
      );
    }
  }

  // 4. seamBoundaries
  for (const entry of asArray(registry.seamBoundaries)) {
    counts.seamBoundaries++;
    const { name, from, forbid = [], allow = [], importPattern, reason } = entry;
    const fromRes = asArray(from).map(globToRegExp);
    const allowRes = asArray(allow).map(globToRegExp);
    for (const relPath of files) {
      if (!fromRes.some((re) => re.test(relPath))) continue;
      if (allowRes.some((re) => re.test(relPath))) continue;
      const content = contentOf(relPath);
      if (!content) continue;
      let imports;
      if (importPattern) {
        imports = [];
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          for (const m of lines[i].matchAll(new RegExp(importPattern, "g"))) {
            imports.push({ specifier: m[1] ?? m[0], line: i + 1, lang: "custom" });
          }
        }
      } else {
        imports = extractImports(relPath, content);
      }
      for (const imp of imports) {
        const resolved = resolveSpecifier(relPath, imp.specifier, imp.lang);
        for (const forbidden of asArray(forbid)) {
          if (matchesForbid(imp.specifier, resolved, forbidden)) {
            findings.push(
              `SEAM BOUNDARY: "${name}" violated in ${relPath}:${imp.line} — imports "${imp.specifier}" (forbidden: "${forbidden}")${reason ? ` — ${reason}` : ""}`,
            );
            break;
          }
        }
      }
    }
  }

  // 5. forbiddenPatterns
  for (const entry of asArray(registry.forbiddenPatterns)) {
    counts.forbiddenPatterns++;
    const { name, files: fileGlobs, exclude = [], pattern, flags = "", reason, sourceDoc } = entry;
    const fileRes = asArray(fileGlobs).map(globToRegExp);
    const excludeRes = asArray(exclude).map(globToRegExp);
    const srcPosix = sourceDoc ? toPosix(sourceDoc) : null;
    const multiline = flags.includes("s") || pattern.includes("\\n");
    for (const relPath of files) {
      if (srcPosix && relPath === srcPosix) continue;
      if (!fileRes.some((re) => re.test(relPath))) continue;
      if (excludeRes.some((re) => re.test(relPath))) continue;
      const content = contentOf(relPath);
      if (!content) continue;

      if (multiline) {
        const re = new RegExp(pattern, flags);
        const m = content.match(re);
        if (m) {
          const lineNo = lineOfIndex(content, m.index ?? 0);
          findings.push(
            `FORBIDDEN PATTERN: "${name}" matched in ${relPath}:${lineNo}${reason ? ` — ${reason}` : ""}`,
          );
        }
      } else {
        const re = new RegExp(pattern, flags.replace(/g/g, ""));
        const lines = content.split(/\r?\n/);
        let hits = 0;
        for (let i = 0; i < lines.length; i++) {
          if (re.test(lines[i])) {
            hits++;
            if (hits <= 5) {
              findings.push(
                `FORBIDDEN PATTERN: "${name}" matched in ${relPath}:${i + 1}${reason ? ` — ${reason}` : ""}`,
              );
            }
          }
        }
        if (hits > 5) {
          findings.push(`FORBIDDEN PATTERN: "${name}" had ${hits - 5} more match(es) in ${relPath}.`);
        }
      }
    }
  }

  return { findings, counts, configured: true };
}

// ---------------------------------------------------------------------------
// Lock helpers (.git/keel.lock)
// ---------------------------------------------------------------------------

function gitLockPath(repoRoot) {
  if (!isGitRepo(repoRoot)) return null;
  const res = runGit(repoRoot, ["rev-parse", "--git-path", "keel.lock"]);
  if (!res.ok || !res.stdout.trim()) return null;
  const p = res.stdout.trim();
  return p.startsWith("/") ? p : resolve(repoRoot, p);
}

function readLock(lockAbs) {
  const text = readTextSafe(lockAbs);
  if (text == null) return null;
  const data = {};
  for (const line of text.split(/\r?\n/)) {
    const eq = line.indexOf("=");
    if (eq > 0) data[line.slice(0, eq)] = line.slice(eq + 1);
  }
  const now = Math.floor(Date.now() / 1000);
  const age = now - Number(data.epoch || 0);
  const live = data.host === hostname() && age < LOCK_TTL_SECONDS;
  return { ...data, age, live, raw: text.trim().replace(/\n/g, " ") };
}

function cmdLock(action, args) {
  let sessionId = null;
  let repoArg = ".";
  if (action === "release") {
    sessionId = args[0] ?? null;
    repoArg = args[1] ?? ".";
  } else {
    repoArg = args[0] ?? ".";
  }
  const repoRoot = resolve(repoArg);
  const lockAbs = gitLockPath(repoRoot);
  if (!lockAbs) {
    if (action === "acquire") console.log("SESSION_ID=");
    return 0;
  }

  if (action === "check") {
    const info = readLock(lockAbs);
    if (info) console.log(`${info.live ? "LIVE" : "STALE"} (${info.age}s old): ${info.raw}`);
    return 0;
  }

  if (action === "acquire") {
    const newId = randomBytes(6).toString("hex");
    const now = Math.floor(Date.now() / 1000);
    if (existsSync(lockAbs)) {
      const existing = readLock(lockAbs);
      if (existing && existing.live) {
        console.log(`NOTICE: another keel-solo session holds the lock: ${existing.raw}`);
      } else {
        try { unlinkSync(lockAbs); } catch { /* ignore */ }
      }
    }
    if (!existsSync(lockAbs)) {
      mkdirSync(dirname(lockAbs), { recursive: true });
      const started = new Date(now * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
      writeFileSync(lockAbs, `session=${newId}\nhost=${hostname()}\nepoch=${now}\nstarted=${started}\n`);
    }
    console.log(`SESSION_ID=${newId}`);
    return 0;
  }

  if (action === "release") {
    if (!sessionId || !existsSync(lockAbs)) return 0;
    const existing = readLock(lockAbs);
    if (existing && existing.session === sessionId) {
      try { unlinkSync(lockAbs); } catch { /* ignore */ }
    }
    return 0;
  }

  console.error("Usage: keel.mjs lock <acquire|release|check> [session-id] [repo-root]");
  return 2;
}

// ---------------------------------------------------------------------------
// Subcommand: check
// ---------------------------------------------------------------------------

function cmdCheck(repoArg) {
  const repoRoot = resolve(repoArg || ".");
  const loaded = loadConfig(repoRoot);
  if (!loaded.found) {
    console.log("keel-solo: no config found (.agents/context/config.json), skipping.");
    return 0;
  }
  if (!loaded.valid) {
    console.error(`keel-solo: invalid config — ${loaded.error}`);
    return 2;
  }

  const { config } = loaded;
  const drift = runDriftChecks(repoRoot, config, config.driftRegistry);
  const mem = lintMemory(repoRoot, config);
  const env = lintEnvHygiene(repoRoot, { ci: true });
  const allFindings = [...drift.findings, ...mem.issues, ...env.errors];

  if (allFindings.length === 0) {
    const memNote = mem.exists ? `${mem.lines}/${config.budgetLines} lines` : "local (absent)";
    console.log(`keel-solo: no drift found (memory OK: ${memNote}).`);
    return 0;
  }

  console.error(`keel-solo: ${allFindings.length} finding(s):`);
  for (const f of allFindings) console.error(`  - ${f}`);
  return 1;
}

// ---------------------------------------------------------------------------
// Subcommand: doctor
// ---------------------------------------------------------------------------

function checkArchitectureHasSeamRows(absPath) {
  const text = readTextSafe(absPath);
  if (!text) return false;
  const lines = text.split(/\r?\n/);
  let inSeams = false;
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      inSeams = /seam/i.test(line);
      continue;
    }
    if (!inSeams) continue;
    if (/^\|/.test(line) && !/^\|[\s-|]+\|$/.test(line) && !/^\| *Seam *\|/i.test(line)) {
      if (!/\[to sharpen|\[none yet/i.test(line)) return true;
    }
  }
  return false;
}

function checkDesignReferencesTokens(absPath) {
  const text = readTextSafe(absPath);
  if (!text) return false;
  return /\b[\w./-]+\.(?:css|scss|tokens\.json)\b|@theme/i.test(text);
}

function cmdDoctor(repoArg, flags) {
  const ci = flags.has("--ci");
  const json = flags.has("--json");
  const repoRoot = resolve(repoArg || ".");
  const loaded = loadConfig(repoRoot);
  const report = { errors: [], warnings: [], info: [], meta: { kitVersion: KIT_VERSION, ci } };

  if (!loaded.found) {
    report.errors.push("No keel-solo config found (.agents/context/config.json). Run /keel-solo:setup first.");
    return finishDoctor(report, ci, json);
  }
  if (!loaded.valid) {
    report.errors.push(loaded.error);
    return finishDoctor(report, ci, json);
  }

  const { config, configPath } = loaded;
  report.meta = {
    ...report.meta,
    projectName: config.projectName,
    configPath,
    configVersion: config.configVersion,
    memoryMode: config.memoryMode,
  };

  if (!config.projectName) report.errors.push("config.json: missing projectName.");
  if (!config.memoryFile) report.errors.push("config.json: missing memoryFile.");
  if (typeof config.budgetLines !== "number" || config.budgetLines <= 0) {
    report.errors.push("config.json: budgetLines must be a positive number.");
  }
  if (!["tracked", "local"].includes(config.memoryMode)) {
    report.errors.push(`config.json: invalid memoryMode "${config.memoryMode}" (expected "tracked" or "local").`);
  }
  if (!Array.isArray(loaded.raw.canonicalDocs)) {
    report.errors.push("config.json: canonicalDocs must be an array.");
  }

  if (!config.configVersion) {
    report.warnings.push(`configVersion missing (current keel-solo CLI is v${KIT_VERSION}). Run "keel.mjs upgrade --apply".`);
  } else if (config.configVersion !== KIT_VERSION) {
    report.warnings.push(`configVersion is v${config.configVersion} while keel-solo CLI is v${KIT_VERSION}. Run "keel.mjs upgrade --plan" to update.`);
  }

  for (const doc of config.canonicalDocs) {
    if (!doc?.path || !existsSync(join(repoRoot, doc.path))) {
      report.errors.push(`Dangling canonicalDocs path: ${doc?.path ?? "(empty)"}`);
    }
  }
  if (config.ownershipDoc && !existsSync(join(repoRoot, config.ownershipDoc))) {
    report.errors.push(`Dangling ownershipDoc path: ${config.ownershipDoc}`);
  }
  if (config.driftRegistry && !existsSync(join(repoRoot, config.driftRegistry))) {
    report.errors.push(`Dangling driftRegistry path: ${config.driftRegistry}`);
  }

  if (config.memoryFile && isGitRepo(repoRoot)) {
    const tracked = isTracked(repoRoot, config.memoryFile);
    if (config.memoryMode === "local") {
      if (tracked) {
        report.errors.push(`memoryMode is "local" but ${config.memoryFile} is git-tracked. Untrack it (git rm --cached) and add it to .gitignore.`);
      } else if (!isIgnoredByGit(repoRoot, config.memoryFile)) {
        report.warnings.push(`memoryMode is "local" and ${config.memoryFile} is not matched by .gitignore.`);
      }
    } else if (config.memoryMode === "tracked" && existsSync(join(repoRoot, config.memoryFile)) && !tracked) {
      report.warnings.push(`memoryMode is "tracked" but ${config.memoryFile} is not yet git-tracked.`);
    }
  }

  const mem = lintMemory(repoRoot, config);
  report.meta.memory = { exists: mem.exists, lines: mem.lines, budgetLines: config.budgetLines, sessionBullets: mem.sessionBullets };
  for (const issue of mem.issues) {
    if (config.memoryMode === "local") report.warnings.push(issue);
    else report.errors.push(issue);
  }

  const env = lintEnvHygiene(repoRoot, { ci });
  for (const err of env.errors) report.errors.push(err);
  for (const warn of env.warnings) report.warnings.push(warn);

  const agentsText = readTextSafe(join(repoRoot, "AGENTS.md"));
  if (agentsText == null) {
    report.errors.push("AGENTS.md missing — agents without the Keel Solo plugin won't auto-discover project context.");
  } else {
    const hasPointers =
      agentsText.includes(POINTER_START) ||
      (config.memoryFile && agentsText.includes(config.memoryFile));
    if (!hasPointers) {
      report.errors.push("AGENTS.md is missing the Keel Solo Context Pointer Block (<!-- keel:pointers:start -->).");
    }
  }

  if (agentsText != null) {
    const claudeText = readTextSafe(join(repoRoot, "CLAUDE.md"));
    if (claudeText != null) {
      const nonShimLines = claudeText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && l !== "@AGENTS.md");
      if (nonShimLines.length > 0) {
        report.errors.push("CLAUDE.md has content alongside AGENTS.md (shadows AGENTS.md in Claude Code unless replaced with @AGENTS.md).");
      } else {
        report.info.push("CLAUDE.md is a clean @AGENTS.md shim.");
      }
    }
    const geminiText = readTextSafe(join(repoRoot, "GEMINI.md"));
    if (geminiText != null && geminiText.trim() && !geminiText.includes("AGENTS.md")) {
      report.warnings.push("GEMINI.md exists alongside AGENTS.md without referencing AGENTS.md.");
    }
    const cursorRulesDir = join(repoRoot, ".cursor", "rules");
    if (existsSync(cursorRulesDir)) {
      try {
        if (readdirSync(cursorRulesDir).length > 0) {
          report.info.push(".cursor/rules/ detected alongside AGENTS.md — verify rules defer to AGENTS.md/canonical docs.");
        }
      } catch { /* ignore */ }
    }
    if (existsSync(join(repoRoot, ".github", "copilot-instructions.md"))) {
      report.info.push(".github/copilot-instructions.md detected alongside AGENTS.md — verify it defers to AGENTS.md.");
    }
  }

  if (config.planSources.length === 0) {
    for (const hit of scanPlanDirDrift(repoRoot)) {
      report.warnings.push(`planSources is empty but ${hit.dir} has ${hit.count} file(s) (e.g. ${hit.sample}).`);
    }
  }

  if (config.driftRegistry && existsSync(join(repoRoot, config.driftRegistry))) {
    const regParsed = readJsonSafe(join(repoRoot, config.driftRegistry));
    if (regParsed.ok && regParsed.data) {
      const reg = regParsed.data;
      const archDoc = config.canonicalDocs.find((d) => d.kind === "architecture");
      if (archDoc && asArray(reg.seamBoundaries).length === 0 && checkArchitectureHasSeamRows(join(repoRoot, archDoc.path))) {
        report.info.push(`Hint: ${archDoc.path} lists seams but seamBoundaries is empty — add declarative rules via codebase-design/drift-guard.`);
      }
      const designDoc = config.canonicalDocs.find((d) => d.kind === "design");
      if (designDoc && asArray(reg.forbiddenPatterns).length === 0 && checkDesignReferencesTokens(join(repoRoot, designDoc.path))) {
        report.info.push(`Hint: ${designDoc.path} references token files but forbiddenPatterns is empty — consider banning raw hex/escape hatches.`);
      }
    }
  }

  if (!ci) {
    const lockAbs = gitLockPath(repoRoot);
    if (lockAbs && existsSync(lockAbs)) {
      const info = readLock(lockAbs);
      if (info) {
        if (info.live) report.info.push(`Lock: LIVE (${info.age}s old) — ${info.raw}`);
        else report.warnings.push(`Stale lock file at ${lockAbs} (${info.age}s old) — safe to remove.`);
      }
    }
    if (isGitRepo(repoRoot)) {
      const url = originUrl(repoRoot);
      report.meta.remote = url;
      report.info.push(url ? `Remote: ${url}` : "Remote: none configured (local-only repo).");
    }
  }

  return finishDoctor(report, ci, json);
}

function finishDoctor(report, ci, json) {
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const title = report.meta.projectName ? `Keel Solo Doctor — ${report.meta.projectName}` : "Keel Solo Doctor";
    console.log(`## ${title} (v${report.meta.kitVersion}${ci ? ", CI mode" : ""})`);
    if (report.errors.length) {
      console.log("\nErrors:");
      for (const e of report.errors) console.log(`  [ERROR] ${e}`);
    }
    if (report.warnings.length) {
      console.log("\nWarnings:");
      for (const w of report.warnings) console.log(`  [WARN]  ${w}`);
    }
    if (report.info.length) {
      console.log("\nInfo:");
      for (const i of report.info) console.log(`  [INFO]  ${i}`);
    }
    if (!report.errors.length && !report.warnings.length) {
      console.log("\nAll checks clean.");
    }
  }
  return ci && report.errors.length > 0 ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Subcommand: status
// ---------------------------------------------------------------------------

function cmdStatus(repoArg) {
  const repoRoot = resolve(repoArg || ".");
  const loaded = loadConfig(repoRoot);
  if (!loaded.found) {
    console.log("Keel Solo is not configured in this repository yet. Run /keel-solo:setup to initialize.");
    return 0;
  }
  if (!loaded.valid) {
    console.error(`keel-solo: invalid config — ${loaded.error}`);
    return 2;
  }

  const { config, configPath } = loaded;
  const inGit = isGitRepo(repoRoot);
  const branch = inGit ? currentBranch(repoRoot) : "not a git repo";
  const head = inGit ? headShort(repoRoot) : "n/a";
  let sync = "no git";
  if (inGit) {
    if (!hasOrigin(repoRoot)) sync = "no remote";
    else if (!hasCommits(repoRoot)) sync = "unborn (no commits yet)";
    else if (!hasUpstream(repoRoot, branch)) sync = "no upstream branch yet";
    else {
      const counts = runGit(repoRoot, ["rev-list", "--left-right", "--count", `HEAD...origin/${branch}`]);
      if (!counts.ok) sync = "unknown";
      else {
        const [ahead, behind] = counts.stdout.split(/\s+/).map(Number);
        if (ahead === 0 && behind === 0) sync = "up to date";
        else if (ahead > 0 && behind === 0) sync = `ahead ${ahead}`;
        else if (ahead === 0 && behind > 0) sync = `behind ${behind}`;
        else sync = `diverged (+${ahead} / -${behind})`;
      }
    }
  }

  const memText = config.memoryFile ? readTextSafe(join(repoRoot, config.memoryFile)) : null;
  const memLines = memText != null ? countLines(memText) : 0;
  const sessionState = extractSessionState(memText);
  const plans = listActivePlans(repoRoot, config.planSources);
  const driftCount = (() => {
    if (!config.driftRegistry) return "not enabled";
    const parsed = readJsonSafe(join(repoRoot, config.driftRegistry));
    if (!parsed.ok || !parsed.data) return "missing/invalid";
    const d = parsed.data;
    const total =
      asArray(d.bannedSynonyms).length +
      asArray(d.codeReferences).length +
      asArray(d.valueAgreement).length +
      asArray(d.seamBoundaries).length +
      asArray(d.forbiddenPatterns).length;
    return `${total} rule(s) (${config.driftRegistry})`;
  })();

  console.log(`Project: ${config.projectName} (${configPath})`);
  console.log(`Git: ${branch} @ ${head} (${sync})`);
  console.log(`Memory: ${config.memoryMode} — ${config.memoryFile} (${memText != null ? `${memLines}/${config.budgetLines} lines` : "absent — will seed on start/wrap"})`);
  if (sessionState) console.log(`Session State: ${sessionState}`);
  console.log(`Canonical docs: ${config.canonicalDocs.map((d) => `${d.path}${d.kind ? ` [${d.kind}]` : ""}`).join(", ") || "none"}`);
  console.log(`Drift-guard: ${driftCount}`);
  console.log(`Active plans: ${plans.length ? plans.join(", ") : config.planSources.length ? "none" : "not configured"}`);
  return 0;
}

// ---------------------------------------------------------------------------
// Subcommand: hook
// ---------------------------------------------------------------------------

function cmdHook(kind, repoArg) {
  const repoRoot = resolve(repoArg || ".");
  const loaded = loadConfig(repoRoot);
  if (!loaded.found || !loaded.valid) return 0;
  const { config } = loaded;

  if (kind === "pre-compact") {
    console.log(
      `keel-solo: before compacting, if active work or Next items changed, update the single Session State bullet in ${config.memoryFile}.`,
    );
    return 0;
  }

  if (kind === "session-start") {
    let status = "no remote";
    const branch = isGitRepo(repoRoot) ? currentBranch(repoRoot) : "unknown";
    if (isGitRepo(repoRoot) && hasOrigin(repoRoot) && hasCommits(repoRoot)) {
      runGit(repoRoot, ["fetch", "origin", "--quiet"]);
      if (!hasUpstream(repoRoot, branch)) {
        status = "no upstream branch yet";
      } else {
        const localHead = runGit(repoRoot, ["rev-parse", "HEAD"]).stdout.trim();
        const remoteHead = runGit(repoRoot, ["rev-parse", `origin/${branch}`]).stdout.trim();
        if (localHead === remoteHead) {
          status = "up to date";
        } else {
          const ff = runGit(repoRoot, ["merge", "--ff-only", `origin/${branch}`, "--quiet"]);
          status = ff.ok ? "fast-forwarded" : "diverged or local-ahead — run session-start";
        }
      }
    } else if (isGitRepo(repoRoot) && !hasCommits(repoRoot)) {
      status = "unborn (no commits yet)";
    }
    const memText = readTextSafe(join(repoRoot, config.memoryFile));
    const state = extractSessionState(memText);
    console.log(`keel-solo: ${branch} (${status}).`);
    if (state) console.log(`Last session: ${state}`);
    return 0;
  }

  console.error("Usage: keel.mjs hook <session-start|pre-compact> [repo-root]");
  return 2;
}

// ---------------------------------------------------------------------------
// Pointer block & Subcommand: upgrade
// ---------------------------------------------------------------------------

export function buildPointerBlock(config) {
  const lines = [
    POINTER_START,
    "## Project Context & Standing Discipline (Keel Solo)",
    "",
    `- **Session memory (${config.memoryMode}):** \`${config.memoryFile}\` (max ${config.budgetLines} lines; single Session State bullet).`,
  ];
  if (config.ownershipDoc) lines.push(`- **Knowledge map:** \`${config.ownershipDoc}\`.`);
  for (const doc of config.canonicalDocs) {
    if (doc.path === "AGENTS.md" || doc.path === config.ownershipDoc) continue;
    lines.push(`- **${doc.kind ? `${doc.kind}: ` : ""}\`${doc.path}\`** — ${doc.owns}.`);
  }
  lines.push("- **CLI checks (no plugin needed):** `node .agents/context/keel.mjs status` | `node .agents/context/keel.mjs check`");
  lines.push("");
  lines.push('Standing discipline: read relevant canonical docs before building UI, domain models, or integrations; route all data access through the data seam in `ARCHITECTURE.md` (never silently fall back to fake data on live errors), route AI/LLM calls through the AI seam (`src/ai/`) with server-only keys and bounded retries/tokens, and verify auth on the server when login is enabled (never roll custom auth). Explain any new seam, security boundary, or trade-off in 1–2 plain-English sentences ("the why"). If a doc is still a skeleton, a request crosses an undeclared boundary/term/token rule, or a fix fails twice and risks bending a seam, pause, explain in plain English, and clarify before editing more files. Add or update contract tests at data/auth/AI seams when behavior changes, and run `node .agents/context/keel.mjs check` after edits touching UI, imports, or domain terms.');
  lines.push(POINTER_END);
  return lines.join("\n");
}

function cmdUpgrade(repoArg, flags) {
  const apply = flags.has("--apply");
  const repoRoot = resolve(repoArg || ".");
  const selfPath = fileURLToPath(import.meta.url);
  const loaded = loadConfig(repoRoot);

  if (!loaded.found) {
    console.error("keel-solo upgrade: no config found (.agents/context/config.json). Run /keel-solo:setup first.");
    return 1;
  }
  if (!loaded.valid) {
    console.error(`keel-solo upgrade: invalid config — ${loaded.error}`);
    return 2;
  }

  const vendoredAbs = join(repoRoot, CONTEXT_DIR, "keel.mjs");
  const vendoredText = readTextSafe(vendoredAbs);
  const vendoredMatch = vendoredText?.match(/export const KIT_VERSION = "([^"]+)"/);
  const vendoredVer = vendoredMatch ? vendoredMatch[1] : null;
  const needsCli = vendoredVer !== KIT_VERSION;
  const needsCfg = loaded.config.configVersion !== KIT_VERSION;

  if (!needsCli && !needsCfg) {
    console.log(`keel-solo upgrade: vendored keel.mjs and configVersion are already v${KIT_VERSION}. Nothing to do.`);
    return 0;
  }

  console.log(
    `keel-solo upgrade: vendored keel.mjs is ${vendoredVer ?? "missing"}, configVersion is ${loaded.config.configVersion ?? "missing"} (current: v${KIT_VERSION}).`,
  );

  if (!apply) {
    const pending = [];
    if (needsCli) pending.push(`${CONTEXT_DIR}/keel.mjs`);
    if (needsCfg) pending.push(`${CONFIG_REL} configVersion`);
    console.log(`Planned updates: ${pending.join(", ")} -> v${KIT_VERSION}.`);
    console.log("Re-run with --apply to apply updates.");
    return 0;
  }

  if (needsCli) {
    mkdirSync(dirname(vendoredAbs), { recursive: true });
    copyFileSync(selfPath, vendoredAbs);
    chmodSync(vendoredAbs, 0o755);
    console.log(`Updated ${CONTEXT_DIR}/keel.mjs -> v${KIT_VERSION}.`);
  }
  if (needsCfg) {
    const updatedCfg = { ...loaded.raw, configVersion: KIT_VERSION };
    writeFileSync(join(repoRoot, CONFIG_REL), JSON.stringify(updatedCfg, null, 2) + "\n");
    console.log(`Updated ${CONFIG_REL} configVersion -> v${KIT_VERSION}.`);
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Subcommand: help
// ---------------------------------------------------------------------------

function cmdHelp() {
  console.log(`Keel Solo v${KIT_VERSION} — zero-dependency project context & drift-guard CLI

Usage:
  node .agents/context/keel.mjs <command> [args]

Commands:
  status [repo-root]                        Summary of git sync, memory budget, docs, plans, drift rules
  check [repo-root]                         Run 5 drift-guard checks, secret-file guard & memory lints
  doctor [repo-root] [--ci] [--json]        Audit config, pointers, shadows, env hygiene, locks, hints
  lock <acquire|release|check> [id] [root]  Manage advisory .git/keel.lock
  hook <session-start|pre-compact> [root]   Deterministic hook entrypoints
  upgrade [repo-root] [--plan|--apply]      Refresh vendored .agents/context/keel.mjs and configVersion
  help                                      Show this help

Typical workflow:
  1. First time: /keel-solo:setup (guided plain-English setup + AGENTS.md pointers)
  2. Build right away (running /keel-solo:session-start is optional on Day 1)
  3. End of session: /keel-solo:wrap-up (or "wrap lite" / "sprint wrap")
  4. Anytime something feels off: /keel-solo:doctor`);
  return 0;
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------

function main(argv) {
  const cmd = argv[0] ?? "help";
  const rest = argv.slice(1);
  const flags = new Set(rest.filter((a) => a.startsWith("--")));
  const positional = rest.filter((a) => !a.startsWith("--"));

  switch (cmd) {
    case "status":
      return cmdStatus(positional[0]);
    case "check":
      return cmdCheck(positional[0]);
    case "doctor":
      return cmdDoctor(positional[0], flags);
    case "lock":
      return cmdLock(positional[0], positional.slice(1));
    case "hook":
      return cmdHook(positional[0], positional[1]);
    case "upgrade":
      return cmdUpgrade(positional[0], flags);
    case "help":
    case "--help":
    case "-h":
      return cmdHelp();
    default:
      console.error(`keel-solo: unknown command "${cmd}". Run "help" for usage.`);
      return 2;
  }
}

const isMain = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  process.exit(main(process.argv.slice(2)));
}

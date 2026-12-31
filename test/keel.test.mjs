import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  KIT_VERSION,
  buildPointerBlock,
  lintEnvHygiene,
  lintMemory,
  loadConfig,
  runDriftChecks,
} from "../scripts/keel.mjs";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KEEL_BIN = join(REPO_ROOT, "scripts", "keel.mjs");

function makeTempDir(prefix = "keel-solo-test-") {
  return mkdtempSync(join(tmpdir(), prefix));
}

function writeFiles(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
}

function git(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function initGitRepo(root, { commit = true } = {}) {
  git(root, ["init", "-b", "main"]);
  git(root, ["config", "user.email", "test@example.com"]);
  git(root, ["config", "user.name", "Test User"]);
  if (commit) {
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "initial"]);
  }
}

function runKeel(args, cwd = REPO_ROOT) {
  return spawnSync(process.execPath, [KEEL_BIN, ...args], {
    cwd,
    encoding: "utf8",
  });
}

function baseConfig(overrides = {}) {
  return {
    projectName: "demo-app",
    configVersion: KIT_VERSION,
    memoryMode: "tracked",
    memoryFile: ".agents/context/memory.md",
    memoryReadme: ".agents/context/README.md",
    budgetLines: 80,
    ownershipDoc: "docs/KNOWLEDGE_MAP.md",
    canonicalDocs: [
      { path: "AGENTS.md", owns: "commands, conventions, standing discipline" },
      { path: "CONTEXT.md", owns: "domain vocabulary", kind: "vocabulary" },
      { path: "ARCHITECTURE.md", owns: "module seams", kind: "architecture" },
      { path: "docs/KNOWLEDGE_MAP.md", owns: "doc ownership" },
    ],
    planSources: [],
    qualityGate: ["node .agents/context/keel.mjs check"],
    driftRegistry: ".agents/context/drift-registry.json",
    patternPromotionTarget: "AGENTS.md",
    neverStage: [".env", ".env.local", ".npmrc"],
    releaseNotesFile: null,
    commitFooter: null,
    ...overrides,
  };
}

function emptyRegistry() {
  return {
    ignore: [],
    bannedSynonyms: [],
    codeReferences: [],
    valueAgreement: [],
    seamBoundaries: [],
    forbiddenPatterns: [],
  };
}

function seedMinimalRepo(root, { config = baseConfig(), registry = emptyRegistry(), memory = null, commit = true } = {}) {
  const memText =
    memory ??
    `# demo-app — project memory\n\n## Session State\n- 2026-12-31 (\`main\`): ready.\n\n## Gotchas\n- [none yet]\n`;
  writeFiles(root, {
    "AGENTS.md": `# demo-app\n\n${buildPointerBlock(config)}\n`,
    "CONTEXT.md": "# Domain\n\n| Term | Definition | Avoid |\n|---|---|---|\n",
    "ARCHITECTURE.md": "# Arch\n\n## Module Seams & Contracts\n\n| Seam | Interface |\n|---|---|\n| Data | `src/data/` |\n",
    "docs/KNOWLEDGE_MAP.md": "# Map\n",
    ".agents/context/config.json": JSON.stringify(config, null, 2) + "\n",
    ".agents/context/drift-registry.json": JSON.stringify(registry, null, 2) + "\n",
    ".agents/context/README.md": "# Memory\n",
    [config.memoryFile]: memText,
  });
  initGitRepo(root, { commit });
}

function extractJsonBlock(mdText, heading) {
  const idx = mdText.indexOf(heading);
  assert.ok(idx >= 0, `Missing heading "${heading}"`);
  const after = mdText.slice(idx);
  const match = after.match(/```json\s*\n([\s\S]*?)\n```/);
  assert.ok(match, `Missing JSON block under "${heading}"`);
  return JSON.parse(match[1]);
}

function assertNoBraceGlobs(rule, label) {
  for (const field of ["files", "exclude", "from", "allow"]) {
    if (!Array.isArray(rule[field])) continue;
    for (const g of rule[field]) {
      assert.ok(!g.includes("{") && !g.includes("}"), `${label}.${field} must not use brace globs: ${g}`);
    }
  }
}

test("1. config discovery finds valid config and reports absent cleanly", () => {
  const emptyDir = makeTempDir();
  const configuredDir = makeTempDir();
  try {
    assert.deepEqual(loadConfig(emptyDir).found, false);
    const statusEmpty = runKeel(["status", emptyDir]);
    assert.equal(statusEmpty.status, 0);
    assert.match(statusEmpty.stdout, /\/keel-solo:setup/);

    seedMinimalRepo(configuredDir);
    const loaded = loadConfig(configuredDir);
    assert.equal(loaded.found, true);
    assert.equal(loaded.valid, true);
    assert.equal(loaded.config.projectName, "demo-app");
    assert.equal(loaded.config.configVersion, KIT_VERSION);
  } finally {
    rmSync(emptyDir, { recursive: true, force: true });
    rmSync(configuredDir, { recursive: true, force: true });
  }
});

test("2. unborn HEAD and no-remote repo succeed cleanly across CLI commands", () => {
  const root = makeTempDir();
  try {
    seedMinimalRepo(root, { commit: false });
    git(root, ["add", "."]);

    const status = runKeel(["status", root]);
    assert.equal(status.status, 0, status.stderr);
    assert.match(status.stdout, /no remote|unborn/);

    const check = runKeel(["check", root]);
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /no drift found/);

    const doctor = runKeel(["doctor", root, "--ci"]);
    assert.equal(doctor.status, 0, doctor.stdout + doctor.stderr);

    const lockAcq = runKeel(["lock", "acquire", root]);
    assert.equal(lockAcq.status, 0);
    const sid = lockAcq.stdout.match(/SESSION_ID=(\S+)/)?.[1];
    assert.ok(sid);
    assert.equal(runKeel(["lock", "release", sid, root]).status, 0);

    const hookStart = runKeel(["hook", "session-start", root]);
    assert.equal(hookStart.status, 0);
    assert.match(hookStart.stdout, /no remote|unborn/);

    const hookCompact = runKeel(["hook", "pre-compact", root]);
    assert.equal(hookCompact.status, 0);
    assert.match(hookCompact.stdout, /Session State/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("3. drift-guard catches bannedSynonyms, codeReferences, and valueAgreement", () => {
  const root = makeTempDir();
  try {
    const registry = {
      ...emptyRegistry(),
      bannedSynonyms: [{ term: "Highlight", avoid: ["SavedQuote"], sourceDoc: "CONTEXT.md" }],
      codeReferences: [{ term: "MAX_RETRIES", symbol: "MAX_RETRIES", sourceDoc: "ARCHITECTURE.md" }],
      valueAgreement: [
        {
          name: "app-ver",
          files: [
            { path: "a.json", pattern: "\"version\"\\s*:\\s*\"([^\"]+)\"" },
            { path: "b.json", pattern: "\"version\"\\s*:\\s*\"([^\"]+)\"" },
          ],
        },
      ],
    };
    writeFiles(root, {
      "src/note.ts": "export const x = 'SavedQuote';\n",
      "a.json": '{"version":"1.0.0"}\n',
      "b.json": '{"version":"2.0.0"}\n',
    });
    seedMinimalRepo(root, { registry });
    const res = runDriftChecks(root, loadConfig(root).config, ".agents/context/drift-registry.json");
    assert.ok(res.findings.some((f) => f.includes("BANNED SYNONYM") && f.includes("SavedQuote")));
    assert.ok(res.findings.some((f) => f.includes("MISSING CODE REFERENCE") && f.includes("MAX_RETRIES")));
    assert.ok(res.findings.some((f) => f.includes("VALUE AGREEMENT") && f.includes("app-ver")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("4. drift-guard seamBoundaries works across JS/TS, Python, Go, Rust without matching plain export", () => {
  const root = makeTempDir();
  try {
    const registry = {
      ...emptyRegistry(),
      seamBoundaries: [
        {
          name: "ui-no-db",
          from: ["src/**"],
          forbid: ["src/data", "sqlite3", "github.com/jackc/pgx", "rusqlite"],
          allow: ["src/allowed/**"],
          reason: "Use service seam.",
        },
      ],
    };
    writeFiles(root, {
      "src/ui/view.ts": "import { load } from '../data/repo';\nexport const clean = 'src/data';\n",
      "src/ui/safe.ts": "export const info = 'export from nothing';\n",
      "src/allowed/ok.ts": "import { load } from '../data/repo';\n",
      "src/app.py": "import sqlite3\n",
      "src/main.go": "package main\nimport (\n  \"github.com/jackc/pgx\"\n)\n",
      "src/lib.rs": "use rusqlite::Connection;\n",
    });
    seedMinimalRepo(root, { registry });
    const res = runDriftChecks(root, loadConfig(root).config, ".agents/context/drift-registry.json");
    assert.equal(res.findings.length, 4, res.findings.join("\n"));
    assert.ok(res.findings.some((f) => f.includes("src/ui/view.ts")));
    assert.ok(res.findings.some((f) => f.includes("src/app.py")));
    assert.ok(res.findings.some((f) => f.includes("src/main.go")));
    assert.ok(res.findings.some((f) => f.includes("src/lib.rs")));
    assert.ok(!res.findings.some((f) => f.includes("src/ui/safe.ts")));
    assert.ok(!res.findings.some((f) => f.includes("src/allowed/ok.ts")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("5. drift-guard forbiddenPatterns flags raw hex outside tokens file", () => {
  const root = makeTempDir();
  try {
    const registry = {
      ...emptyRegistry(),
      forbiddenPatterns: [
        {
          name: "no-raw-hex-in-ui",
          files: ["src/**/*.css", "src/**/*.tsx"],
          exclude: ["src/styles/tokens.css"],
          pattern: "#[0-9a-fA-F]{3,8}\\b",
          reason: "Use semantic tokens.",
        },
      ],
    };
    writeFiles(root, {
      "src/styles/tokens.css": ":root { --ink: #112233; }\n",
      "src/ui/button.css": ".btn { color: #ff00aa; }\n",
    });
    seedMinimalRepo(root, { registry });
    const res = runDriftChecks(root, loadConfig(root).config, ".agents/context/drift-registry.json");
    assert.equal(res.findings.length, 1);
    assert.match(res.findings[0], /src\/ui\/button\.css:1/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("6. memory budget, shape lints, and local memoryMode", () => {
  const root = makeTempDir();
  try {
    const longBullet = `- ${"a".repeat(310)}`;
    const mem = `# mem\n\n## Session State\n- one\n- two\n\n## Gotchas\n${longBullet}\n` + "\n".repeat(85);
    const cfg = baseConfig({ budgetLines: 80 });
    seedMinimalRepo(root, { config: cfg, memory: mem });
    const lint = lintMemory(root, cfg);
    assert.ok(lint.issues.some((i) => i.includes("MEMORY BUDGET")));
    assert.ok(lint.issues.some((i) => i.includes("MEMORY DRIFT")));
    assert.ok(lint.issues.some((i) => i.includes("MEMORY SHAPE")));

    const localRoot = makeTempDir();
    try {
      const localCfg = baseConfig({
        memoryMode: "local",
        memoryFile: ".agents/context/memory.local.md",
      });
      writeFiles(localRoot, { ".gitignore": ".agents/context/memory.local.md\n" });
      writeFiles(localRoot, {
        "AGENTS.md": `# demo\n\n${buildPointerBlock(localCfg)}\n`,
        "CONTEXT.md": "# Domain\n",
        "ARCHITECTURE.md": "# Arch\n",
        "docs/KNOWLEDGE_MAP.md": "# Map\n",
        ".agents/context/config.json": JSON.stringify(localCfg, null, 2) + "\n",
        ".agents/context/drift-registry.json": JSON.stringify(emptyRegistry(), null, 2) + "\n",
        ".agents/context/README.md": "# Memory\n",
      });
      initGitRepo(localRoot);
      const localLint = lintMemory(localRoot, localCfg);
      assert.equal(localLint.exists, false);
      assert.equal(localLint.issues.length, 0);
      assert.equal(runKeel(["check", localRoot]).status, 0);
    } finally {
      rmSync(localRoot, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("7. doctor --ci checks AGENTS.md pointers, CLAUDE.md shadow vs shim, and GEMINI.md warning", () => {
  const root = makeTempDir();
  try {
    seedMinimalRepo(root);
    writeFiles(root, {
      "CLAUDE.md": "Duplicate rules here\n",
      "GEMINI.md": "Separate gemini instructions\n",
    });
    git(root, ["add", "."]);
    const bad = runKeel(["doctor", root, "--ci", "--json"]);
    assert.equal(bad.status, 1);
    const badJson = JSON.parse(bad.stdout);
    assert.ok(badJson.errors.some((e) => e.includes("CLAUDE.md")));
    assert.ok(badJson.warnings.some((w) => w.includes("GEMINI.md")));

    writeFiles(root, {
      "CLAUDE.md": "@AGENTS.md\n",
      "GEMINI.md": "See AGENTS.md for project rules.\n",
    });
    git(root, ["add", "."]);
    const good = runKeel(["doctor", root, "--ci", "--json"]);
    assert.equal(good.status, 0);
    const goodJson = JSON.parse(good.stdout);
    assert.ok(goodJson.info.some((i) => i.includes("CLAUDE.md is a clean @AGENTS.md shim")));
    assert.ok(!goodJson.warnings.some((w) => w.includes("GEMINI.md")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("8. advisory lock handles acquire, contention notice, own-session release, and expired TTL", () => {
  const root = makeTempDir();
  try {
    seedMinimalRepo(root);
    const a1 = runKeel(["lock", "acquire", root]);
    assert.equal(a1.status, 0);
    const sid1 = a1.stdout.match(/SESSION_ID=(\S+)/)?.[1];
    assert.ok(sid1);

    const a2 = runKeel(["lock", "acquire", root]);
    assert.match(a2.stdout, /NOTICE: another keel-solo session holds the lock/);

    // Releasing with wrong id leaves lock intact
    runKeel(["lock", "release", "wrong-id", root]);
    assert.match(runKeel(["lock", "check", root]).stdout, /^LIVE/);

    // Releasing with own id clears it
    runKeel(["lock", "release", sid1, root]);
    assert.equal(runKeel(["lock", "check", root]).stdout.trim(), "");

    // Expired TTL is replaced cleanly
    const lockPath = join(root, ".git", "keel.lock");
    writeFileSync(lockPath, `session=old\nhost=other\nepoch=1\nstarted=1970-01-01T00:00:01Z\n`);
    assert.match(runKeel(["lock", "check", root]).stdout, /^STALE/);
    const a3 = runKeel(["lock", "acquire", root]);
    assert.doesNotMatch(a3.stdout, /NOTICE:/);
    assert.match(runKeel(["lock", "check", root]).stdout, /^LIVE/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("9. upgrade --plan and --apply refresh vendored keel.mjs and configVersion idempotently", () => {
  const root = makeTempDir();
  try {
    const staleCfg = baseConfig({ configVersion: "0.9.0" });
    seedMinimalRepo(root, { config: staleCfg });
    writeFiles(root, {
      ".agents/context/keel.mjs": 'export const KIT_VERSION = "0.9.0";\n',
    });

    const plan = runKeel(["upgrade", root, "--plan"]);
    assert.equal(plan.status, 0);
    assert.match(plan.stdout, /Planned updates:/);
    assert.equal(JSON.parse(readFileSync(join(root, ".agents/context/config.json"), "utf8")).configVersion, "0.9.0");

    const apply = runKeel(["upgrade", root, "--apply"]);
    assert.equal(apply.status, 0);
    assert.equal(JSON.parse(readFileSync(join(root, ".agents/context/config.json"), "utf8")).configVersion, KIT_VERSION);
    assert.ok(readFileSync(join(root, ".agents/context/keel.mjs")).equals(readFileSync(KEEL_BIN)));

    // CLI-current but configVersion stale
    writeFiles(root, {
      ".agents/context/config.json": JSON.stringify(baseConfig({ configVersion: "0.9.5" }), null, 2) + "\n",
    });
    const applyCfgOnly = runKeel(["upgrade", root, "--apply"]);
    assert.equal(applyCfgOnly.status, 0);
    assert.equal(JSON.parse(readFileSync(join(root, ".agents/context/config.json"), "utf8")).configVersion, KIT_VERSION);

    // Idempotent second run
    const noop = runKeel(["upgrade", root, "--apply"]);
    assert.equal(noop.status, 0);
    assert.match(noop.stdout, /Nothing to do\./);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("10. packaging conformance: Agent Plugins 1.0.0, 11 self-contained skills, banner, README", () => {
  const plugin = JSON.parse(readFileSync(join(REPO_ROOT, "plugin.json"), "utf8"));
  const claudePlugin = JSON.parse(readFileSync(join(REPO_ROOT, ".claude-plugin", "plugin.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));

  const allowedKeys = new Set([
    "$schema",
    "name",
    "displayName",
    "version",
    "description",
    "author",
    "repository",
    "license",
    "keywords",
  ]);
  for (const key of Object.keys(plugin)) {
    assert.ok(allowedKeys.has(key), `Unexpected key in plugin.json: ${key}`);
  }
  assert.equal(plugin.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  assert.equal(plugin.name, "keel-solo");
  assert.equal(plugin.version, pkg.version);
  assert.equal(claudePlugin.name, "keel-solo");
  assert.equal(claudePlugin.version, pkg.version);
  assert.equal(KIT_VERSION, pkg.version);

  const rootEntries = readdirSync(REPO_ROOT);
  const pluginDirs = rootEntries.filter((e) => e.endsWith("-plugin")).sort();
  assert.deepEqual(pluginDirs, [".antigravity-plugin", ".claude-plugin"]);

  const agyPlugin = JSON.parse(readFileSync(join(REPO_ROOT, ".antigravity-plugin", "plugin.json"), "utf8"));
  assert.equal(agyPlugin.name, "keel-solo");
  assert.equal(agyPlugin.displayName, "Keel Solo");
  assert.equal(agyPlugin.version, pkg.version);
  assert.equal(agyPlugin.logo, "assets/icon.png");
  assert.ok(
    Array.isArray(agyPlugin.suggestedPrompts) &&
      agyPlugin.suggestedPrompts.length >= 1 &&
      agyPlugin.suggestedPrompts.length <= 3 &&
      agyPlugin.suggestedPrompts.every((p) => typeof p === "string" && p.trim().length > 0),
    ".antigravity-plugin/plugin.json suggestedPrompts must contain 1-3 non-empty strings",
  );

  const skillsDir = join(REPO_ROOT, "skills");
  const skillNames = readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.equal(skillNames.length, 11, `Expected 11 skills, got: ${skillNames.join(", ")}`);

  for (const skill of skillNames) {
    const skillMd = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
    const fmMatch = skillMd.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fmMatch, `Missing YAML frontmatter in skills/${skill}/SKILL.md`);
    const fmKeys = fmMatch[1]
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.startsWith(" "))
      .map((l) => l.split(":")[0].trim())
      .sort();
    assert.deepEqual(fmKeys, ["description", "name"], `Unexpected frontmatter keys in ${skill}: ${fmKeys.join(",")}`);
    assert.match(fmMatch[1], new RegExp(`^name:\\s*${skill}\\s*$`, "m"));
    assert.doesNotMatch(skillMd, /\]\(\.\.\//, `Cross-skill relative link found in skills/${skill}/SKILL.md`);
  }

  const iconPath = join(REPO_ROOT, "assets", "icon.png");
  assert.ok(existsSync(iconPath), "assets/icon.png must exist");
  const iconBuf = readFileSync(iconPath);
  assert.deepEqual([...iconBuf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "assets/icon.png must be a valid PNG");
  const iconW = iconBuf.readUInt32BE(16);
  const iconH = iconBuf.readUInt32BE(20);
  assert.equal(iconW, iconH, `assets/icon.png must be square (got ${iconW}x${iconH})`);
  assert.ok(iconW >= 128, `assets/icon.png must be >= 128x128 (got ${iconW}x${iconH})`);

  const bannerPath = join(REPO_ROOT, "assets", "keel-solo-banner.jpg");
  assert.ok(existsSync(bannerPath) && statSync(bannerPath).size > 10_000);
  const readme = readFileSync(join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /assets\/keel-solo-banner\.jpg/);
  assert.match(readme, /examples\/reading-log\/README\.md/);
});

test("11. Data + AI starter guardrails match across references and catch unsafe client code", () => {
  const appShapes = readFileSync(join(REPO_ROOT, "skills/setup/references/app-shapes.md"), "utf8");
  const authAndAi = readFileSync(join(REPO_ROOT, "skills/setup/references/auth-and-ai.md"), "utf8");

  const dataSeam = extractJsonBlock(appShapes, "### Hardened data seam");
  const aiSeam = extractJsonBlock(authAndAi, "### Hardened AI seam");
  const secretRule1 = extractJsonBlock(appShapes, "### Block secrets & AI keys in browser env vars");
  const secretRule2 = extractJsonBlock(authAndAi, "### Block secrets & AI keys in browser env vars");
  const hexRule = extractJsonBlock(appShapes, "### Block raw hex colors outside token file");
  const vhRule = extractJsonBlock(appShapes, "### Block `100vh` mobile viewport clipping");

  assert.deepEqual(secretRule1, secretRule2);
  for (const [label, r] of [
    ["dataSeam", dataSeam],
    ["aiSeam", aiSeam],
    ["secretRule", secretRule1],
    ["hexRule", hexRule],
    ["vhRule", vhRule],
  ]) {
    assertNoBraceGlobs(r, label);
  }

  const root = makeTempDir();
  try {
    const registry = {
      ...emptyRegistry(),
      seamBoundaries: [dataSeam, aiSeam],
      forbiddenPatterns: [secretRule1, hexRule, vhRule],
    };
    writeFiles(root, {
      "src/components/Card.tsx": [
        "import { createClient } from '@supabase/supabase-js';",
        "import { GoogleGenAI } from '@google/genai';",
        "import OpenAI from 'openai';",
        "import Anthropic from '@anthropic-ai/sdk';",
        "import { helper } from '../ai/summarize';",
        "const a = process.env.NEXT_PUBLIC_GEMINI_API_KEY;",
        "const b = import.meta.env.VITE_OPENAI_API_KEY;",
        "const c = process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY;",
        "const d = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;",
        "export const style = 'h-[100vh]';",
        "",
      ].join("\n"),
    });
    seedMinimalRepo(root, { registry });
    const res = runDriftChecks(root, loadConfig(root).config, ".agents/context/drift-registry.json");
    assert.ok(res.findings.some((f) => f.includes("ui-no-direct-data") && f.includes("@supabase/supabase-js")));
    for (const badPkg of ["@google/genai", "openai", "@anthropic-ai/sdk", "../ai/summarize"]) {
      assert.ok(res.findings.some((f) => f.includes("ui-no-direct-ai") && f.includes(badPkg)), `Missing ai seam hit for ${badPkg}`);
    }
    const secretHits = res.findings.filter((f) => f.includes("no-public-secret-env"));
    assert.equal(secretHits.length, 4, secretHits.join("\n"));
    assert.ok(res.findings.some((f) => f.includes("no-100vh-mobile-clipping")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("12. secret-file tracking error and local .env.example parity warnings never leak values", () => {
  const root = makeTempDir();
  try {
    seedMinimalRepo(root);
    writeFiles(root, {
      ".env": "GEMINI_API_KEY=super-secret-value-123\nDATABASE_URL=postgres://secret\n",
      ".env.example": "GEMINI_API_KEY=\n",
      ".npmrc": "//registry.npmjs.org/:_authToken=secret-token-xyz\n",
    });
    git(root, ["add", ".env", ".env.example", ".npmrc"]);

    const ci = lintEnvHygiene(root, { ci: true });
    assert.ok(ci.errors.some((e) => e.includes("SECRET FILE TRACKED: .env")));
    assert.ok(ci.errors.some((e) => e.includes("SECRET FILE TRACKED: .npmrc")));
    assert.ok(!ci.errors.some((e) => e.includes("SECRET FILE TRACKED: .env.example")));
    assert.ok(!ci.errors.join("\n").includes("super-secret-value-123"));
    assert.ok(!ci.errors.join("\n").includes("secret-token-xyz"));

    // Untrack secrets and verify local parity warning names DATABASE_URL without leaking value
    git(root, ["rm", "--cached", ".env", ".npmrc"]);
    writeFiles(root, { ".gitignore": ".env\n.npmrc\n" });
    git(root, ["add", ".gitignore"]);

    const local = lintEnvHygiene(root, { ci: false });
    assert.equal(local.errors.length, 0);
    assert.ok(local.warnings.some((w) => w.includes("DATABASE_URL")));
    assert.ok(!local.warnings.join("\n").includes("postgres://secret"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("13. examples/reading-log/ passes cleanly and catches injected violations", () => {
  const root = makeTempDir();
  try {
    cpSync(join(REPO_ROOT, "examples", "reading-log"), root, { recursive: true });
    initGitRepo(root);

    const cleanCheck = runKeel(["check", root]);
    assert.equal(cleanCheck.status, 0, cleanCheck.stdout + cleanCheck.stderr);
    const cleanDoctor = runKeel(["doctor", root, "--ci"]);
    assert.equal(cleanDoctor.status, 0, cleanDoctor.stdout + cleanDoctor.stderr);

    writeFiles(root, {
      "src/components/BadBook.tsx": [
        "import { GoogleGenAI } from '@google/genai';",
        "export const label = 'Item';",
        "export const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY;",
        "export const cls = 'min-h-[100vh]';",
        "",
      ].join("\n"),
    });
    git(root, ["add", "src/components/BadBook.tsx"]);
    const badCheck = runKeel(["check", root]);
    assert.equal(badCheck.status, 1);
    assert.match(badCheck.stderr, /BANNED SYNONYM.*"Item"/);
    assert.match(badCheck.stderr, /SEAM BOUNDARY.*"ui-no-direct-ai"/);
    assert.match(badCheck.stderr, /FORBIDDEN PATTERN.*"no-public-secret-env"/);
    assert.match(badCheck.stderr, /FORBIDDEN PATTERN.*"no-100vh-mobile-clipping"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

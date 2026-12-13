#!/usr/bin/env node
/**
 * Ships a new version in one go:
 *
 *   npm run release                 patch, or minor if there are new features
 *   npm run release -- minor        patch | minor | major | 1.2.3
 *   npm run release -- --dry-run    show what would happen, change nothing
 *   npm run release -- --watch      follow the GitHub build until it's done
 *   npm run release -- --yes        don't ask for confirmation
 *   npm run release -- --skip-checks
 *
 * It checks the repo is ready (on main, clean, up to date), runs the same
 * checks as CI, bumps the version everywhere it lives, commits, tags with
 * release notes and pushes. The Release workflow then builds the signed
 * installers and publishes them, and installed apps update themselves.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

import { hasFeatures, releaseNotes } from "./release-notes.mjs";

const FILES = {
  package: "package.json",
  lock: "package-lock.json",
  tauri: "src-tauri/tauri.conf.json",
  cargo: "src-tauri/Cargo.toml",
  cargoLock: "src-tauri/Cargo.lock",
};
const CRATE = "please-drink-some-water";
const BRANCH = "main";

// --- Helpers -------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const dryRun = flag("dry-run");
const bump = args.find((arg) => !arg.startsWith("--")) ?? "auto";

const color = (code) => (text) => (process.stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = color(1);
const dim = color(2);
const green = color(32);
const red = color(31);

const step = (message) => console.log(`\n${bold("›")} ${message}`);
const fail = (message) => {
  console.error(`\n${red("✗")} ${message}`);
  process.exit(1);
};

const git = (...gitArgs) => execFileSync("git", gitArgs, { encoding: "utf8" }).trim();

/** Runs a command with its output shown, failing the release if it fails. */
function run(command, commandArgs) {
  console.log(dim(`  $ ${command} ${commandArgs.join(" ")}`));
  const result = spawnSync(command, commandArgs, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) fail(`${command} ${commandArgs.join(" ")} failed.`);
}

const hasCommand = (command) =>
  spawnSync(command, ["--version"], { stdio: "ignore", shell: process.platform === "win32" }).status === 0;

const read = (file) => readFileSync(file, "utf8");

/** Replaces exactly one match, so a format change never bumps the wrong line. */
function replaceOnce(text, pattern, replacement, file) {
  const matches = text.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) ?? [];
  if (matches.length !== 1) fail(`Expected one version in ${file}, found ${matches.length}.`);
  return text.replace(pattern, replacement);
}

function nextVersion(current, kind) {
  if (/^\d+\.\d+\.\d+$/.test(kind)) return kind;
  const [major, minor, patch] = current.split(".").map(Number);
  switch (kind) {
    case "major":
      return `${major + 1}.0.0`;
    case "minor":
      return `${major}.${minor + 1}.0`;
    case "patch":
      return `${major}.${minor}.${patch + 1}`;
    default:
      return fail(`Unknown version "${kind}". Use patch, minor, major or a version like 1.2.3.`);
  }
}

const isNewer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

// --- 1. Is the repo ready? -------------------------------------------------

step("Checking the repository");
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
if (branch !== BRANCH) fail(`Releases go out from ${BRANCH}, but you're on ${branch}.`);
if (git("status", "--porcelain")) fail("You have uncommitted changes. Commit or stash them first.");
git("fetch", "--quiet", "--tags", "origin", BRANCH);
const behind = Number(git("rev-list", "--count", `HEAD..origin/${BRANCH}`));
if (behind > 0) fail(`${BRANCH} is ${behind} commit(s) behind origin. Pull first.`);
console.log(green("  ✓ on main, clean and up to date"));

const current = JSON.parse(read(FILES.package)).version;
const lastTag = (() => {
  try {
    return git("describe", "--tags", "--abbrev=0", "HEAD");
  } catch {
    return null; // first release
  }
})();
if (lastTag && git("rev-list", "--count", `${lastTag}..HEAD`) === "0") {
  fail(`Nothing to release: HEAD is already ${lastTag}.`);
}

const kind = bump === "auto" ? (hasFeatures(lastTag) ? "minor" : "patch") : bump;
const version = nextVersion(current, kind);
const tag = `v${version}`;
if (!isNewer(version, current)) fail(`${version} isn't newer than the current ${current}.`);
if (git("tag", "--list", tag)) fail(`Tag ${tag} already exists.`);

const notes = releaseNotes(lastTag);
console.log(
  `\n  ${bold(`${current} → ${version}`)} ${dim(`(${kind}${bump === "auto" ? ", picked from commits" : ""})`)}`,
);
console.log(`  ${dim(`changes since ${lastTag ?? "the beginning"}:`)}\n`);
console.log(notes.replace(/^/gm, "    "));

if (dryRun) {
  console.log(`\n${dim("Dry run: nothing was changed.")}`);
  process.exit(0);
}

if (!flag("yes")) {
  if (!process.stdin.isTTY) fail("Not a terminal: pass --yes to release without confirming.");
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(`\nRelease ${bold(tag)} and push it to GitHub? [y/N] `);
  prompt.close();
  if (!/^y(es)?$/i.test(answer.trim())) fail("Cancelled.");
}

// --- 2. Same checks as CI --------------------------------------------------

if (flag("skip-checks")) {
  step("Skipping checks (--skip-checks)");
} else {
  step("Running checks");
  run("npm", ["run", "typecheck"]);
  run("npm", ["test"]);
  run("npm", ["run", "format:check"]);
  if (hasCommand("cargo")) {
    process.chdir("src-tauri");
    run("cargo", ["fmt", "--check"]);
    run("cargo", ["clippy", "--all-targets", "--", "-D", "warnings"]);
    run("cargo", ["test"]);
    process.chdir("..");
  } else {
    console.log(dim("  cargo not found: skipping the Rust checks (CI still runs them)"));
  }
}

// --- 3. Bump the version everywhere ------------------------------------------

step(`Bumping to ${version}`);
const pkg = read(FILES.package);
writeFileSync(FILES.package, replaceOnce(pkg, /^(  "version": ")[^"]+(")/m, `$1${version}$2`, FILES.package));

const lock = JSON.parse(read(FILES.lock));
lock.version = version;
lock.packages[""].version = version;
writeFileSync(FILES.lock, `${JSON.stringify(lock, null, 2)}\n`);

const tauri = read(FILES.tauri);
writeFileSync(FILES.tauri, replaceOnce(tauri, /^(  "version": ")[^"]+(")/m, `$1${version}$2`, FILES.tauri));

const cargo = read(FILES.cargo);
writeFileSync(FILES.cargo, replaceOnce(cargo, /^(version = ")[^"]+(")/m, `$1${version}$2`, FILES.cargo));

const cargoLock = read(FILES.cargoLock);
writeFileSync(
  FILES.cargoLock,
  replaceOnce(
    cargoLock,
    new RegExp(`(name = "${CRATE}"\\r?\\nversion = ")[^"]+(")`),
    `$1${version}$2`,
    FILES.cargoLock,
  ),
);
for (const file of Object.values(FILES)) console.log(green(`  ✓ ${file}`));

// --- 4. Commit, tag and push ------------------------------------------------

step("Committing and tagging");
git("add", ...Object.values(FILES));
git("commit", "--quiet", "-m", `chore: release ${tag}`);
git("tag", "--annotate", tag, "--cleanup=verbatim", "-m", `${tag}\n\n${notes}`);
console.log(green(`  ✓ ${git("log", "-1", "--pretty=%h %s")}`));

step("Pushing to GitHub");
run("git", ["push", "--atomic", "origin", BRANCH, tag]);

const repo = git("remote", "get-url", "origin")
  .replace(/^git@github\.com:/, "https://github.com/")
  .replace(/\.git$/, "");
console.log(`\n${green("✓")} ${bold(tag)} is on its way. The installers will be ready in about 10 minutes:`);
console.log(`  ${repo}/actions/workflows/release.yml`);
console.log(`  ${repo}/releases/tag/${tag}`);

// --- 5. Optionally follow the build ------------------------------------------

if (flag("watch")) {
  if (!hasCommand("gh")) fail("--watch needs the GitHub CLI (gh).");
  step("Waiting for the build to start");
  const sha = git("rev-parse", "HEAD");
  let id = "";
  for (let attempt = 0; attempt < 20 && !id; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const out = spawnSync(
      "gh",
      [
        "run",
        "list",
        "--workflow",
        "release.yml",
        "--commit",
        sha,
        "--limit",
        "1",
        "--json",
        "databaseId",
        "--jq",
        ".[0].databaseId",
      ],
      { encoding: "utf8", shell: process.platform === "win32" },
    );
    id = out.stdout?.trim() ?? "";
  }
  if (!id) fail("Couldn't find the release build. Check the Actions tab.");
  run("gh", ["run", "watch", id, "--exit-status"]);
  console.log(`\n${green("✓")} Released ${bold(tag)}: ${repo}/releases/tag/${tag}`);
}

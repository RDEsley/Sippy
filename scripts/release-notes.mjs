#!/usr/bin/env node
/**
 * Builds release notes from the conventional commits between two refs.
 *
 *   node scripts/release-notes.mjs            notes for the newest tag
 *   node scripts/release-notes.mjs v0.3.0     notes for a given tag
 *
 * Only user-facing commits make it in: feat, fix and perf. Chores, CI,
 * docs and refactors stay out of the changelog.
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const SECTIONS = [
  { type: "feat", title: "✨ New" },
  { type: "fix", title: "🐛 Fixes" },
  { type: "perf", title: "⚡ Faster" },
];

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

/** The newest tag reachable from `ref`, skipping `ref` itself if it is a tag. */
export function previousTag(ref = "HEAD") {
  try {
    return git("describe", "--tags", "--abbrev=0", `${ref}^`);
  } catch {
    return null; // first release
  }
}

/** Markdown notes for the commits in `from..to` (all of history if `from` is null). */
export function releaseNotes(from, to = "HEAD") {
  const range = from ? `${from}..${to}` : to;
  const subjects = git("log", range, "--no-merges", "--pretty=%s").split("\n").filter(Boolean);
  const sections = [];
  for (const { type, title } of SECTIONS) {
    const pattern = new RegExp(`^${type}(\\([^)]*\\))?!?:\\s*`, "i");
    const items = subjects
      .filter((subject) => pattern.test(subject))
      .map((subject) => subject.replace(pattern, ""))
      .map((text) => `- ${text.charAt(0).toUpperCase()}${text.slice(1)}`);
    if (items.length) sections.push(`### ${title}\n\n${items.reverse().join("\n")}`);
  }
  return sections.join("\n\n") || "Small improvements and housekeeping.";
}

/** Whether `from..to` holds a new feature (so the release should bump the minor version). */
export function hasFeatures(from, to = "HEAD") {
  const range = from ? `${from}..${to}` : to;
  return git("log", range, "--no-merges", "--pretty=%s")
    .split("\n")
    .some((subject) => /^feat(\([^)]*\))?!?:/i.test(subject));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tag = process.argv[2] ?? git("describe", "--tags", "--abbrev=0");
  process.stdout.write(`${releaseNotes(previousTag(tag), tag)}\n`);
}

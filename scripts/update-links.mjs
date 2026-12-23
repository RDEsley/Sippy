/**
 * Points latest.json at the public download links of a release.
 *
 * tauri-action writes api.github.com links, and that API only answers 60
 * requests an hour per network without an account: past that, installed apps
 * can't download their update. The public links have no such limit.
 *
 * Usage: node scripts/update-links.mjs <latest.json> <release.json>
 * where release.json is what the GitHub API returns for the release.
 */
import { readFileSync, writeFileSync } from "node:fs";

const [latestPath, releasePath] = process.argv.slice(2);
const latest = JSON.parse(readFileSync(latestPath, "utf8"));
const release = JSON.parse(readFileSync(releasePath, "utf8"));
const publicLinks = new Map(release.assets.map((asset) => [asset.url, asset.browser_download_url]));

for (const [platform, entry] of Object.entries(latest.platforms)) {
  entry.url = publicLinks.get(entry.url) ?? entry.url;
  if (!entry.url.startsWith("https://github.com/")) throw new Error(`No public link for ${platform}: ${entry.url}`);
  console.log(`${platform}: ${entry.url}`);
}
writeFileSync(latestPath, `${JSON.stringify(latest, null, 2)}\n`);

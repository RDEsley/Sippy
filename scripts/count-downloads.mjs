/**
 * Counts how many times the installers were downloaded, in every release, and
 * writes it as a shields.io badge. Checksums, signatures and update checks
 * don't count; installs made by the app's own updater do.
 *
 *   node scripts/count-downloads.mjs downloads.json
 */
import { writeFileSync } from "node:fs";

const REPO = "RDEsley/Sippy";
const token = process.env.GITHUB_TOKEN;
let total = 0;
for (let page = 1; ; page++) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const releases = await response.json();
  for (const { assets } of releases)
    for (const { name, download_count } of assets) if (/\.(exe|msi)$/.test(name)) total += download_count;
  if (releases.length < 100) break;
}

const badge = {
  schemaVersion: 1,
  label: "downloads",
  message: total.toLocaleString("en-US"),
  color: "45b4f0",
  labelColor: "23304d",
};
writeFileSync(process.argv[2] ?? "downloads.json", JSON.stringify(badge));
console.log(`${total} downloads`);

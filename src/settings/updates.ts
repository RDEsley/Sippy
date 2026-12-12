/**
 * The "Updates" card and banner: shows when a newer release is out and
 * installs it. Updates are signed, so only builds from this repository's
 * release workflow are accepted.
 */
import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";

import { availableUpdate, onUpdateAvailable, type Update } from "../shared/bridge";

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

export async function setUpUpdates(toast: (message: string) => void): Promise<void> {
  const current = await getVersion().catch(() => "?");
  const text = $("update-text");
  text.textContent = `Version ${current}. You're on the latest version.`;

  const show = (update: Update): void => {
    text.textContent = `Version ${update.version} is available (you have ${current}).`;
    $("update-install").hidden = false;
    $("update-banner").hidden = false;
    $("banner-version").textContent = `Version ${update.version}`;
  };

  const install = async (): Promise<void> => {
    try {
      const update = await check();
      if (!update) {
        toast("You're already up to date");
        return;
      }
      let total = 0;
      let downloaded = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? 0;
        if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (total) text.textContent = `Downloading… ${Math.round((downloaded / total) * 100)}%`;
        }
        if (event.event === "Finished") text.textContent = "Installing…";
      });
      await relaunch();
    } catch (error) {
      console.error(error);
      toast("The update failed. Try again later.");
    }
  };

  $("update-install").addEventListener("click", () => void install());
  $("banner-install").addEventListener("click", () => void install());
  $("update-check").addEventListener("click", async () => {
    try {
      const update = await check();
      if (update) show({ version: update.version, notes: update.body ?? null });
      else toast("You're on the latest version ✓");
    } catch (error) {
      console.error(error);
      toast("Couldn't check for updates");
    }
  });

  const known = await availableUpdate().catch(() => null);
  if (known) show(known);
  await onUpdateAvailable(show);
}

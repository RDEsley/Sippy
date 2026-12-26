/**
 * The account card on the profile page: sign in, create an account, reset a
 * forgotten password, and once signed in, back up, sign out or delete it.
 * Everything runs in the Rust core (see account.rs); this only shows it.
 */
import {
  accountStatus,
  exportBackup,
  importBackup,
  deleteAccount,
  onAccountChanged,
  resetPassword,
  sendResetCode,
  signIn,
  signOut,
  signUp,
  syncNow,
  type Account,
} from "../shared/bridge";
import { L, tr } from "../shared/i18n";

type Mode = "in" | "up" | "reset" | "code";

const DELETE_CONFIRM_MS = 4000;
const FOLDED_KEY = "pdsw.account-folded";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const element = document.getElementById(id) as T | null;
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

/** "just now", "5 min ago", "3 h ago", or a date. */
function timeAgo(ms: number, now = Date.now()): string {
  const minutes = Math.floor((now - ms) / 60_000);
  if (minutes < 1) return L("just now", "agora mesmo");
  if (minutes < 60) return L(`${minutes} min ago`, `há ${minutes} min`);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return L(`${hours} h ago`, `há ${hours} h`);
  return new Date(ms).toLocaleDateString(L("en", "pt-BR"), { day: "numeric", month: "short" });
}

/** The message a failed command rejected with (they reject with plain strings). */
const reason = (error: unknown): string =>
  tr(typeof error === "string" ? error : "Something went wrong. Try again later.");

/** The backup as a file, for those who'd rather not have an account. */
export function setUpFileBackup(toast: (message: string) => void): void {
  const save = $<HTMLButtonElement>("backup-save");
  const bring = $<HTMLButtonElement>("backup-bring");
  const file = $<HTMLInputElement>("backup-file");
  const run = async (task: () => Promise<string>): Promise<void> => {
    save.disabled = bring.disabled = true;
    try {
      toast(await task());
    } catch (error) {
      console.error(error);
      toast(reason(error));
    } finally {
      save.disabled = bring.disabled = false;
    }
  };
  save.addEventListener("click", () =>
    run(async () => {
      const name = await exportBackup();
      return L(`Saved in Downloads: ${name}`, `Salvo em Downloads: ${name}`);
    }),
  );
  bring.addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const chosen = file.files?.[0];
    file.value = ""; // So the same file can be picked again.
    if (!chosen) return;
    void run(async () => {
      await importBackup(await chosen.text());
      return "Backup added to your progress ✓";
    });
  });
}

/** The card folds down to its title: the choice is remembered. */
function setUpFold(): void {
  const fold = $<HTMLButtonElement>("account-fold");
  const show = (folded: boolean): void => {
    $("account-body").hidden = folded;
    fold.setAttribute("aria-expanded", String(!folded));
    fold.querySelector("span")!.textContent = folded ? L("Open", "Abrir") : L("Minimize", "Minimizar");
  };
  show(localStorage.getItem(FOLDED_KEY) === "true");
  fold.addEventListener("click", () => {
    const folded = fold.getAttribute("aria-expanded") === "true";
    localStorage.setItem(FOLDED_KEY, String(folded));
    show(folded);
  });
}

export function setUpAccount(toast: (message: string) => void): void {
  let mode: Mode = "in";
  let busy = false;
  let deleteArmedUntil = 0;

  const form = $<HTMLFormElement>("account-form");
  const email = $<HTMLInputElement>("account-email");
  const password = $<HTMLInputElement>("account-password");
  const name = $<HTMLInputElement>("account-name");
  const code = $<HTMLInputElement>("account-code");
  const submit = $<HTMLButtonElement>("account-submit");
  const message = $("account-message");
  const modes = document.querySelectorAll<HTMLButtonElement>("[data-account-mode]");

  const say = (text: string, tone: "" | "error" | "good" = ""): void => {
    message.textContent = text;
    message.classList.toggle("is-error", tone === "error");
    message.classList.toggle("is-good", tone === "good");
  };

  const setMode = (next: Mode): void => {
    mode = next;
    for (const button of modes) {
      const selected = button.dataset.accountMode === (next === "code" ? "reset" : next);
      button.setAttribute("aria-selected", String(selected));
    }
    for (const field of document.querySelectorAll<HTMLElement>(".account-field[data-for]")) {
      field.hidden = !(field.dataset.for ?? "").split(" ").includes(next);
    }
    $("account-password-label").textContent = tr(next === "code" ? "New password" : "Password");
    password.autocomplete = next === "in" ? "current-password" : "new-password";
    submit.textContent = tr(
      { in: "Sign in", up: "Create account", reset: "Email me a code", code: "Save new password" }[next],
    );
    say("");
  };

  const render = (account: Account): void => {
    $("account-out").hidden = account.signedIn;
    $("account-in").hidden = !account.signedIn;
    const pill = $("account-pill");
    pill.classList.remove("good", "warn");
    if (!account.signedIn) {
      pill.textContent = tr("Only on this computer");
      return;
    }
    $("account-email-label").textContent = account.email;
    const sync = $<HTMLButtonElement>("account-sync");
    sync.disabled = account.syncing;
    sync.textContent = tr(account.syncing ? "Backing up…" : "🔄 Back up now");
    if (account.error) {
      pill.textContent = tr("Backup paused");
      pill.classList.add("warn");
      $("account-sync-label").textContent = tr(account.error);
    } else {
      pill.textContent = tr("Backed up ☁️");
      pill.classList.add("good");
      $("account-sync-label").textContent = account.lastSync
        ? `${L("Last backup", "Último backup")}: ${timeAgo(account.lastSync)}`
        : tr("Never backed up");
    }
  };

  /** Runs one command with the button showing it's busy. */
  const run = async <T>(button: HTMLButtonElement, task: () => Promise<T>): Promise<T | undefined> => {
    if (busy) return undefined;
    busy = true;
    button.classList.add("is-busy");
    button.disabled = true;
    try {
      return await task();
    } catch (error) {
      say(reason(error), "error");
      if (!$("account-in").hidden) toast(reason(error));
      return undefined;
    } finally {
      busy = false;
      button.classList.remove("is-busy");
      button.disabled = false;
    }
  };

  for (const button of modes) {
    button.addEventListener("click", () => setMode((button.dataset.accountMode as Mode) ?? "in"));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void run(submit, async () => {
      say(tr("One moment…"));
      switch (mode) {
        case "in": {
          const account = await signIn(email.value, password.value);
          password.value = "";
          render(account);
          toast(L(`Welcome back, ${account.name}! ☁️`, `Bem-vindo de volta, ${account.name}! ☁️`));
          break;
        }
        case "up": {
          const account = await signUp(email.value, password.value, name.value);
          password.value = "";
          render(account);
          toast("Account created! Your progress is backed up ☁️");
          break;
        }
        case "reset":
          await sendResetCode(email.value);
          setMode("code");
          say(tr("Check your email for a 6-digit code."), "good");
          code.focus();
          break;
        case "code":
          await resetPassword(email.value, code.value, password.value);
          code.value = "";
          setMode("in");
          say(tr("Password changed! Sign in with the new one."), "good");
          break;
      }
    });
  });

  $<HTMLButtonElement>("account-sync").addEventListener("click", (event) => {
    void run(event.currentTarget as HTMLButtonElement, async () => {
      render(await syncNow());
      toast("Backed up ☁️");
    });
  });

  $<HTMLButtonElement>("account-sign-out").addEventListener("click", (event) => {
    void run(event.currentTarget as HTMLButtonElement, async () => {
      render(await signOut());
      setMode("in");
      toast("Signed out. Your progress stays here.");
    });
  });

  const remove = $<HTMLButtonElement>("account-delete");
  remove.addEventListener("click", () => {
    // Two clicks: the first one asks, the second one deletes.
    if (Date.now() > deleteArmedUntil) {
      deleteArmedUntil = Date.now() + DELETE_CONFIRM_MS;
      remove.textContent = tr("Click again to delete for good");
      window.setTimeout(() => {
        if (Date.now() >= deleteArmedUntil) remove.textContent = tr("Delete account");
      }, DELETE_CONFIRM_MS);
      return;
    }
    deleteArmedUntil = 0;
    remove.textContent = tr("Delete account");
    void run(remove, async () => {
      render(await deleteAccount());
      setMode("in");
      toast("Account deleted. Your progress stays on this computer.");
    });
  });

  setUpFold();
  setMode("in");
  void accountStatus().then(render);
  void onAccountChanged(render);
  // Keep "5 min ago" fresh.
  window.setInterval(() => void accountStatus().then(render), 60_000);
}

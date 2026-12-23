/**
 * Arrow keys for tabs and pickers: ↑ ↓ ← → move to the next one, Home and End
 * jump to the ends. Tabs open as you reach them; in a picker (the pets), Enter
 * chooses. Works for every tab list on the page, however often it's redrawn.
 */
const STEPS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** Where `key` leads from `index` among `count` items, or null for other keys. */
export function nextIndex(key: string, index: number, count: number): number | null {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = STEPS[key];
  return step === undefined ? null : (index + step + count) % count;
}

export function setUpArrowKeys(root: HTMLElement): void {
  root.addEventListener("keydown", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>('button[role="tab"], button[role="radio"]');
    const group = item?.closest('[role="tablist"], [role="radiogroup"]');
    if (!item || !group || event.ctrlKey || event.altKey || event.metaKey) return;
    const role = item.getAttribute("role");
    const items = [...group.querySelectorAll<HTMLButtonElement>(`button[role="${role}"]`)].filter(
      (button) => !button.disabled && button.offsetParent !== null,
    );
    const next = nextIndex(event.key, items.indexOf(item as HTMLButtonElement), items.length);
    if (next === null) return;
    event.preventDefault();
    items[next].focus();
    if (role === "tab") items[next].click();
  });
}

/** Arrows and numbers to turn the pages of a list that doesn't fit its card. */
import { L } from "../shared/i18n";

/** How many pages a list needs, always at least one. */
export const pagesFor = (count: number, perPage: number): number => Math.max(1, Math.ceil(count / perPage));

/** The page an item is on; the first one if it isn't in the list. */
export const pageOf = (index: number, perPage: number): number => Math.floor(Math.max(0, index) / perPage);

/** A page that exists, whatever was asked for. */
export const clampPage = (page: number, pages: number): number => Math.min(Math.max(page, 0), pages - 1);

/** Draws the buttons in `host`, hidden while there's a single page. `go` gets the page to open. */
export function setUpPager(host: HTMLElement, go: (page: number) => void): (page: number, pages: number) => void {
  let current = 0;
  const button = (text: string, target: () => number): HTMLButtonElement => {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = text;
    node.addEventListener("click", () => go(target()));
    return node;
  };
  return (page, pages) => {
    current = page;
    host.classList.toggle("is-single", pages === 1);
    // Rebuilt only when the number of pages changes, so the keyboard keeps its place.
    if (host.childElementCount !== pages + 2) {
      host.replaceChildren(
        button("‹", () => current - 1),
        ...Array.from({ length: pages }, (_, index) => button(String(index + 1), () => index)),
        button("›", () => current + 1),
      );
    }
    const buttons = [...host.children] as HTMLButtonElement[];
    const previous = buttons[0];
    const next = buttons[buttons.length - 1];
    buttons.slice(1, -1).forEach((number, index) => {
      number.setAttribute("aria-label", L(`Page ${index + 1}`, `Página ${index + 1}`));
      if (index === page) number.setAttribute("aria-current", "page");
      else number.removeAttribute("aria-current");
    });
    previous.disabled = page === 0;
    next.disabled = page === pages - 1;
    previous.setAttribute("aria-label", L("Previous page", "Página anterior"));
    next.setAttribute("aria-label", L("Next page", "Próxima página"));
  };
}

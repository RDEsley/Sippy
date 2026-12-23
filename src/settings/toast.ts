/** Shows a short message, with something to click if there's an `action`. */
export type Toast = (message: string, action?: { label: string; run: () => void }) => void;

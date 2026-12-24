/**
 * Two languages: Portuguese (the default) and English. Texts are written
 * in English in the code and the HTML; `tr` looks the Portuguese up in the
 * dictionary below, and `L` picks between two versions of a text that has
 * numbers or names in it.
 */
import { PT } from "./pt";

export type Lang = "pt" | "en";

let current: Lang = "pt";

export const lang = (): Lang => current;

export function setLang(next: string | undefined): void {
  current = next === "en" ? "en" : "pt";
  if (typeof document !== "undefined") document.documentElement.lang = current === "pt" ? "pt-BR" : "en";
}

/** One text in both languages, for texts with numbers or names in them. */
export function L(en: string, pt: string): string {
  return current === "en" ? en : pt;
}

const normalize = (text: string): string => text.replace(/\s+/g, " ").trim();

/** Translates an English text from the dictionary (English stays as is). */
export function tr(en: string): string {
  if (current === "en" || !en) return en;
  return PT[en] ?? PT[normalize(en)] ?? en;
}

/** A number written the way the current language does it: "1.5" or "1,5", "18,720" or "18.720". */
export const num = (value: number, digits = 0): string =>
  value.toLocaleString(current === "en" ? "en" : "pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: digits });

/** Plural helper: `plural(3, "glass", "glasses", "copo", "copos")`. */
export function plural(count: number, oneEn: string, manyEn: string, onePt: string, manyPt: string): string {
  return count === 1 ? L(oneEn, onePt) : L(manyEn, manyPt);
}

const ATTRIBUTES = ["placeholder", "title", "aria-label"] as const;
const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Partial<Record<(typeof ATTRIBUTES)[number], string>>>();

/** Keeps a text's English before something else changes it (the icons, that split it in pieces). */
export function rememberText(node: Text): void {
  if (!originalText.has(node)) originalText.set(node, node.data);
}

/**
 * Translates the static text of a page (text nodes and a few attributes),
 * remembering the English so the language can be switched back and forth.
 */
export function translatePage(root: Element): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.currentNode as Node | null; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text;
      const english = originalText.get(textNode) ?? textNode.data;
      if (!/[A-Za-z]/.test(english)) continue;
      originalText.set(textNode, english);
      const core = normalize(english);
      const translated = tr(core);
      textNode.data = translated === core ? english : english.replace(english.trim(), translated);
    } else if (node instanceof Element) {
      if (node.closest("svg, script, style")) continue;
      const saved = originalAttributes.get(node) ?? {};
      for (const attribute of ATTRIBUTES) {
        const english = saved[attribute] ?? node.getAttribute(attribute);
        if (!english) continue;
        saved[attribute] = english;
        node.setAttribute(attribute, tr(english));
      }
      originalAttributes.set(node, saved);
    }
  }
}

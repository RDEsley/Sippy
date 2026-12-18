/**
 * Behavior → "What your pet talks about": topic chips, plus the lines the
 * user hid with the × on a speech bubble, which can be brought back.
 * Pet page → "How your pet feels": the bond and a few things it remembers.
 */
import type { History, Settings } from "../shared/bridge";
import { L, tr } from "../shared/i18n";
import { feel, type Bond } from "../pet/feelings";
import { DEFAULT_TOPICS, TOPICS } from "../pet/lessons";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export function setUpTopics(getSettings: () => Settings, update: (changes: Partial<Settings>) => void): () => void {
  const box = $("topics");
  box.replaceChildren(
    ...TOPICS.map((topic) => {
      const label = document.createElement("label");
      label.className = "topic";
      label.innerHTML = `<input type="checkbox" /><span class="topic-icon"></span><strong></strong><small></small>`;
      label.querySelector(".topic-icon")!.textContent = topic.icon;
      label.querySelector("strong")!.textContent = topic.name;
      label.querySelector("small")!.textContent = topic.description;
      const input = label.querySelector("input")!;
      input.dataset.topic = topic.id;
      input.addEventListener("change", (event) => {
        event.stopPropagation();
        const current = new Set(getSettings().topics ?? DEFAULT_TOPICS);
        if (input.checked) current.add(topic.id);
        else current.delete(topic.id);
        update({ topics: TOPICS.map((t) => t.id).filter((id) => current.has(id)) });
      });
      // Keep the form's generic "input" handler out of it.
      input.addEventListener("input", (event) => event.stopPropagation());
      return label;
    }),
  );
  $("restore-lines").addEventListener("click", () => update({ mutedLines: [] }));

  return () => {
    const settings = getSettings();
    const on = new Set(settings.topics ?? DEFAULT_TOPICS);
    for (const input of box.querySelectorAll<HTMLInputElement>("input[data-topic]"))
      input.checked = on.has(input.dataset.topic!);
    const hidden = settings.mutedLines?.length ?? 0;
    $("muted-count").textContent =
      hidden > 0
        ? L(
            `${hidden} line${hidden === 1 ? "" : "s"} hidden. Your pet won't say ${hidden === 1 ? "it" : "them"} again.`,
            `${hidden} fala${hidden === 1 ? "" : "s"} oculta${hidden === 1 ? "" : "s"}. Seu pet não vai repetir.`,
          )
        : tr("Click the little × on a speech bubble and your pet never says it again");
    $<HTMLButtonElement>("restore-lines").disabled = hidden === 0;
  };
}

const BOND_LOOK: Record<Bond, { face: string; name: string; hint: string }> = {
  hurt: { face: "🥺", name: "Hurt", hint: "It's been a rough time. Cuddles and gentle pats help it heal." },
  wary: { face: "😟", name: "A bit wary", hint: "It's keeping an eye on the cursor. Be gentle for a while." },
  neutral: { face: "🙂", name: "Getting to know you", hint: "Pat it, answer its questions and drink water together." },
  fond: { face: "😊", name: "Fond of you", hint: "It likes being with you. Keep it up!" },
  devoted: { face: "🥰", name: "Best friends", hint: "It trusts you completely." },
};

export function renderBond(history: History): void {
  const feelings = feel(history);
  const look = BOND_LOOK[feelings.bond];
  $("bond-face").textContent = look.face;
  $("bond-name").textContent = tr(look.name);
  $("bond-hint").textContent = tr(look.hint);
  $("bond-meter").style.left = `${(feelings.score + 100) / 2}%`;
  const m = feelings.memory;
  const facts = [
    L(`📅 ${m.daysTogether} days together`, `📅 ${m.daysTogether} dias juntos`),
    L(`🤚 ${m.petsWeek} pats this week`, `🤚 ${m.petsWeek} carinhos na semana`),
    L(`💬 ${m.chatsWeek} chats this week`, `💬 ${m.chatsWeek} conversas na semana`),
  ];
  if (m.hurtsWeek > 0) facts.push(L(`🩹 ${m.hurtsWeek} bumps this week`, `🩹 ${m.hurtsWeek} batidas na semana`));
  $("bond-memory").replaceChildren(
    ...facts.map((fact) => {
      const item = document.createElement("li");
      item.textContent = fact;
      return item;
    }),
  );
}

/**
 * Behavior → "What your pet talks about": topic chips, plus the lines the
 * user hid with the × on a speech bubble, which can be brought back.
 * Pet page → "How your pet feels": the bond and a few things it remembers.
 */
import type { History, Settings } from "../shared/bridge";
import { L, plural, tr } from "../shared/i18n";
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
  // The last card turns every topic on, or off when they all are.
  const all = document.createElement("button");
  all.type = "button";
  all.className = "topic topic-all";
  all.innerHTML = `<span class="topic-icon">🎲</span><strong></strong><small></small>`;
  const everyTopicOn = (): boolean => {
    const on = getSettings().topics ?? DEFAULT_TOPICS;
    return TOPICS.every(({ id }) => on.includes(id));
  };
  all.addEventListener("click", () => update({ topics: everyTopicOn() ? [] : TOPICS.map(({ id }) => id) }));
  box.append(all);
  $("restore-lines").addEventListener("click", () => update({ mutedLines: [] }));

  return () => {
    const settings = getSettings();
    const on = new Set(settings.topics ?? DEFAULT_TOPICS);
    for (const input of box.querySelectorAll<HTMLInputElement>("input[data-topic]"))
      input.checked = on.has(input.dataset.topic!);
    const count = TOPICS.filter(({ id }) => on.has(id)).length;
    all.setAttribute("aria-pressed", String(count === TOPICS.length));
    all.querySelector("strong")!.textContent = tr(count === TOPICS.length ? "Turn all off" : "Turn all on");
    all.querySelector("small")!.textContent = L(
      `${count} of ${TOPICS.length} topics on`,
      `${count} de ${TOPICS.length} assuntos ligados`,
    );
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
  $("bond-face").title = tr(look.hint);
  $("bond-meter").style.left = `${(feelings.score + 100) / 2}%`;
  const m = feelings.memory;
  // Short on the chip; hovering tells the whole thing.
  const facts: [string, string][] = [
    [
      `📅 ${m.daysTogether} ${plural(m.daysTogether, "day", "days", "dia", "dias")}`,
      L("Days together", "Dias que passaram juntos"),
    ],
    [
      `🤚 ${m.petsWeek} ${plural(m.petsWeek, "pat", "pats", "carinho", "carinhos")}`,
      L("Pats this week", "Carinhos nesta semana"),
    ],
    [
      `💬 ${m.chatsWeek} ${plural(m.chatsWeek, "chat", "chats", "conversa", "conversas")}`,
      L("Chats this week", "Conversas nesta semana"),
    ],
  ];
  if (m.hurtsWeek > 0)
    facts.push([
      `🩹 ${m.hurtsWeek} ${plural(m.hurtsWeek, "bump", "bumps", "batida", "batidas")}`,
      L("Bumps into walls this week", "Batidas na parede nesta semana"),
    ]);
  $("bond-memory").replaceChildren(
    ...facts.map(([fact, meaning]) => {
      const item = document.createElement("li");
      item.textContent = fact;
      item.title = meaning;
      return item;
    }),
  );
}

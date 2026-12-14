/** The "Pet level" card on the Pet page: the chosen pet's level and what it unlocks. */
import type { History, Settings } from "../shared/bridge";
import { L, tr } from "../shared/i18n";
import { PET_UNLOCKS, petLevel, timeTogether } from "../shared/petLevel";
import { characterById } from "../pet/characters";

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

export function renderPetLevel(history: History, settings: Settings): void {
  const pet = characterById(settings.character);
  const level = petLevel(history.petTime?.[pet.id]);
  const short = level.mastered ? L("Master 👑", "Mestre 👑") : `${L("Lv", "Nv")} ${level.level}`;

  const badge = $("pet-level-badge");
  badge.textContent = level.mastered ? "👑" : String(level.level);
  badge.classList.toggle("master", level.mastered);
  const pill = $("stage-level");
  pill.textContent = short;
  pill.classList.toggle("master", level.mastered);

  $("pet-level-name").textContent = level.mastered
    ? L(`${pet.name} · Master`, `${pet.name} · Mestre`)
    : `${pet.name} · ${L("Level", "Nível")} ${level.level}`;
  $("pet-level-progress").style.width = `${level.mastered ? 100 : (level.into / level.needed) * 100}%`;
  const together = timeTogether(level.minutes);
  $("pet-level-time").textContent = level.mastered
    ? L(`${together} together. Mastered!`, `${together} juntos. Dominado!`)
    : L(
        `${together} together · ${Math.ceil(level.needed - level.into)} min to level ${level.level + 1}`,
        `${together} juntos · faltam ${Math.ceil(level.needed - level.into)} min pro nível ${level.level + 1}`,
      );

  const next = PET_UNLOCKS.find((unlock) => level.level < unlock.level);
  $("pet-unlocks").replaceChildren(
    ...PET_UNLOCKS.map((unlock) => {
      const open = level.level >= unlock.level;
      const item = document.createElement("li");
      item.className = open ? "" : unlock === next ? "next" : "locked";
      item.innerHTML = `<span class="unlock-dot"></span><strong></strong><small></small>`;
      item.querySelector(".unlock-dot")!.textContent = unlock.icon;
      item.querySelector("strong")!.textContent = tr(unlock.name);
      item.querySelector("small")!.textContent = open ? "✓" : `${L("Lv", "Nv")} ${unlock.level}`;
      item.title = tr(unlock.description);
      return item;
    }),
  );
  $("pet-next-unlock").textContent = next
    ? L(
        `Next: ${tr(next.name)} at level ${next.level}. ${tr(next.description)}`,
        `Próximo: ${tr(next.name)} no nível ${next.level}. ${tr(next.description)}`,
      )
    : "";
}

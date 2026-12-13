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

  const badge = $("pet-level-badge");
  badge.textContent = level.mastered ? "👑" : String(level.level);
  badge.classList.toggle("master", level.mastered);
  $("pet-level-name").textContent = level.mastered
    ? L(`${pet.name} · Master`, `${pet.name} · Mestre`)
    : `${pet.name} · ${L("Lv", "Nv")} ${level.level}`;
  $("pet-level-progress").style.width = `${(level.into / level.needed) * 100}%`;
  const together = timeTogether(level.minutes);
  $("pet-level-time").textContent = level.mastered
    ? L(`${together} together. Mastered!`, `${together} juntos. Dominado!`)
    : L(
        `${together} together · ${Math.ceil(level.needed - level.into)} min to the next level`,
        `${together} juntos · faltam ${Math.ceil(level.needed - level.into)} min pro próximo nível`,
      );

  $("pet-unlocks").replaceChildren(
    ...PET_UNLOCKS.map((unlock) => {
      const open = level.level >= unlock.level;
      const item = document.createElement("li");
      item.className = open ? "" : "locked";
      item.innerHTML = `<span class="unlock-icon"></span><span class="unlock-text"><strong></strong><small></small></span>`;
      item.querySelector(".unlock-icon")!.textContent = open ? unlock.icon : "🔒";
      item.querySelector("strong")!.textContent = tr(unlock.name);
      item.querySelector("small")!.textContent = open
        ? tr(unlock.description)
        : `${L("Level", "Nível")} ${unlock.level} · ${tr(unlock.description)}`;
      item.title = tr(unlock.description);
      return item;
    }),
  );
}

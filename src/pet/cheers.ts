/** What the pet says when you drink a glass: never the same line twice in a row. */
import { L } from "../shared/i18n";
import { pick } from "../shared/math";

let last = -1;

export function drinkCheer(today: number, goal: number): string {
  const lines = drinkCheers(today, goal);
  last = pick(lines.map((_, i) => i).filter((i) => i !== last));
  return lines[last];
}

/** Every line, always in the same order. */
export function drinkCheers(today: number, goal: number): readonly string[] {
  const count = `${today}/${goal}`;
  return [
    L(`Glug glug glug! That's the sound I love! 💧 ${count}`, `Glub glub glub! Amo esse barulho! 💧 ${count}`),
    L(`Hydration level: rising! 📈 ${count}`, `Nível de hidratação: subindo! 📈 ${count}`),
    L(`THAT'S what I'm talking about! 🎉 ${count}`, `É DISSO que eu tô falando! 🎉 ${count}`),
    L(`Your kidneys are clapping right now. 👏 ${count}`, `Seus rins tão batendo palma agora. 👏 ${count}`),
    L(`Down the hatch! One more for the team! 🥤 ${count}`, `Desceu redondo! Mais um pra conta! 🥤 ${count}`),
    L(`Ahhh... I felt refreshed just watching. 😌 ${count}`, `Ahhh... me refresquei só de olhar. 😌 ${count}`),
    L(`Your cursor is safe. For now. 😏 ${count}`, `Seu cursor tá a salvo. Por enquanto. 😏 ${count}`),
    L(`Look at you, all hydrated and gorgeous! ✨ ${count}`, `Olha só, que pessoa mais hidratada e linda! ✨ ${count}`),
    L(`+1 glass! +10 brain power! 🧠 ${count}`, `+1 copo! +10 de inteligência! 🧠 ${count}`),
    L(
      `I knew you had it in you. Literally, now. 💙 ${count}`,
      `Eu sabia que você tinha isso dentro de você. Agora, literalmente. 💙 ${count}`,
    ),
    L(
      `If you were a plant, you'd have a new leaf by now. 🌱 ${count}`,
      `Se você fosse uma planta, já tinha nascido uma folha nova. 🌱 ${count}`,
    ),
    L(`Nailed it! Keep that rhythm! 🔥 ${count}`, `Mandou bem! Mantém esse ritmo! 🔥 ${count}`),
    L(`Glass defeated! 🏆 ${count}`, `Copo derrotado! 🏆 ${count}`),
    L(
      `Somewhere, a cell is doing a happy dance. 💃 ${count}`,
      `Em algum lugar, uma célula tá dançando de alegria. 💃 ${count}`,
    ),
    L(`Level cleared! The next one's waiting. 🎮 ${count}`, `Fase concluída! A próxima já tá esperando. 🎮 ${count}`),
    L(`Smooth. Like a pro. 😎 ${count}`, `Liso. Coisa de profissional. 😎 ${count}`),
    L(`That was a quality glass. Ten out of ten. 🏅 ${count}`, `Que copo de qualidade. Nota dez. 🏅 ${count}`),
    L(
      `Your brain just said thank you. I heard it. 🧠 ${count}`,
      `Seu cérebro acabou de agradecer. Eu ouvi. 🧠 ${count}`,
    ),
  ];
}

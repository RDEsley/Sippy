/** Portuguese for the topics and their lines, keyed by the English (merged into PT). */
import { TOPIC_LINES } from "../pet/topics";

export const PT_LESSONS: Record<string, string> = {
  Animals: "Animais",
  "Curious facts about animals": "Curiosidades sobre animais",
  "The world": "O mundo",
  "Places, peoples and oddities of our planet": "Lugares, povos e curiosidades do planeta",
  "Life lessons": "Lições de vida",
  "Small lessons worth keeping for life": "Pequenas lições pra guardar pra vida",
  Inspiration: "Inspiração",
  "Encouragement to keep going": "Ânimo pra continuar",
  "Deep thoughts": "Reflexões profundas",
  "Quiet thoughts about time, people and meaning": "Pensamentos sobre o tempo, as pessoas e o sentido",
  Relationships: "Relacionamentos",
  "Friendship, love, family and listening": "Amizade, amor, família e escuta",
  "Bible verses": "Versículos bíblicos",
  "Proverbs for everyday life and verses of hope": "Provérbios pro dia a dia e versículos de esperança",
  Math: "Matemática",
  "Numbers, tricks and beautiful patterns": "Números, truques e padrões bonitos",
  Science: "Ciência",
  "Physics, chemistry, space and the body": "Física, química, espaço e o corpo",
  Humanities: "Humanas",
  "Philosophy, language, art and society": "Filosofia, linguagem, arte e sociedade",
  "History and wars": "História e guerras",
  "Moments from the past and what they teach": "Momentos do passado e o que eles ensinam",
  ...Object.fromEntries(Object.values(TOPIC_LINES).flat()),
};

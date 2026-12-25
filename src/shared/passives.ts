/**
 * The passive of each pet: a small perk while it's the one on the desktop.
 * These are the texts; what each one does is in src-tauri/src/passives.rs.
 */
export interface Passive {
  icon: string;
  name: string;
  description: string;
}

export const PASSIVES: Readonly<Record<string, Passive>> = {
  droplet: { icon: "💧", name: "Made of Water", description: "+1 drop for every glass." },
  mochi: { icon: "🌅", name: "Sweet Morning", description: "+5 drops for your first glass of the day." },
  cloud: { icon: "☁️", name: "No Rush", description: "+2 drops when you answer a reminder 10 minutes late or more." },
  elf: { icon: "⏳", name: "A Thousand Years", description: "Gains levels 10% faster: time counts for more with it." },
  frog: { icon: "🎲", name: "Lucky Leap", description: "1 in 5 glasses brings +5 drops." },
  penguin: { icon: "🌤️", name: "Early Bird", description: "+3 drops for glasses between 4 and 10 in the morning." },
  mage: {
    icon: "🔥",
    name: "One More!",
    description: "25% chance that an Ultimate item isn't used up. She always has one more in her.",
  },
  slime: {
    icon: "🧪",
    name: "Great Analyst",
    description: "8% chance of turning a common item from a chest into a rare one.",
  },
  ghost: { icon: "🌙", name: "Night Shift", description: "+3 drops for glasses after 6 in the evening." },
  rock: { icon: "🧘", name: "Patience of Stone", description: "Waits 50% longer before it loses its patience." },
  spider: { icon: "🕷️", name: "Long Web", description: "+10 drops for every weekly quest." },
  fox: {
    icon: "👀",
    name: "Keen Nose",
    description: "Daily chests bring a fourth item more often: 25% instead of 18%.",
  },
  reindeer: {
    icon: "🩺",
    name: "Doctor's Orders",
    description: "+3 drops when you answer a reminder within 5 minutes.",
  },
  knight: { icon: "🛡️", name: "Oath Kept", description: "+10 drops for the glass that reaches your daily goal." },
  zombie: { icon: "🎃", name: "Night Owl", description: "+4 drops for glasses between midnight and 4 in the morning." },
  pirate: { icon: "🥤", name: "Banquet", description: "+3 drops per glass, from the fifth of the day on." },
  guardian: {
    icon: "🍔",
    name: "Combo Meal",
    description: "+4 drops for glasses at lunch (11 to 2) and dinner (6 to 9).",
  },
  bunny: { icon: "🎁", name: "Digs It Up", description: "+20% drops from chests." },
};

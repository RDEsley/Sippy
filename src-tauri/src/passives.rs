//! Passives: a small perk each pet has while it's the one on the desktop.
//! The texts live in the UI (`src/shared/passives.ts`); what they do is here.
//! They're bonuses on top, never a penalty for using another pet.

/// What a glass was like, for the passives that look at it.
#[derive(Debug, Default, Clone, Copy)]
pub struct Glass {
    /// Hour of the day, 0 to 23, local time.
    pub hour: u32,
    /// Glasses already logged today, before this one.
    pub before_today: usize,
    pub daily_goal: usize,
    /// Time since the reminder this glass answers, if it answers one.
    pub answered_after_ms: Option<u64>,
    /// A number from 0 to 1, for the pets that count on luck.
    pub luck: f64,
}

const MINUTE: u64 = 60_000;

/// Extra drops for a glass that already pays (up to the daily goal).
pub fn glass_bonus(pet: &str, glass: Glass) -> u64 {
    let answered = glass.answered_after_ms;
    match pet {
        "droplet" => 1,
        "mochi" if glass.before_today == 0 => 5,
        "cloud" if answered.is_some_and(|ms| ms >= 10 * MINUTE) => 2,
        "frog" if glass.luck < 0.2 => 5,
        "penguin" if (4..10).contains(&glass.hour) => 3,
        "ghost" if glass.hour >= 18 => 3,
        "reindeer" if answered.is_some_and(|ms| ms <= 5 * MINUTE) => 3,
        "zombie" if glass.hour < 4 => 4,
        "knight" if glass.before_today + 1 == glass.daily_goal => 10,
        "pirate" if glass.before_today >= 4 => 3,
        "guardian" if (11..14).contains(&glass.hour) || (18..21).contains(&glass.hour) => 4,
        _ => 0,
    }
}

/// Pebble has all the time in the world: it takes longer to lose its patience.
pub fn patience(pet: &str) -> f64 {
    if pet == "rock" { 1.5 } else { 1.0 }
}

/// Extra drops for each weekly quest: the spider weaves long plans.
pub fn weekly_quest_bonus(pet: &str) -> u64 {
    if pet == "spider" { 10 } else { 0 }
}

/// Lumi has practised for a thousand years: her time counts for a bit more.
pub fn time_earned(pet: &str, spent_ms: u64) -> u64 {
    if pet == "elf" {
        spent_ms + spent_ms / 10
    } else {
        spent_ms
    }
}

/// Chance that an Ultimate item isn't used up: Kaboo always has one more in her.
pub fn keeps_ultimate(pet: &str) -> f64 {
    if pet == "mage" { 0.25 } else { 0.0 }
}

/// Chance that a daily chest brings a fourth item: foxes find things.
pub fn fourth_item_chance(pet: &str) -> f64 {
    if pet == "fox" { 0.25 } else { 0.18 }
}

/// Drops found in chests: the bunny digs up some more.
pub fn chest_drops(pet: &str, drops: u64) -> u64 {
    if pet == "bunny" {
        drops + drops.div_ceil(5)
    } else {
        drops
    }
}

/// Chance that a common find turns into a rare one, once per chest: slimes
/// analyse what they eat.
pub fn upgrade_chance(pet: &str) -> f64 {
    if pet == "slime" { 0.08 } else { 0.0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn glass() -> Glass {
        Glass {
            hour: 14,
            before_today: 3,
            daily_goal: 8,
            answered_after_ms: None,
            luck: 0.9,
        }
    }

    #[test]
    fn each_pet_pays_for_what_it_likes() {
        assert_eq!(glass_bonus("droplet", glass()), 1);
        let first = Glass {
            before_today: 0,
            ..glass()
        };
        assert_eq!(glass_bonus("mochi", first), 5);
        assert_eq!(glass_bonus("mochi", glass()), 0);
        let quick = Glass {
            answered_after_ms: Some(MINUTE),
            ..glass()
        };
        let late = Glass {
            answered_after_ms: Some(20 * MINUTE),
            ..glass()
        };
        assert_eq!(glass_bonus("reindeer", quick), 3);
        assert_eq!(glass_bonus("reindeer", late), 0);
        assert_eq!(glass_bonus("cloud", late), 2);
        assert_eq!(glass_bonus("cloud", quick), 0);
        assert_eq!(
            glass_bonus(
                "frog",
                Glass {
                    luck: 0.1,
                    ..glass()
                }
            ),
            5
        );
        assert_eq!(glass_bonus("frog", glass()), 0);
        assert_eq!(glass_bonus("penguin", Glass { hour: 8, ..glass() }), 3);
        assert_eq!(
            glass_bonus(
                "ghost",
                Glass {
                    hour: 21,
                    ..glass()
                }
            ),
            3
        );
        assert_eq!(
            glass_bonus(
                "knight",
                Glass {
                    before_today: 7,
                    ..glass()
                }
            ),
            10
        );
        assert_eq!(glass_bonus("knight", glass()), 0);
        assert_eq!(glass_bonus("zombie", Glass { hour: 2, ..glass() }), 4);
        assert_eq!(glass_bonus("zombie", glass()), 0);
        let fifth = Glass {
            before_today: 4,
            ..glass()
        };
        assert_eq!(glass_bonus("pirate", fifth), 3);
        assert_eq!(glass_bonus("pirate", glass()), 0);
        for (hour, drops) in [
            (10, 0),
            (11, 4),
            (13, 4),
            (14, 0),
            (18, 4),
            (20, 4),
            (21, 0),
        ] {
            assert_eq!(glass_bonus("guardian", Glass { hour, ..glass() }), drops);
        }
    }

    #[test]
    fn the_other_perks_belong_to_one_pet_each() {
        assert_eq!(time_earned("elf", 1000), 1100);
        assert_eq!(time_earned("mage", 1000), 1000);
        assert_eq!(chest_drops("bunny", 10), 12);
        assert_eq!(chest_drops("frog", 10), 10);
        assert_eq!(weekly_quest_bonus("spider"), 10);
        assert!(patience("rock") > patience("frog"));
        assert!(keeps_ultimate("mage") > 0.0 && upgrade_chance("slime") > 0.0);
        assert!(fourth_item_chance("fox") > fourth_item_chance("elf"));
    }
}

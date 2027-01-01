//! Chests: what completing every quest of the day (or of the week) brings.
//!
//! A chest is earned when its quests are claimed and opened whenever the user
//! likes. What's inside is decided here when it opens, never in the UI:
//!
//! * a daily chest holds three items; a fourth may show up, and a fifth only
//!   when the last one is legendary or mythic;
//! * a weekly chest holds five to seven, eight when the last one is that good,
//!   and one of them is always a rare coin;
//! * the last item is the special one, the others are common;
//! * bad luck runs out: an epic comes within [`EPIC_WITHIN`] chests and a
//!   legendary within [`LEGENDARY_WITHIN`].
//!
//! Chests are only ever earned by drinking water. They can't be bought.

use std::cmp::Ordering;
use std::collections::{BTreeMap, BTreeSet, HashSet};
use std::hash::{BuildHasher, Hasher, RandomState};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};

use crate::passives;
use crate::settings::{Store, now_ms};
use crate::sync::{Side, add_up};
use crate::wallet::{EVENT_PETS, WALLET_CHANGED, Wallet, WalletView, chest_key, event_over};

/// The most Ultimate items anyone can keep.
pub const MOST_ULTIMATES: u64 = 21;
/// How many chests can be opened together. The UI's button (`bag.ts`) says the same.
const MOST_AT_ONCE: usize = 10;
/// An epic (or better) comes in this many chests at most.
pub const EPIC_WITHIN: u32 = 10;
/// A legendary (or better) comes in this many chests at most.
pub const LEGENDARY_WITHIN: u32 = 25;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Rarity {
    Common,
    Rare,
    Epic,
    Legendary,
    Mythic,
}
use Rarity::{Common, Epic, Legendary, Mythic, Rare};

/// Accessories chests can bring. The UI's list (`accessories.ts`) must give
/// each the same rarity: a test there reads this one.
pub const LOOT: [(&str, Rarity); 40] = [
    ("party", Common),
    ("flower", Common),
    ("beanie", Common),
    ("glasses", Common),
    ("scarf", Common),
    ("cap", Common),
    ("strawhat", Common),
    ("bandana", Common),
    ("eyepatch", Common),
    ("bow", Rare),
    ("sunglasses", Rare),
    ("bowtie", Rare),
    ("bell", Rare),
    ("tophat", Rare),
    ("headphones", Rare),
    ("chefhat", Rare),
    ("starglasses", Rare),
    ("pearls", Rare),
    ("backpack", Rare),
    ("wizard", Epic),
    ("crown", Epic),
    ("monocle", Epic),
    ("heroscarf", Epic),
    ("catears", Epic),
    ("viking", Epic),
    ("glasses3d", Epic),
    ("lei", Epic),
    ("herocape", Epic),
    ("butterfly", Epic),
    ("blossomcrown", Legendary),
    ("foxmask", Legendary),
    ("visor", Legendary),
    ("moonamulet", Legendary),
    ("angelwings", Legendary),
    ("demonwings", Legendary),
    ("jetpack", Legendary),
    ("flamecrown", Mythic),
    ("galaxyglasses", Mythic),
    ("starheart", Mythic),
    ("cosmicwings", Mythic),
];

/// What an accessory costs in coins. Only the good ones are worth a coin.
pub fn coin_price(item: &str) -> Option<u64> {
    let (_, rarity) = LOOT.iter().find(|(id, _)| *id == item)?;
    match rarity {
        Common | Rare => None,
        Epic => Some(3),
        Legendary => Some(8),
        Mythic => Some(20),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Daily,
    Weekly,
}

impl Kind {
    /// From a chest's id: `daily:<day>` or `weekly:<monday>`.
    fn of(id: &str) -> Option<Self> {
        match id.split_once(':')? {
            ("daily", day) if !day.is_empty() => Some(Self::Daily),
            ("weekly", week) if !week.is_empty() => Some(Self::Weekly),
            _ => None,
        }
    }

    fn rules(self) -> &'static Rules {
        match self {
            Self::Daily => &DAILY,
            Self::Weekly => &WEEKLY,
        }
    }
}

/// The chances of a chest, in the order they're rolled.
struct Rules {
    /// A special pet, while its event is on.
    special: f64,
    /// The last item is legendary or mythic (and one more item comes along).
    jackpot: f64,
    /// ...and then it's mythic.
    mythic: f64,
    /// Rare and epic chances of the last item of a normal chest.
    normal: (f64, f64),
    /// The same when an extra item showed up.
    extra: (f64, f64),
    /// Items of a normal, an extra and a jackpot chest.
    items: [usize; 3],
    /// Chance of the extra item.
    extra_chance: f64,
}

const DAILY: Rules = Rules {
    special: 0.0001,
    jackpot: 0.025,
    mythic: 0.16,
    normal: (0.23, 0.05),
    extra: (0.35, 0.15),
    items: [3, 4, 5],
    extra_chance: 0.18,
};

const WEEKLY: Rules = Rules {
    special: 0.0002,
    jackpot: 0.045,
    mythic: 0.18,
    normal: (0.38, 0.12),
    extra: (0.45, 0.22),
    items: [5, 7, 8],
    extra_chance: 0.35,
};

/// One thing found in a chest.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Found {
    /// "drops", "coin", "ultimate", "hobby", "firework", "accessory" or "pet".
    pub kind: &'static str,
    /// Which accessory or pet.
    pub id: Option<&'static str>,
    pub amount: u64,
    pub rarity: Rarity,
}

/// What the user keeps to use later. Counted as gained and used, not as a
/// balance, so merging two computers never brings back something used.
///
/// Next to each total (`coin`) there's an entry per chest it came from or use
/// it had (`coin@daily:2026-12-24`, `coin@pet:elf`), so what two computers did
/// separately adds up. Anything without an entry is from before they existed.
/// Older versions only look at the totals, and carry the entries along.
#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Bag {
    gained: BTreeMap<String, u64>,
    used: BTreeMap<String, u64>,
    /// Chests earned, opened or not.
    chests: Vec<String>,
    opened: Vec<String>,
    /// Chests opened since the last epic or better, and legendary or better.
    since_epic: u32,
    since_legendary: u32,
    /// Items found in chests, by rarity.
    found: BTreeMap<String, u64>,
}

/// Things kept in the bag to be used later.
const USABLE: [&str; 3] = ["ultimate", "hobby", "firework"];

impl Bag {
    pub fn count(&self, item: &str) -> u64 {
        let of = |counts: &BTreeMap<String, u64>| counts.get(item).copied().unwrap_or(0);
        of(&self.gained).saturating_sub(of(&self.used))
    }

    fn gain(&mut self, item: &str, amount: u64, chest: &str) {
        add(&mut self.gained, item, amount, chest);
    }

    /// Takes `amount` out of the bag, if it's there. `what` says what for, and
    /// is never the same for two different uses.
    pub fn take(&mut self, item: &str, amount: u64, what: &str) -> bool {
        let there = self.count(item) >= amount;
        if there {
            add(&mut self.used, item, amount, what);
        }
        there
    }

    /// Adds a chest that was just earned. Each one comes only once.
    pub fn earn_chest(&mut self, id: String) -> bool {
        let new = Kind::of(&id).is_some() && !self.chests.contains(&id);
        if new {
            self.chests.push(id);
        }
        new
    }

    /// Chests waiting to be opened, oldest first.
    pub fn waiting(&self) -> Vec<String> {
        let waiting = self.chests.iter().filter(|id| !self.opened.contains(id));
        waiting.cloned().collect()
    }

    /// Chests already opened.
    pub fn opened(&self) -> &[String] {
        &self.opened
    }

    /// Everything both computers know of. Merging again changes nothing.
    /// `bought` is what each of them has bought, mine and theirs.
    pub fn merge(&mut self, other: &Self, bought: [&HashSet<String>; 2]) {
        let opened = [&self.opened, &other.opened]
            .map(|chests| chests.iter().cloned().collect::<HashSet<_>>());
        merge_counts(&mut self.gained, &other.gained, [&opened[0], &opened[1]]);
        merge_counts(&mut self.used, &other.used, bought);
        // The same item used on both computers: nobody owes one, or the next
        // ones found would vanish.
        let items: Vec<String> = totals(&self.used).cloned().collect();
        for item in items {
            let used = self.used[&item];
            let owed = used.saturating_sub(self.gained.get(&item).copied().unwrap_or(0));
            if owed > 0 {
                self.gain(&item, owed, &format!("settled:{used}"));
            }
        }
        for (rarity, count) in &other.found {
            let entry = self.found.entry(rarity.clone()).or_default();
            *entry = (*entry).max(*count);
        }
        let union = |mine: &mut Vec<String>, theirs: &[String]| {
            for id in theirs {
                if !mine.contains(id) {
                    mine.push(id.clone());
                }
            }
        };
        // The luck of whoever opened more chests is the newest. Keeping the
        // higher count instead would bring back luck that was already spent.
        let newer = |mine: u32, theirs: u32| match self.opened.len().cmp(&other.opened.len()) {
            Ordering::Less => theirs,
            Ordering::Equal => mine.min(theirs),
            Ordering::Greater => mine,
        };
        let since_epic = newer(self.since_epic, other.since_epic);
        let since_legendary = newer(self.since_legendary, other.since_legendary);
        self.since_epic = since_epic;
        self.since_legendary = since_legendary;
        union(&mut self.chests, &other.chests);
        union(&mut self.opened, &other.opened);
    }
}

/// Adds to the total of an item and notes where it came from or went to.
fn add(counts: &mut BTreeMap<String, u64>, item: &str, amount: u64, what: &str) {
    *counts.entry(item.to_string()).or_default() += amount;
    *counts.entry(format!("{item}@{what}")).or_default() += amount;
}

/// The items counted, without the entries of each.
fn totals(counts: &BTreeMap<String, u64>) -> impl Iterator<Item = &String> {
    counts.keys().filter(|key| !key.contains('@'))
}

/// Adds up the counts of two computers, item by item. `known` is what each of
/// them has already counted, even if there's no entry for it.
fn merge_counts(
    mine: &mut BTreeMap<String, u64>,
    theirs: &BTreeMap<String, u64>,
    known: [&HashSet<String>; 2],
) {
    let items: BTreeSet<String> = totals(mine).chain(totals(theirs)).cloned().collect();
    for item in items {
        let side = |counts: &BTreeMap<String, u64>, known: &HashSet<String>| Side {
            total: counts.get(&item).copied().unwrap_or(0),
            entries: counts
                .iter()
                .filter_map(|(key, count)| {
                    let what = key.strip_prefix(&item)?.strip_prefix('@')?;
                    Some((what.to_string(), *count))
                })
                .collect(),
            known: known.clone(),
        };
        let (total, entries) = add_up(&side(mine, known[0]), &side(theirs, known[1]), |_| None);
        mine.retain(|key, _| {
            key.strip_prefix(&item)
                .is_none_or(|rest| !rest.starts_with('@'))
        });
        for (what, count) in entries {
            mine.insert(format!("{item}@{what}"), count);
        }
        mine.insert(item, total);
    }
}

/// A small random generator (SplitMix64), seeded by the system.
pub struct Dice(u64);

impl Dice {
    pub fn new() -> Self {
        Self(RandomState::new().build_hasher().finish())
    }

    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }

    /// From 0 up to (not including) 1.
    #[allow(clippy::cast_precision_loss)]
    pub fn roll(&mut self) -> f64 {
        (self.next() >> 11) as f64 / (1u64 << 53) as f64
    }

    pub fn chance(&mut self, odds: f64) -> bool {
        self.roll() < odds
    }

    fn between(&mut self, from: u64, to: u64) -> u64 {
        from + self.next() % (to - from + 1)
    }

    fn pick<T: Copy>(&mut self, from: &[T]) -> Option<T> {
        let index = self.next() % (from.len().max(1) as u64);
        from.get(usize::try_from(index).unwrap_or(0)).copied()
    }
}

/// Opens a chest: decides what's inside and puts it all in the wallet.
pub fn open(
    wallet: &mut Wallet,
    id: &str,
    pet: &str,
    now_ms: u64,
    dice: &mut Dice,
) -> Option<Vec<Found>> {
    let kind = Kind::of(id)?;
    if !wallet.bag.waiting().iter().any(|waiting| waiting == id) {
        return None;
    }
    wallet.bag.opened.push(id.to_string());
    wallet.earn(chest_key(id), 0);
    let rules = kind.rules();

    let special = dice
        .chance(rules.special)
        .then(|| {
            let missing: Vec<&'static str> = EVENT_PETS
                .into_iter()
                .filter(|pet| !wallet.owns(pet) && !event_over(pet, now_ms))
                .collect();
            dice.pick(&missing)
        })
        .flatten();
    let due = |since: u32, within: u32| since + 1 >= within;
    let jackpot = special.is_some()
        || due(wallet.bag.since_legendary, LEGENDARY_WITHIN)
        || dice.chance(rules.jackpot);
    let extra_chance = match kind {
        Kind::Daily => passives::fourth_item_chance(pet),
        Kind::Weekly => rules.extra_chance,
    };
    let extra = !jackpot && dice.chance(extra_chance);
    let best = if special.is_some() || (jackpot && dice.chance(rules.mythic)) {
        Mythic
    } else if jackpot {
        Legendary
    } else {
        let (rare, epic) = if extra { rules.extra } else { rules.normal };
        let roll = dice.roll();
        if roll < epic || due(wallet.bag.since_epic, EPIC_WITHIN) {
            Epic
        } else if roll < epic + rare {
            Rare
        } else {
            Common
        }
    };
    let items = rules.items[if jackpot { 2 } else { usize::from(extra) }];

    // Always an Ultimate: it's the prize for a day (or a week) of quests.
    let mut found = vec![give(wallet, ultimate(1), pet, id)];
    if kind == Kind::Weekly {
        // Always a rare coin too, so saving up for a pet moves every week.
        found.push(give(wallet, plain("coin", 1, Rare), pet, id));
    }
    let mut upgrades = passives::upgrade_chance(pet);
    while found.len() + 1 < items {
        let upgraded = dice.chance(upgrades);
        if upgraded {
            upgrades = 0.0;
        }
        let next = something(wallet, if upgraded { Rare } else { Common }, dice);
        found.push(give(wallet, next, pet, id));
    }
    let last = special.map_or_else(
        || something(wallet, best, dice),
        |id| Found {
            kind: "pet",
            id: Some(id),
            amount: 1,
            rarity: Mythic,
        },
    );
    found.push(give(wallet, last, pet, id));

    let bag = &mut wallet.bag;
    bag.since_epic = if best >= Epic { 0 } else { bag.since_epic + 1 };
    bag.since_legendary = if jackpot { 0 } else { bag.since_legendary + 1 };
    for item in &found {
        let rarity = format!("{:?}", item.rarity).to_lowercase();
        *bag.found.entry(rarity).or_default() += 1;
    }
    Some(found)
}

/// Opens chests one after the other, so the odds and the luck are the same as
/// opening them by hand. Any that isn't there is skipped; None if none was.
fn open_many(
    wallet: &mut Wallet,
    ids: &[String],
    pet: &str,
    now_ms: u64,
    dice: &mut Dice,
) -> Option<Vec<Found>> {
    let found: Vec<Found> = ids
        .iter()
        .take(MOST_AT_ONCE)
        .filter_map(|id| open(wallet, id, pet, now_ms, dice))
        .flatten()
        .collect();
    (!found.is_empty()).then_some(found)
}

fn plain(kind: &'static str, amount: u64, rarity: Rarity) -> Found {
    Found {
        kind,
        id: None,
        amount,
        rarity,
    }
}

fn ultimate(amount: u64) -> Found {
    plain("ultimate", amount, Rare)
}

/// Something of a rarity the user doesn't have yet.
fn something(wallet: &Wallet, rarity: Rarity, dice: &mut Dice) -> Found {
    let missing: Vec<&'static str> = LOOT
        .iter()
        .filter(|(id, of)| *of == rarity && !wallet.items.iter().any(|item| item == id))
        .map(|(id, _)| *id)
        .collect();
    let wearable = match rarity {
        Common => 0.06,
        Rare => 0.35,
        Epic => 0.72,
        Legendary => 0.85,
        Mythic => 1.0,
    };
    if dice.chance(wearable)
        && let Some(id) = dice.pick(&missing)
    {
        return Found {
            kind: "accessory",
            id: Some(id),
            amount: 1,
            rarity,
        };
    }
    match rarity {
        Common => match dice.roll() {
            roll if roll < 0.6 => plain("drops", dice.between(5, 15), Common),
            roll if roll < 0.82 => plain("firework", 1, Common),
            _ => plain("hobby", 1, Common),
        },
        Rare if dice.chance(0.3) => ultimate(1),
        Rare => plain("drops", dice.between(25, 45), Rare),
        Epic if dice.chance(0.6) => plain("coin", 1, Epic),
        Epic => plain("drops", dice.between(80, 120), Epic),
        Legendary => plain("coin", 4, Legendary),
        Mythic => plain("coin", 10, Mythic),
    }
}

/// Puts what was found in the wallet. A full bag of Ultimates pays in drops.
fn give(wallet: &mut Wallet, found: Found, pet: &str, chest: &str) -> Found {
    let mut found = found;
    if found.kind == "ultimate" && wallet.bag.count("ultimate") + found.amount > MOST_ULTIMATES {
        found = plain("drops", 25, found.rarity);
    }
    match (found.kind, found.id) {
        ("drops", _) => {
            found.amount = passives::chest_drops(pet, found.amount);
            wallet.earn(chest_key(chest), found.amount);
        }
        ("accessory", Some(id)) => wallet.items.push(id.to_string()),
        ("pet", Some(id)) => wallet.add_pet(id),
        (kind, _) => wallet.bag.gain(kind, found.amount, chest),
    }
    found
}

/// The odds, as the UI shows them: nothing about a chest is a secret.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Odds {
    pub fewest: usize,
    pub most: usize,
    /// Percentage of chests whose best item is of each rarity, common first.
    pub best: [f64; 5],
    /// Percentage of chests with a special pet, while their event is on.
    pub special: f64,
}

fn odds(kind: Kind) -> Odds {
    let rules = kind.rules();
    let modest = 1.0 - rules.jackpot;
    let mix = |normal: f64, extra: f64| {
        modest * (normal * (1.0 - rules.extra_chance) + extra * rules.extra_chance) * 100.0
    };
    let rare = mix(rules.normal.0, rules.extra.0);
    let epic = mix(rules.normal.1, rules.extra.1);
    let mythic = rules.jackpot * rules.mythic * 100.0;
    let legendary = rules.jackpot * 100.0 - mythic;
    Odds {
        fewest: rules.items[0],
        most: rules.items[2],
        best: [
            100.0 - rare - epic - legendary - mythic,
            rare,
            epic,
            legendary,
            mythic,
        ],
        special: rules.special * 100.0,
    }
}

/// The bag as the UI sees it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BagView {
    pub ultimate: u64,
    pub hobby: u64,
    pub firework: u64,
    pub coins: u64,
    pub most_ultimates: u64,
    /// Ids of the chests waiting to be opened, oldest first.
    pub chests: Vec<String>,
    pub opened: usize,
    /// Items found so far, by rarity.
    pub found: BTreeMap<String, u64>,
    /// An epic, and a legendary, come in this many chests at most.
    pub epic_within: u32,
    pub legendary_within: u32,
    pub daily: Odds,
    pub weekly: Odds,
}

impl From<&Bag> for BagView {
    fn from(bag: &Bag) -> Self {
        Self {
            ultimate: bag.count("ultimate"),
            hobby: bag.count("hobby"),
            firework: bag.count("firework"),
            coins: bag.count("coin"),
            most_ultimates: MOST_ULTIMATES,
            chests: bag.waiting(),
            opened: bag.opened.len(),
            found: bag.found.clone(),
            epic_within: EPIC_WITHIN.saturating_sub(bag.since_epic).max(1),
            legendary_within: LEGENDARY_WITHIN.saturating_sub(bag.since_legendary).max(1),
            daily: odds(Kind::Daily),
            weekly: odds(Kind::Weekly),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opened {
    pub wallet: WalletView,
    pub found: Vec<Found>,
}

/// Opens some chests at once, up to [`MOST_AT_ONCE`]. In tester mode
/// `test:daily` and `test:weekly` open one that leaves nothing behind.
#[tauri::command]
pub fn open_chests(
    app: AppHandle,
    store: State<'_, Store>,
    ids: Vec<String>,
) -> Result<Opened, String> {
    let opened = store.wallet_mut(|wallet, settings| {
        let mut dice = Dice::new();
        let pet = &settings.character;
        let test = ids.first().and_then(|id| id.strip_prefix("test:"));
        if let Some(kind) = test.filter(|_| settings.tester_mode) {
            let mut pretend = wallet.clone();
            let id = format!("{kind}:test");
            pretend.bag.earn_chest(id.clone());
            let found = open(&mut pretend, &id, pet, now_ms(), &mut dice)?;
            return Some((found, WalletView::from(&*wallet), true));
        }
        let found = open_many(wallet, &ids, pet, now_ms(), &mut dice)?;
        Some((found, WalletView::from(&*wallet), false))
    });
    let (found, wallet, pretend) = opened.ok_or("no-chest")?;
    if !pretend {
        let _ = app.emit(WALLET_CHANGED, &wallet);
    }
    Ok(Opened { wallet, found })
}

/// Uses an item of the bag, just before the pet does what it's for. In tester
/// mode items never run out. False when there was none.
#[tauri::command]
pub fn use_item(app: AppHandle, store: State<'_, Store>, item: String) -> bool {
    if !USABLE.contains(&item.as_str()) {
        return false;
    }
    let used = store.wallet_mut(|wallet, settings| {
        let keeps =
            item == "ultimate" && Dice::new().chance(passives::keeps_ultimate(&settings.character));
        if settings.tester_mode || (keeps && wallet.bag.count(&item) > 0) {
            return Some(None);
        }
        wallet
            .bag
            .take(&item, 1, &now_ms().to_string())
            .then(|| Some(WalletView::from(&*wallet)))
    });
    if let Some(Some(wallet)) = &used {
        let _ = app.emit(WALLET_CHANGED, wallet);
    }
    used.is_some()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::wallet::EVENT_ENDS_MS;

    const DURING: u64 = EVENT_ENDS_MS - 1;

    /// Opens a chest a day for `days` days and returns what each one had.
    fn play(seed: u64, days: u32, pet: &str) -> (Wallet, Vec<Vec<Found>>) {
        let mut wallet = Wallet::default();
        let mut dice = Dice(seed);
        let chests = (0..days)
            .map(|day| {
                let id = format!("daily:{day}");
                assert!(wallet.bag.earn_chest(id.clone()));
                open(&mut wallet, &id, pet, DURING, &mut dice).unwrap()
            })
            .collect();
        (wallet, chests)
    }

    #[test]
    fn many_chests_at_once_are_the_same_as_one_by_one() {
        let ids: Vec<String> = (0..12).map(|day| format!("daily:{day}")).collect();
        for seed in 0..200 {
            let mut together = Wallet::default();
            for id in &ids {
                together.bag.earn_chest(id.clone());
            }
            let mut one_by_one = together.clone();
            let found = open_many(&mut together, &ids, "fox", DURING, &mut Dice(seed)).unwrap();
            let mut dice = Dice(seed);
            let expected: Vec<Found> = ids[..MOST_AT_ONCE]
                .iter()
                .flat_map(|id| open(&mut one_by_one, id, "fox", DURING, &mut dice).unwrap())
                .collect();
            assert_eq!(format!("{found:?}"), format!("{expected:?}"));
            assert_eq!(together.bag, one_by_one.bag);
            assert_eq!(together.items, one_by_one.items);
            assert_eq!(together.bag.waiting(), ids[MOST_AT_ONCE..]);
        }
    }

    #[test]
    fn a_chest_that_isnt_there_is_skipped() {
        let mut wallet = Wallet::default();
        wallet.bag.earn_chest("daily:1".into());
        let ids = ["daily:1", "daily:1", "daily:2"].map(String::from);
        let found = open_many(&mut wallet, &ids, "fox", DURING, &mut Dice(3)).unwrap();
        assert!((3..=5).contains(&found.len()), "only one chest was there");
        assert_eq!(wallet.bag.opened.len(), 1);
        assert!(open_many(&mut wallet, &ids, "fox", DURING, &mut Dice(3)).is_none());
    }

    #[test]
    fn a_daily_chest_only_has_five_items_for_something_great() {
        for seed in 0..200 {
            for found in play(seed, 60, "fox").1 {
                let best = found.last().unwrap().rarity;
                assert!((3..=5).contains(&found.len()));
                assert_eq!(found.len() == 5, best >= Legendary, "{found:?}");
                assert_eq!(
                    found[0].rarity, Rare,
                    "an Ultimate, or drops for a full bag"
                );
                assert!(found[1..found.len() - 1].iter().all(|f| f.rarity == Common));
            }
        }
    }

    #[test]
    fn a_weekly_chest_is_bigger_and_a_bit_luckier() {
        let mut dice = Dice(7);
        for week in 0..2000 {
            let mut wallet = Wallet::default();
            let id = format!("weekly:{week}");
            wallet.bag.earn_chest(id.clone());
            let found = open(&mut wallet, &id, "frog", DURING, &mut dice).unwrap();
            assert!(wallet.bag.count("coin") >= 1, "always a rare coin");
            assert_eq!((found[1].kind, found[1].amount), ("coin", 1));
            let great = found.last().unwrap().rarity >= Legendary;
            assert_eq!(found.len(), if great { 8 } else { found.len().clamp(5, 7) });
        }
        let (daily, weekly) = (odds(Kind::Daily), odds(Kind::Weekly));
        for rarity in 1..5 {
            assert!(weekly.best[rarity] > daily.best[rarity]);
            assert!(
                weekly.best[rarity] < daily.best[rarity] * 2.6,
                "not too lucky"
            );
        }
        assert!((daily.best.iter().sum::<f64>() - 100.0).abs() < 1e-9);
        assert!((daily.special - 0.01).abs() < 1e-9);
    }

    #[test]
    #[allow(clippy::cast_precision_loss)]
    fn epics_take_about_a_week_and_legendaries_about_twenty_days() {
        let wait = |at_least: Rarity| {
            let total: usize = (0..3000)
                .map(|seed| {
                    let chests = play(seed * 977, LEGENDARY_WITHIN, "frog").1;
                    let first = chests
                        .iter()
                        .position(|found| found.iter().any(|item| item.rarity >= at_least));
                    first.expect("luck never takes longer than promised") + 1
                })
                .sum();
            total as f64 / 3000.0
        };
        let (epic, legendary) = (wait(Epic), wait(Legendary));
        assert!((5.0..=8.5).contains(&epic), "{epic}");
        assert!((17.0..=21.0).contains(&legendary), "{legendary}");
    }

    #[test]
    fn nothing_is_found_twice_and_ultimates_stop_at_the_most() {
        let (wallet, _) = play(3, 900, "bunny");
        let mut items = wallet.items.clone();
        items.sort();
        items.dedup();
        assert_eq!(items.len(), wallet.items.len());
        assert_eq!(wallet.bag.count("ultimate"), MOST_ULTIMATES);
        assert_eq!(wallet.earned, wallet.drops);
    }

    #[test]
    fn a_chest_opens_once_and_only_if_it_was_earned() {
        let mut wallet = Wallet::default();
        let mut dice = Dice(1);
        assert!(open(&mut wallet, "daily:x", "frog", DURING, &mut dice).is_none());
        assert!(!wallet.bag.earn_chest("golden:x".into()));
        assert!(wallet.bag.earn_chest("daily:x".into()));
        assert!(!wallet.bag.earn_chest("daily:x".into()));
        assert!(open(&mut wallet, "daily:x", "frog", DURING, &mut dice).is_some());
        assert!(open(&mut wallet, "daily:x", "frog", DURING, &mut dice).is_none());
        assert!(wallet.bag.waiting().is_empty());
    }

    #[test]
    fn special_pets_only_come_while_their_event_is_on() {
        let found = |now: u64| {
            let mut dice = Dice(11);
            (0..60_000).any(|n| {
                let mut wallet = Wallet::default();
                let id = format!("weekly:{n}");
                wallet.bag.earn_chest(id.clone());
                let found = open(&mut wallet, &id, "frog", now, &mut dice).unwrap();
                found.iter().any(|item| item.kind == "pet")
            })
        };
        assert!(found(DURING));
        assert!(!found(EVENT_ENDS_MS));
    }

    #[test]
    fn used_items_dont_come_back_when_two_computers_merge() {
        let mut here = Bag::default();
        here.gain("ultimate", 3, "daily:0");
        here.earn_chest("daily:a".into());
        let mut there = here.clone();
        assert!(there.take("ultimate", 2, "1"));
        assert!(!there.take("ultimate", 2, "2"));
        there.opened.push("daily:a".into());
        there.earn_chest("weekly:b".into());
        merge(&mut here, &there);
        assert_eq!(here.count("ultimate"), 1);
        assert_eq!(here.waiting(), vec!["weekly:b"]);
        let once = here.clone();
        merge(&mut here, &there);
        assert_eq!(here, once);
    }

    /// Merges bags of people who bought nothing.
    fn merge(here: &mut Bag, there: &Bag) {
        here.merge(there, [&HashSet::new(), &HashSet::new()]);
    }

    /// Both ways around, and again: always the same.
    fn merged(one: &Bag, other: &Bag) -> Bag {
        let (mut here, mut there) = (one.clone(), other.clone());
        merge(&mut here, other);
        merge(&mut there, one);
        assert_eq!((&here.gained, &here.used), (&there.gained, &there.used));
        let once = here.clone();
        merge(&mut here, other);
        merge(&mut here, &there);
        assert_eq!((&here.gained, &here.used), (&once.gained, &once.used));
        once
    }

    #[test]
    fn items_found_and_used_on_two_computers_add_up() {
        // From before there were entries: 5 found, 1 used.
        let old: Bag =
            serde_json::from_str(r#"{"gained":{"ultimate":5,"coin":2},"used":{"ultimate":1}}"#)
                .unwrap();
        assert_eq!(old.count("ultimate"), 4);
        let (mut here, mut there) = (old.clone(), old);
        here.gain("ultimate", 1, "daily:a");
        here.gain("coin", 1, "weekly:a");
        here.take("ultimate", 1, "100");
        there.gain("ultimate", 2, "daily:b");
        there.take("ultimate", 1, "200");
        there.take("ultimate", 1, "300");
        // The same chest, opened on both.
        for bag in [&mut here, &mut there] {
            bag.gain("coin", 1, "weekly:b");
            bag.opened.push("weekly:b".into());
        }
        let both = merged(&here, &there);
        assert_eq!(both.count("ultimate"), 4 + 3 - 3);
        assert_eq!(both.count("coin"), 2 + 1 + 1);
    }

    #[test]
    fn the_same_item_used_twice_leaves_no_debt() {
        let mut here = Bag::default();
        here.gain("hobby", 1, "daily:a");
        let mut there = here.clone();
        here.take("hobby", 1, "100");
        there.take("hobby", 1, "200");
        let mut both = merged(&here, &there);
        assert_eq!(both.count("hobby"), 0);
        both.gain("hobby", 1, "daily:b");
        assert_eq!(merged(&both, &there).count("hobby"), 1);
    }

    #[test]
    fn a_bag_that_went_through_an_older_version_still_adds_up() {
        let mut here = Bag::default();
        here.gain("ultimate", 5, "daily:a");
        here.take("ultimate", 1, "100");
        // It only counts totals, and keeps the entries it doesn't know.
        let mut there = here.clone();
        *there.used.get_mut("ultimate").unwrap() += 2;
        here.take("ultimate", 1, "200");
        assert_eq!(merged(&here, &there).count("ultimate"), 1);
    }

    #[test]
    fn a_chest_opens_the_same_drops_into_the_ledger() {
        let (wallet, _) = play(5, 300, "fox");
        assert_eq!(wallet.ledger.earned.len(), 300, "one entry per chest");
        assert_eq!(wallet.ledger.earned.values().sum::<u64>(), wallet.earned);
    }

    #[test]
    fn luck_that_was_spent_doesnt_come_back_from_the_cloud() {
        let mut here = Bag {
            since_epic: 9,
            since_legendary: 24,
            opened: vec!["daily:a".into()],
            ..Bag::default()
        };
        let cloud = here.clone();
        here.opened.push("daily:b".into());
        (here.since_epic, here.since_legendary) = (0, 0);
        merge(&mut here, &cloud);
        assert_eq!((here.since_epic, here.since_legendary), (0, 0));
        // The other computer catches up, and merging again changes nothing.
        let mut there = cloud;
        merge(&mut there, &here);
        assert_eq!(there, here);
        merge(&mut there, &here);
        assert_eq!(there, here);
    }

    #[test]
    fn only_the_good_accessories_cost_coins() {
        assert_eq!(coin_price("cap"), None);
        assert_eq!(coin_price("crown"), Some(3));
        assert_eq!(coin_price("cosmicwings"), Some(20));
        assert_eq!(coin_price("halo"), None, "trophies are earned");
        let mut ids: Vec<_> = LOOT.iter().map(|(id, _)| id).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), LOOT.len());
    }
}

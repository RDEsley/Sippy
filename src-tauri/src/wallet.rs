//! Drops 💧, the currency for unlocking pets, and which pets the user owns.
//!
//! The balance lives here, not in the UI, and is never derived from the
//! history (which is trimmed): drops are credited as they are earned and
//! every reward pays out once. The UI works out *which* rewards the history
//! has earned (it knows the local time zone, the quests and the trophies);
//! the amount each one pays is decided here.
//!
//! The [`Ledger`] remembers what each of those drops was for, so two computers
//! of the same account add up when they merge (see [`crate::sync`]) and an
//! undone glass takes back exactly what it paid.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};

use crate::chests::{Bag, BagView, LOOT, coin_price};
use crate::passives;
use crate::settings::{History, Settings, Store, now_ms};

/// Sent with the new [`WalletView`] after the balance or the pets change.
pub const WALLET_CHANGED: &str = "wallet:changed";
pub const REWARDS_PAID: &str = "rewards:paid";

/// Pets everyone has from the start.
pub const STARTER_PETS: [&str; 3] = ["droplet", "rock", "cloud"];

/// Drops for each glass of water.
pub const DROPS_PER_GLASS: u64 = 5;

/// What each locked pet costs in the shop. Lumi and Kaboo are the stars.
const PRICES: [(&str, u64); 14] = [
    ("mochi", 300),
    ("frog", 400),
    ("penguin", 500),
    ("slime", 500),
    ("ghost", 650),
    ("fox", 700),
    ("guardian", 700),
    ("reindeer", 750),
    ("spider", 800),
    ("bunny", 850),
    ("knight", 900),
    ("elf", 1800),
    ("mage", 2000),
    ("pirate", 2000),
];

/// How many drops a rare coin stands for when it buys a pet: coins are much
/// harder to come by, so everything costs far fewer of them.
const DROPS_PER_COIN: u64 = 250;

/// Event pets, of the Special rarity: they can only join until the event
/// ends. Whoever has one by then keeps it for good.
pub const EVENT_PETS: [&str; 6] = ["elf", "mage", "ghost", "slime", "reindeer", "pirate"];

/// Pets that aren't out yet: testers can try them, and nobody can get one.
/// The UI has the same list (`UPCOMING_PETS` in src/shared/upcoming.ts).
const UPCOMING_PETS: [&str; 1] = ["zombie"];

/// When the event ends: the end of January 31, 2027, in Brasília.
pub const EVENT_ENDS_MS: u64 = 1_801_450_800_000;

/// Accessories sold for drops; the others come with levels and trophies.
const ITEM_PRICES: [(&str, u64); 1] = [("heroscarf", 250)];

/// Drops for reaching a pet level milestone.
const PET_MILESTONES: [(u32, u64); 5] = [(5, 30), (10, 60), (25, 150), (50, 300), (99, 1000)];

/// How many glasses, and how many rewards, the ledger lists one by one: more
/// than a year of heavy use. Older ones just stay in the totals.
const LEDGER_LIMIT: usize = 4_000;

/// What the drops of the wallet came from and went to, one entry per reward
/// (by its id), glass ([`glass_key`]), chest ([`chest_key`]), pet and accessory.
///
/// It only explains the totals, which are still the real balance: whatever it
/// doesn't list (everything from before it existed, and entries dropped for
/// being old) is part of them too. So an older version, which doesn't know the
/// ledger, still reads and writes correct totals.
#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Ledger {
    pub earned: BTreeMap<String, u64>,
    pub spent: BTreeMap<String, u64>,
}

/// A glass in the [`Ledger`], by when it was logged.
pub fn glass_key(at: u64) -> String {
    format!("glass:{at}")
}

/// A chest in the [`Ledger`], for the drops found in it.
pub fn chest_key(id: &str) -> String {
    format!("chest:{id}")
}

pub fn pet_key(pet: &str) -> String {
    format!("pet:{pet}")
}

pub fn item_key(item: &str) -> String {
    format!("item:{item}")
}

#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Wallet {
    /// Drops to spend.
    pub drops: u64,
    /// Every drop ever earned, spent or not.
    pub earned: u64,
    /// Pets bought or unlocked, besides the starters.
    pub pets: Vec<String>,
    /// Accessories bought with drops.
    pub items: Vec<String>,
    /// Rewards already paid out, so each one pays only once.
    pub claimed: Vec<String>,
    /// Set once the wallet was opened for an existing user (see [`Wallet::open`]).
    pub started: bool,
    /// Chests, and what came out of them to be used later.
    pub bag: Bag,
    /// What each drop was for.
    pub ledger: Ledger,
    /// Drops the last glass paid, in saves from before the ledger: an update
    /// can come between a glass and its undo.
    pub last_glass: u64,
    /// Set once this wallet was checked for Mochi, see [`Wallet::keep_mochi`].
    pub mochi_checked: bool,
}

/// What a reward id is worth.
#[derive(Debug, Clone, PartialEq)]
pub enum Reward {
    Drops(u64),
    Pet(String),
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Paid {
    pub id: String,
    pub drops: u64,
    /// A pet unlocked for free, by its mission.
    pub pet: Option<String>,
    /// The id of a chest that came along, waiting to be opened.
    pub chest: Option<String>,
}

#[derive(Debug, PartialEq)]
pub enum BuyError {
    NotForSale,
    AlreadyOwned,
    /// An event pet, after its event.
    EventOver,
    NotEnoughDrops {
        missing: u64,
    },
    NotEnoughCoins {
        missing: u64,
    },
}

impl Wallet {
    /// Opens the wallet the first time this version runs. Existing users keep
    /// the pet they use and every pet they have spent time with, and get the
    /// drops for the glasses they already drank; rewards for goals, trophies
    /// and levels from before are paid by the UI's first claim.
    pub fn open(&mut self, settings: &Settings, history: &History) {
        if self.started {
            return;
        }
        self.started = true;
        let drops = history.drinks.len() as u64 * DROPS_PER_GLASS;
        self.credit(drops);
        let mut pets: Vec<&str> = history
            .pet_time
            .iter()
            .filter(|(_, ms)| **ms > 0)
            .map(|(id, _)| id.as_str())
            .collect();
        pets.push(&settings.character);
        for pet in pets {
            self.add_pet(pet);
        }
    }

    /// Mochi used to be a starter: whoever was already using Sippy keeps it.
    /// `existing` says whether there was anything saved from before.
    pub fn keep_mochi(&mut self, existing: bool) {
        if !self.mochi_checked {
            self.mochi_checked = true;
            if existing {
                self.add_pet("mochi");
            }
        }
    }

    pub fn owns(&self, pet: &str) -> bool {
        STARTER_PETS.contains(&pet) || self.pets.iter().any(|owned| owned == pet)
    }

    /// Every pet the user can pick: the starters first, then the rest.
    pub fn owned(&self) -> Vec<String> {
        let mut owned: Vec<String> = STARTER_PETS.iter().map(|id| id.to_string()).collect();
        owned.extend(self.pets.iter().filter(|pet| is_pet(pet)).cloned()); // Never starters: see `add_pet`.
        owned
    }

    /// Takes back drops paid by mistake (a glass undone).
    fn take_back(&mut self, drops: u64) {
        self.drops = self.drops.saturating_sub(drops);
        self.earned = self.earned.saturating_sub(drops);
    }

    /// Adds drops without saying what for. New ones should use [`Wallet::earn`].
    pub fn credit(&mut self, drops: u64) {
        self.drops += drops;
        self.earned += drops;
    }

    /// Adds drops and notes what they were for. A 0 is noted too: it tells a
    /// glass that paid nothing from one whose pay isn't known.
    pub fn earn(&mut self, key: String, drops: u64) {
        self.credit(drops);
        *self.ledger.earned.entry(key).or_default() += drops;
    }

    /// Pays a glass of water.
    pub fn pay_glass(&mut self, at: u64, drops: u64) {
        self.earn(glass_key(at), drops);
        self.drop_old_entries();
    }

    /// Takes back what the glass logged at `at` paid. One from before the
    /// ledger takes `unlisted` at least, or what the save remembers it paid.
    pub fn undo_glass(&mut self, at: u64, unlisted: u64) {
        let paid = match self.ledger.earned.remove(&glass_key(at)) {
            Some(paid) => paid,
            None if unlisted > 0 => std::mem::take(&mut self.last_glass).max(unlisted),
            None => 0,
        };
        self.take_back(paid);
    }

    /// Keeps the ledger short. The totals don't change, and merging still knows
    /// the glass or the reward was paid: it's in the history or in `claimed`.
    pub fn drop_old_entries(&mut self) {
        let earned = &mut self.ledger.earned;
        let glasses: Vec<String> = earned
            .keys()
            .filter(|key| key.starts_with("glass:"))
            .cloned()
            .collect();
        for key in glasses.iter().rev().skip(LEDGER_LIMIT) {
            earned.remove(key);
        }
        for id in self.claimed.iter().rev().skip(LEDGER_LIMIT) {
            earned.remove(id);
        }
    }

    /// Pays every reward in `ids` that wasn't paid yet and is a real reward.
    /// `with_pet` is the pet on the desktop, for its passive.
    pub fn claim(&mut self, ids: &[String], now_ms: u64, with_pet: &str) -> Vec<Paid> {
        let mut paid = Vec::new();
        for id in ids {
            if self.claimed.contains(id) {
                continue;
            }
            let Some(reward) = reward_for(id) else {
                continue;
            };
            // Not marked as claimed, so it still pays if the event comes back.
            if matches!(&reward, Reward::Pet(pet) if event_over(pet, now_ms)) {
                continue;
            }
            self.claimed.push(id.clone());
            match reward {
                Reward::Drops(drops) => {
                    let bonus = if id.starts_with("weekly:") {
                        passives::weekly_quest_bonus(with_pet)
                    } else {
                        0
                    };
                    let drops = drops + bonus;
                    let chest = chest_for(id).filter(|chest| self.bag.earn_chest(chest.clone()));
                    self.earn(id.clone(), drops);
                    paid.push(Paid {
                        id: id.clone(),
                        drops,
                        pet: None,
                        chest,
                    });
                }
                Reward::Pet(pet) => {
                    if !self.owns(&pet) {
                        self.add_pet(&pet);
                        paid.push(Paid {
                            id: id.clone(),
                            drops: 0,
                            pet: Some(pet),
                            chest: None,
                        });
                    }
                }
            }
        }
        paid
    }

    /// Buys a pet from the shop, if there are enough drops.
    pub fn buy(&mut self, pet: &str, now_ms: u64) -> Result<u64, BuyError> {
        let price = price_of(pet).ok_or(BuyError::NotForSale)?;
        if self.owns(pet) {
            return Err(BuyError::AlreadyOwned);
        }
        if event_over(pet, now_ms) {
            return Err(BuyError::EventOver);
        }
        self.spend(price, pet_key(pet))?;
        self.add_pet(pet);
        Ok(price)
    }

    /// Buys a pet with rare coins instead of drops.
    pub fn buy_pet_with_coins(&mut self, pet: &str, now_ms: u64) -> Result<u64, BuyError> {
        let price = pet_coin_price(pet).ok_or(BuyError::NotForSale)?;
        if self.owns(pet) {
            return Err(BuyError::AlreadyOwned);
        }
        if event_over(pet, now_ms) {
            return Err(BuyError::EventOver);
        }
        self.spend_coins(price, &pet_key(pet))?;
        self.add_pet(pet);
        Ok(price)
    }

    /// Buys an accessory from the shop, if there are enough drops.
    pub fn buy_item(&mut self, item: &str) -> Result<u64, BuyError> {
        let price = item_price(item).ok_or(BuyError::NotForSale)?;
        if self.items.iter().any(|owned| owned == item) {
            return Err(BuyError::AlreadyOwned);
        }
        self.spend(price, item_key(item))?;
        self.items.push(item.to_string());
        Ok(price)
    }

    /// Buys an epic, legendary or mythic accessory with coins.
    pub fn buy_with_coins(&mut self, item: &str) -> Result<u64, BuyError> {
        let price = coin_price(item).ok_or(BuyError::NotForSale)?;
        if self.items.iter().any(|owned| owned == item) {
            return Err(BuyError::AlreadyOwned);
        }
        self.spend_coins(price, &item_key(item))?;
        self.items.push(item.to_string());
        Ok(price)
    }

    fn spend_coins(&mut self, price: u64, what: &str) -> Result<(), BuyError> {
        if self.bag.take("coin", price, what) {
            Ok(())
        } else {
            Err(BuyError::NotEnoughCoins {
                missing: price - self.bag.count("coin"),
            })
        }
    }

    fn spend(&mut self, price: u64, what: String) -> Result<(), BuyError> {
        if self.drops < price {
            return Err(BuyError::NotEnoughDrops {
                missing: price - self.drops,
            });
        }
        self.drops -= price;
        self.ledger.spent.insert(what, price);
        Ok(())
    }

    pub(crate) fn add_pet(&mut self, pet: &str) {
        if is_pet(pet) && !self.owns(pet) {
            self.pets.push(pet.to_string());
        }
    }
}

/// A pet this version has. Saves may still name one that was retired (Boba).
pub fn is_pet(pet: &str) -> bool {
    STARTER_PETS.contains(&pet) || price_of(pet).is_some()
}

/// Whether a pet is still being tried out by testers.
pub fn is_upcoming(pet: &str) -> bool {
    UPCOMING_PETS.contains(&pet)
}

/// Whether a pet can't join any more, because its event ended.
pub(crate) fn event_over(pet: &str, now_ms: u64) -> bool {
    EVENT_PETS.contains(&pet) && now_ms >= EVENT_ENDS_MS
}

pub fn price_of(pet: &str) -> Option<u64> {
    PRICES
        .iter()
        .find(|(id, _)| *id == pet)
        .map(|(_, price)| *price)
}

/// What a pet costs in rare coins.
pub fn pet_coin_price(pet: &str) -> Option<u64> {
    price_of(pet).map(|drops| drops.div_ceil(DROPS_PER_COIN))
}

pub fn item_price(item: &str) -> Option<u64> {
    ITEM_PRICES
        .iter()
        .find(|(id, _)| *id == item)
        .map(|(_, price)| *price)
}

/// The chest a reward brings along, if it does: every quest of a day or a week.
fn chest_for(id: &str) -> Option<String> {
    match id.split_once(':')? {
        ("dailies", day) => Some(format!("daily:{day}")),
        ("weeklies", week) => Some(format!("weekly:{week}")),
        _ => None,
    }
}

/// What a reward is worth, from its id:
///
/// * `goal:<day>`: the daily goal reached that day.
/// * `daily:<day>:<quest>` and `dailies:<day>`: a daily quest, and all of them.
/// * `weekly:<monday>:<quest>` and `weeklies:<monday>`: a weekly quest, and all of them.
/// * `trophy:<id>`: a trophy.
/// * `level:<n>`: the player reached level n.
/// * `petlevel:<pet>:<level>`: a pet reached a milestone level.
/// * `unlock:<pet>`: a pet's mission is done, so it's free.
pub fn reward_for(id: &str) -> Option<Reward> {
    let mut parts = id.split(':');
    let kind = parts.next()?;
    let rest: Vec<&str> = parts.collect();
    let drops = match (kind, rest.as_slice()) {
        ("goal", [day]) if !day.is_empty() => 20,
        ("daily", [day, quest]) if !day.is_empty() && !quest.is_empty() => 10,
        ("dailies", [day]) if !day.is_empty() => 40,
        ("weekly", [week, quest]) if !week.is_empty() && !quest.is_empty() => 50,
        ("weeklies", [week]) if !week.is_empty() => 150,
        ("trophy", [trophy]) if !trophy.is_empty() => 40,
        ("level", [level]) => {
            let level: u64 = level.parse().ok()?;
            if !(2..=999).contains(&level) {
                return None;
            }
            level * 5
        }
        ("petlevel", [pet, level]) if !pet.is_empty() => {
            let level: u32 = level.parse().ok()?;
            PET_MILESTONES
                .iter()
                .find(|(milestone, _)| *milestone == level)?
                .1
        }
        ("unlock", [pet]) => {
            price_of(pet)?;
            return Some(Reward::Pet(pet.to_string()));
        }
        _ => return None,
    };
    Some(Reward::Drops(drops))
}

/// The wallet as the UI sees it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WalletView {
    pub drops: u64,
    pub earned: u64,
    /// Pets the user owns, starters included.
    pub pets: Vec<String>,
    pub prices: Vec<PriceTag>,
    /// Accessories bought with drops.
    pub items: Vec<String>,
    pub item_prices: Vec<PriceTag>,
    /// Special pets, only available until `event_ends_ms`.
    pub event_pets: Vec<String>,
    pub event_ends_ms: u64,
    /// Rewards already paid out.
    pub claimed: Vec<String>,
    /// What the best accessories cost in coins.
    pub coin_prices: Vec<PriceTag>,
    /// What each locked pet costs in coins.
    pub pet_coin_prices: Vec<PriceTag>,
    pub bag: BagView,
}

#[derive(Debug, Clone, Serialize)]
pub struct PriceTag {
    pub id: String,
    pub price: u64,
}

fn price_tags(prices: &[(&str, u64)]) -> Vec<PriceTag> {
    prices
        .iter()
        .map(|(id, price)| PriceTag {
            id: id.to_string(),
            price: *price,
        })
        .collect()
}

impl From<&Wallet> for WalletView {
    fn from(wallet: &Wallet) -> Self {
        Self {
            drops: wallet.drops,
            earned: wallet.earned,
            pets: wallet.owned(),
            prices: price_tags(&PRICES),
            items: wallet.items.clone(),
            item_prices: price_tags(&ITEM_PRICES),
            event_pets: EVENT_PETS.iter().map(|id| id.to_string()).collect(),
            event_ends_ms: EVENT_ENDS_MS,
            claimed: wallet.claimed.clone(),
            coin_prices: LOOT
                .iter()
                .filter_map(|(id, _)| {
                    let price = coin_price(id)?;
                    Some(PriceTag {
                        id: id.to_string(),
                        price,
                    })
                })
                .collect(),
            pet_coin_prices: PRICES
                .iter()
                .filter_map(|(id, _)| {
                    let price = pet_coin_price(id)?;
                    Some(PriceTag {
                        id: id.to_string(),
                        price,
                    })
                })
                .collect(),
            bag: BagView::from(&wallet.bag),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Claimed {
    pub wallet: WalletView,
    pub paid: Vec<Paid>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Purchase {
    pub wallet: WalletView,
    /// Tester mode: it went through, but no real drops were spent.
    pub simulated: bool,
}

#[tauri::command]
pub fn get_wallet(store: State<'_, Store>) -> WalletView {
    store.wallet(|wallet, _| WalletView::from(wallet))
}

/// Pays the rewards the UI found in the history (only new ones count).
#[tauri::command]
pub fn claim_rewards(app: AppHandle, store: State<'_, Store>, ids: Vec<String>) -> Claimed {
    let (paid, wallet) = store.wallet_mut(|wallet, settings| {
        let paid = wallet.claim(&ids, now_ms(), &settings.character);
        (paid, WalletView::from(&*wallet))
    });
    if !paid.is_empty() {
        let _ = app.emit(WALLET_CHANGED, &wallet);
        // The desktop pet celebrates them, whichever window claimed them.
        let _ = app.emit(REWARDS_PAID, &paid);
    }
    Claimed { wallet, paid }
}

/// Buys a pet with drops, or with `coins`. In tester mode it always goes through
/// and spends nothing, so the shop can be tried without touching the real balance.
#[tauri::command]
pub fn buy_pet(
    app: AppHandle,
    store: State<'_, Store>,
    id: String,
    coins: bool,
) -> Result<Purchase, String> {
    let result = store.wallet_mut(|wallet, settings| {
        if settings.tester_mode {
            return price_of(&id)
                .map(|_| (WalletView::from(&*wallet), true))
                .ok_or(BuyError::NotForSale);
        }
        let bought = if coins {
            wallet.buy_pet_with_coins(&id, now_ms())
        } else {
            wallet.buy(&id, now_ms())
        };
        bought.map(|_| (WalletView::from(&*wallet), false))
    });
    finish_purchase(&app, result)
}

/// Buys an accessory with drops, or with `coins`; simulated in tester mode, like [`buy_pet`].
#[tauri::command]
pub fn buy_item(
    app: AppHandle,
    store: State<'_, Store>,
    id: String,
    coins: bool,
) -> Result<Purchase, String> {
    let result = store.wallet_mut(|wallet, settings| {
        if settings.tester_mode {
            let price = if coins {
                coin_price(&id)
            } else {
                item_price(&id)
            };
            return price
                .map(|_| (WalletView::from(&*wallet), true))
                .ok_or(BuyError::NotForSale);
        }
        let bought = if coins {
            wallet.buy_with_coins(&id)
        } else {
            wallet.buy_item(&id)
        };
        bought.map(|_| (WalletView::from(&*wallet), false))
    });
    finish_purchase(&app, result)
}

fn finish_purchase(
    app: &AppHandle,
    result: Result<(WalletView, bool), BuyError>,
) -> Result<Purchase, String> {
    match result {
        Ok((wallet, simulated)) => {
            if !simulated {
                let _ = app.emit(WALLET_CHANGED, &wallet);
            }
            Ok(Purchase { wallet, simulated })
        }
        Err(BuyError::NotForSale) => Err("not-for-sale".into()),
        Err(BuyError::AlreadyOwned) => Err("already-owned".into()),
        Err(BuyError::EventOver) => Err("event-over".into()),
        Err(BuyError::NotEnoughDrops { missing } | BuyError::NotEnoughCoins { missing }) => {
            Err(format!("missing:{missing}"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// While the event is on, and right when it ends.
    const DURING: u64 = EVENT_ENDS_MS - 1;
    const AFTER: u64 = EVENT_ENDS_MS;

    #[test]
    fn event_pets_can_only_join_during_the_event() {
        for pet in EVENT_PETS {
            let mut wallet = Wallet {
                drops: 5000,
                ..Wallet::default()
            };
            assert_eq!(wallet.buy(pet, AFTER), Err(BuyError::EventOver));
            assert_eq!(wallet.drops, 5000, "nothing is spent");
            let unlock = [format!("unlock:{pet}")];
            assert!(wallet.claim(&unlock, AFTER, "frog").is_empty());
            assert!(
                wallet.claimed.is_empty(),
                "it can still pay if the event returns"
            );
            assert_eq!(wallet.claim(&unlock, DURING, "frog").len(), 1);
            assert!(wallet.owns(pet), "and it stays after the event");
            assert_eq!(wallet.buy(pet, AFTER), Err(BuyError::AlreadyOwned));
        }
        let mut wallet = Wallet {
            drops: 400,
            ..Wallet::default()
        };
        assert_eq!(wallet.buy("frog", AFTER), Ok(400), "the others never leave");
    }

    #[test]
    fn a_pet_can_be_bought_with_coins_for_a_smaller_price() {
        for (pet, drops) in PRICES {
            let coins = pet_coin_price(pet).unwrap();
            assert!((1..=8).contains(&coins) && coins * 100 < drops);
        }
        let mut wallet: Wallet =
            serde_json::from_str(r#"{"drops":9000,"bag":{"gained":{"coin":10}}}"#).unwrap();
        assert_eq!(
            wallet.buy_pet_with_coins("elf", AFTER),
            Err(BuyError::EventOver)
        );
        assert_eq!(wallet.buy_pet_with_coins("elf", DURING), Ok(8));
        assert!(wallet.owns("elf"));
        assert_eq!((wallet.bag.count("coin"), wallet.drops), (2, 9000));
        assert_eq!(
            wallet.buy_pet_with_coins("mage", DURING),
            Err(BuyError::NotEnoughCoins { missing: 6 })
        );
        assert_eq!(wallet.bag.count("coin"), 2, "nothing is spent");
        assert_eq!(
            wallet.buy_pet_with_coins("droplet", DURING),
            Err(BuyError::NotForSale)
        );
    }

    fn history(drinks: usize, pets: &[(&str, u64)]) -> History {
        History {
            drinks: vec![1; drinks],
            pet_time: pets.iter().map(|(id, ms)| (id.to_string(), *ms)).collect(),
            ..History::default()
        }
    }

    fn settings(character: &str) -> Settings {
        Settings {
            character: character.into(),
            ..Settings::default()
        }
    }

    #[test]
    fn starters_are_owned_and_the_rest_are_for_sale() {
        let wallet = Wallet::default();
        for pet in STARTER_PETS {
            assert!(wallet.owns(pet));
            assert_eq!(price_of(pet), None);
        }
        for (pet, _) in PRICES {
            assert!(!wallet.owns(pet));
        }
        assert!(price_of("elf").unwrap() > price_of("ghost").unwrap());
        assert!(price_of("mage").unwrap() >= price_of("elf").unwrap());
    }

    #[test]
    fn whoever_already_had_mochi_keeps_it() {
        let mut old = Wallet::default();
        old.keep_mochi(true);
        assert!(old.owns("mochi") && old.owns("rock"));

        let mut new = Wallet::default();
        new.keep_mochi(false);
        assert!(!new.owns("mochi"), "a new install buys it");
        new.keep_mochi(true);
        assert!(!new.owns("mochi"), "only checked once");
    }

    #[test]
    fn a_retired_pet_is_neither_owned_nor_offered() {
        let mut wallet = Wallet::default();
        wallet.open(&settings("boba"), &history(2, &[("boba", 60_000)]));
        assert_eq!(wallet.drops, 2 * DROPS_PER_GLASS, "the progress stays");
        assert!(!wallet.owns("boba"));
        assert_eq!(wallet.owned(), STARTER_PETS);
        assert_eq!(wallet.buy("boba", DURING), Err(BuyError::NotForSale));
    }

    #[test]
    fn a_pet_that_isnt_out_yet_cant_be_had_in_any_way() {
        for pet in UPCOMING_PETS {
            assert!(!is_pet(pet) && !EVENT_PETS.contains(&pet));
            assert_eq!(pet_coin_price(pet), None);
            let mut wallet: Wallet =
                serde_json::from_str(r#"{"drops":99999,"bag":{"gained":{"coin":99}}}"#).unwrap();
            // A tester spent time with it, and opens the wallet for the first time.
            wallet.open(&settings(pet), &history(0, &[(pet, 60_000)]));
            assert_eq!(wallet.buy(pet, DURING), Err(BuyError::NotForSale));
            assert_eq!(
                wallet.buy_pet_with_coins(pet, DURING),
                Err(BuyError::NotForSale)
            );
            let unlock = [format!("unlock:{pet}")];
            assert!(wallet.claim(&unlock, DURING, "frog").is_empty());
            assert_eq!(wallet.owned(), STARTER_PETS);
        }
    }

    #[test]
    fn opening_keeps_the_pets_in_use_and_pays_past_glasses() {
        let mut wallet = Wallet::default();
        wallet.open(
            &settings("mage"),
            &history(30, &[("frog", 60_000), ("ghost", 0), ("droplet", 5)]),
        );
        assert_eq!(wallet.drops, 30 * DROPS_PER_GLASS);
        assert!(wallet.owns("mage"));
        assert!(wallet.owns("frog"));
        assert!(!wallet.owns("ghost"), "no time with it, no pet");

        // Only once.
        wallet.open(&settings("mage"), &history(30, &[]));
        assert_eq!(wallet.drops, 30 * DROPS_PER_GLASS);
    }

    #[test]
    fn a_new_user_starts_with_nothing() {
        let mut wallet = Wallet::default();
        wallet.open(&Settings::default(), &History::default());
        assert_eq!(wallet.drops, 0);
        assert!(wallet.pets.is_empty());
        assert!(wallet.started);
    }

    #[test]
    fn rewards_pay_once() {
        let mut wallet = Wallet::default();
        let ids = vec![
            "goal:2026-12-12".to_string(),
            "trophy:first-sip".into(),
            "level:3".into(),
            "petlevel:droplet:10".into(),
        ];
        let paid = wallet.claim(&ids, DURING, "frog");
        assert_eq!(paid.iter().map(|p| p.drops).sum::<u64>(), 20 + 40 + 15 + 60);
        assert_eq!(wallet.drops, 135);
        assert!(wallet.claim(&ids, DURING, "frog").is_empty());
        assert_eq!(wallet.drops, 135);
    }

    #[test]
    fn finishing_every_quest_pays_a_bonus() {
        assert_eq!(reward_for("dailies:2026-12-18"), Some(Reward::Drops(40)));
        assert_eq!(reward_for("weeklies:2026-12-14"), Some(Reward::Drops(150)));
        assert_eq!(reward_for("weeklies:"), None);
    }

    #[test]
    fn unknown_or_odd_rewards_pay_nothing() {
        for id in [
            "",
            "goal",
            "goal:",
            "level:1",
            "level:x",
            "petlevel:droplet:7",
            "unlock:droplet",
            "unlock:nobody",
            "jackpot:1000000",
        ] {
            assert_eq!(reward_for(id), None, "{id}");
        }
    }

    #[test]
    fn a_finished_mission_unlocks_its_pet() {
        let mut wallet = Wallet::default();
        let paid = wallet.claim(&["unlock:frog".to_string()], DURING, "frog");
        assert_eq!(paid[0].pet.as_deref(), Some("frog"));
        assert!(wallet.owns("frog"));
        assert_eq!(wallet.drops, 0);
    }

    #[test]
    fn an_accessory_is_bought_once() {
        let mut wallet = Wallet::default();
        assert_eq!(
            wallet.buy_item("heroscarf"),
            Err(BuyError::NotEnoughDrops { missing: 250 })
        );
        wallet.credit(600);
        assert_eq!(wallet.buy_item("heroscarf"), Ok(250));
        assert_eq!(wallet.drops, 350);
        assert_eq!(wallet.items, vec!["heroscarf"]);
        assert_eq!(wallet.buy_item("heroscarf"), Err(BuyError::AlreadyOwned));
        assert_eq!(wallet.buy_item("crown"), Err(BuyError::NotForSale));
        assert_eq!(wallet.drops, 350);
    }

    #[test]
    fn a_wallet_from_before_the_accessory_shop_still_loads() {
        let wallet: Wallet =
            serde_json::from_str(r#"{"drops":40,"earned":90,"pets":["frog"],"started":true}"#)
                .unwrap();
        assert_eq!((wallet.drops, wallet.earned), (40, 90));
        assert!(wallet.owns("frog"));
        assert!(wallet.items.is_empty());
    }

    #[test]
    fn buying_needs_enough_drops() {
        let mut wallet = Wallet::default();
        wallet.credit(450);
        assert_eq!(
            wallet.buy("elf", DURING),
            Err(BuyError::NotEnoughDrops { missing: 1350 })
        );
        assert_eq!(wallet.buy("droplet", DURING), Err(BuyError::NotForSale));
        assert_eq!(wallet.buy("frog", DURING), Ok(400));
        assert_eq!(wallet.drops, 50);
        assert_eq!(wallet.earned, 450);
        assert!(wallet.owns("frog"));
        assert_eq!(wallet.buy("frog", DURING), Err(BuyError::AlreadyOwned));
    }

    #[test]
    fn the_ledger_says_what_every_drop_was_for() {
        let mut wallet = Wallet::default();
        wallet.claim(&["goal:a".to_string(), "weekly:b:c".into()], DURING, "frog");
        wallet.pay_glass(7, 405);
        wallet.buy("frog", DURING).unwrap();
        let listed = wallet.ledger.earned.values().sum::<u64>();
        assert_eq!((wallet.earned, listed), (475, 475));
        assert_eq!(
            wallet.ledger.spent,
            BTreeMap::from([("pet:frog".into(), 400)])
        );
        let json = serde_json::to_string(&wallet).unwrap();
        assert_eq!(serde_json::from_str::<Wallet>(&json).unwrap(), wallet);
    }

    #[test]
    fn a_ledger_of_many_years_stays_short_and_keeps_the_balance() {
        let mut wallet = Wallet::default();
        let glasses = LEDGER_LIMIT as u64 + 500;
        for at in 0..glasses {
            wallet.pay_glass(1_800_000_000_000 + at, 5);
        }
        assert_eq!(wallet.ledger.earned.len(), LEDGER_LIMIT);
        assert_eq!((wallet.drops, wallet.earned), (glasses * 5, glasses * 5));
        let newest = glass_key(1_800_000_000_000 + glasses - 1);
        assert!(wallet.ledger.earned.contains_key(&newest));
    }

    #[test]
    fn finishing_every_quest_brings_a_chest() {
        let mut wallet = Wallet::default();
        let ids = ["dailies:2026-12-24".to_string(), "weekly:w:drink".into()];
        let paid = wallet.claim(&ids, DURING, "spider");
        assert_eq!(paid[0].chest.as_deref(), Some("daily:2026-12-24"));
        assert_eq!((paid[1].drops, &paid[1].chest), (60, &None));
        assert_eq!(wallet.bag.waiting(), vec!["daily:2026-12-24"]);
        assert!(wallet.claim(&ids, DURING, "spider").is_empty());
    }

    #[test]
    fn coins_only_buy_what_they_can_pay_for() {
        let mut wallet = Wallet::default();
        assert_eq!(
            wallet.buy_with_coins("crown"),
            Err(BuyError::NotEnoughCoins { missing: 3 })
        );
        assert_eq!(wallet.buy_with_coins("cap"), Err(BuyError::NotForSale));
        wallet.bag = serde_json::from_str(r#"{"gained":{"coin":4}}"#).unwrap();
        assert_eq!(wallet.buy_with_coins("crown"), Ok(3));
        assert_eq!(wallet.bag.count("coin"), 1);
        assert_eq!(wallet.buy_with_coins("crown"), Err(BuyError::AlreadyOwned));
    }
}

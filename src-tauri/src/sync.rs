//! Merging two saves of the same account: this computer's and the one in
//! the cloud. Pure and tested, so syncing never loses progress.
//!
//! The rules are chosen so that syncing the same two saves again changes
//! nothing (merging is idempotent), and so that nothing earned on either
//! computer is ever lost:
//!
//! * every history list is the union of both, without duplicates;
//! * play sessions that overlap are joined;
//! * time with each pet keeps the larger of the two;
//! * pets, accessories, chests and paid rewards are the union of both;
//! * drops and the items of the bag add up what each computer earned and spent
//!   by itself, and count once what they share (see [`add_up`]);
//! * a glass undone on either one is undone, along with its drops;
//! * the plans of both are kept, and this computer's is the one in use.

use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};

use crate::settings::{HISTORY_LIMIT, History, SavedData, Settings, trim, trim_plans};
use crate::wallet::{
    DROPS_PER_GLASS, Reward, Wallet, chest_key, glass_key, item_key, pet_key, reward_for,
};

/// Folds `cloud` into `local`. Settings stay this computer's, unless
/// `take_settings` (a fresh install signing in to an existing account).
pub fn merge(local: &mut SavedData, cloud: SavedData, take_settings: bool, now: u64) {
    merge_wallet(local, &cloud); // First: it looks at each history on its own.
    let plans = cloud.history.plans.clone();
    merge_history(&mut local.history, cloud.history);
    if take_settings {
        local.settings = with_this_computer(cloud.settings, &local.settings).within_limits();
        local.settings.replace_retired_pet();
        local.history.plans = plans;
        local.note_plan(now);
    } else {
        local.note_plan(now);
        merge_plans(&mut local.history.plans, &plans, now);
    }
}

/// Adds the plans of the cloud to this computer's, whose first and last ones
/// stay: the days before any change, and what its settings say now.
fn merge_plans(local: &mut Vec<[u64; 3]>, cloud: &[[u64; 3]], now: u64) {
    let Some(&current) = local.last() else { return };
    // The cloud already knows this computer's plan, so anything after it is
    // what another computer, set up differently, uses. Taking it would make
    // the two take turns adding theirs back at every sync.
    let met = current[0] > 0 && cloud.contains(&current);
    for plan in cloud {
        let known = plan[0] == 0 || local.iter().any(|mine| mine[0] == plan[0]);
        if !known && !(met && plan[0] > current[0]) {
            local.push(*plan);
        }
    }
    local.sort_unstable();
    let last = local[local.len() - 1];
    if last[1..] != current[1..] {
        local.push([now.max(last[0] + 1), current[1], current[2]]);
    }
    trim_plans(local);
}

/// The cloud's settings, keeping what only makes sense on this computer.
fn with_this_computer(cloud: Settings, here: &Settings) -> Settings {
    Settings {
        start_with_windows: here.start_with_windows,
        open_window_at_startup: here.open_window_at_startup,
        frame_rate: here.frame_rate,
        drink_shortcut: here.drink_shortcut.clone(),
        ..cloud
    }
}

fn merge_history(local: &mut History, cloud: History) {
    let History {
        drinks,
        undone,
        reminders,
        swallows,
        snoozes,
        pets,
        throws,
        spills,
        chats,
        tricks,
        tasks,
        hurts,
        comforts,
        sessions,
        pet_time,
        plans: _, // See `merge_plans`.
    } = cloud;
    union(&mut local.drinks, drinks);
    union(&mut local.undone, undone);
    let undone = &local.undone;
    local.drinks.retain(|at| undone.binary_search(at).is_err());
    union(&mut local.reminders, reminders);
    union(&mut local.swallows, swallows);
    union(&mut local.snoozes, snoozes);
    union(&mut local.pets, pets);
    union(&mut local.throws, throws);
    union(&mut local.spills, spills);
    union(&mut local.chats, chats);
    union(&mut local.tricks, tricks);
    union(&mut local.tasks, tasks);
    union(&mut local.hurts, hurts);
    union(&mut local.comforts, comforts);
    join_sessions(&mut local.sessions, sessions);
    keep_most_time(&mut local.pet_time, pet_time);
}

fn union(list: &mut Vec<u64>, other: Vec<u64>) {
    list.extend(other);
    list.sort_unstable();
    list.dedup();
    trim(list);
}

/// Both lists of [start, end] periods, with overlapping ones joined.
fn join_sessions(sessions: &mut Vec<[u64; 2]>, other: Vec<[u64; 2]>) {
    let mut all: Vec<[u64; 2]> = sessions.drain(..).chain(other).collect();
    all.sort_unstable();
    for [start, end] in all {
        match sessions.last_mut() {
            Some(last) if start <= last[1] => last[1] = last[1].max(end),
            _ => sessions.push([start, end]),
        }
    }
    trim(sessions);
}

fn keep_most_time(time: &mut HashMap<String, u64>, other: HashMap<String, u64>) {
    for (pet, ms) in other {
        let entry = time.entry(pet).or_default();
        *entry = (*entry).max(ms);
    }
}

/// What one computer counted of something (drops earned, coins spent...).
pub struct Side {
    /// All of it, listed below or not.
    pub total: u64,
    /// The part whose origin is listed, by key.
    pub entries: BTreeMap<String, u64>,
    /// Keys that were counted, listed or not: those without an entry are
    /// somewhere in the rest of the total.
    pub known: HashSet<String>,
}

impl Side {
    /// The part of the total nobody knows the origin of.
    fn rest(&self) -> u64 {
        self.total.saturating_sub(self.entries.values().sum())
    }
}

/// Adds up what two computers counted: what only one of them knows is added,
/// what both know counts once. Returns the new total and its entries.
///
/// The rest of each total (from before there were entries, or from an older
/// version of the app) can't be told apart, so it isn't added: starting from
/// either computer, this adds everything that one doesn't know of, and the
/// best result wins. `worth` estimates what the other one counted without
/// listing it; whenever that can't be exact, it favours the user.
///
/// It gives the same either way around, and merging again changes nothing.
pub fn add_up(
    mine: &Side,
    theirs: &Side,
    worth: impl Fn(&str) -> Option<u64>,
) -> (u64, BTreeMap<String, u64>) {
    let mut listed = mine.entries.clone();
    for (key, amount) in &theirs.entries {
        let entry = listed.entry(key.clone()).or_default();
        *entry = (*entry).max(*amount);
    }
    let starting_from = |side: &Side, other: &Side| {
        let mut entries: BTreeMap<String, u64> = listed
            .iter()
            .filter(|(key, _)| side.entries.contains_key(*key) || !side.known.contains(*key))
            .map(|(key, amount)| (key.clone(), *amount))
            .collect();
        // Never more than what the other one really has unlisted.
        let mut left = other.rest();
        let unlisted: BTreeSet<&String> = other
            .known
            .iter()
            .filter(|key| !side.known.contains(*key) && !listed.contains_key(*key))
            .collect();
        for key in unlisted {
            if let Some(amount) = worth(key) {
                let amount = amount.min(left);
                left -= amount;
                entries.insert(key.clone(), amount);
            }
        }
        let rest = side.rest();
        (rest + entries.values().sum::<u64>(), rest, entries)
    };
    let (total, _, entries) = starting_from(mine, theirs).max(starting_from(theirs, mine));
    (total, entries)
}

/// What a reward or a glass pays, for one that isn't in the ledger.
fn usual_pay(key: &str) -> Option<u64> {
    if key.starts_with("glass:") {
        return Some(DROPS_PER_GLASS);
    }
    match reward_for(key)? {
        Reward::Drops(drops) => Some(drops),
        Reward::Pet(_) => None,
    }
}

/// The drops one computer earned, without the glasses that were `undone`.
fn earned(save: &SavedData, other: &History, undone: &HashSet<u64>) -> Side {
    let (wallet, drinks) = (&save.wallet, &save.history.drinks);
    let mut side = Side {
        total: wallet.earned,
        entries: wallet.ledger.earned.clone(),
        known: wallet.claimed.iter().cloned().collect(),
    };
    side.known
        .extend(wallet.bag.opened().iter().map(|id| chest_key(id)));
    for at in drinks {
        let key = glass_key(*at);
        if !undone.contains(at) {
            side.known.insert(key);
            continue;
        }
        let paid = side.entries.remove(&key).unwrap_or_else(|| {
            let bonus = drinks.last() == Some(at);
            DROPS_PER_GLASS.max(if bonus { wallet.last_glass } else { 0 })
        });
        side.total = side.total.saturating_sub(paid);
    }
    // Glasses too old for this history were counted too, back then.
    if drinks.len() >= HISTORY_LIMIT {
        let forgotten = other.drinks.iter().filter(|at| **at < drinks[0]);
        side.known.extend(forgotten.map(|at| glass_key(*at)));
    }
    side
}

/// Everything a computer bought (or got some other way).
fn bought(wallet: &Wallet) -> HashSet<String> {
    let pets = wallet.pets.iter().map(|pet| pet_key(pet));
    let items = wallet.items.iter().map(|item| item_key(item));
    pets.chain(items).collect()
}

fn spent(wallet: &Wallet) -> Side {
    Side {
        total: wallet.earned.saturating_sub(wallet.drops),
        entries: wallet.ledger.spent.clone(),
        known: bought(wallet),
    }
}

fn merge_wallet(save: &mut SavedData, other: &SavedData) {
    let undone = [&save.history, &other.history]
        .into_iter()
        .flat_map(|history| history.undone.iter().copied())
        .collect();
    let (mut all_earned, earned_for) = add_up(
        &earned(save, &other.history, &undone),
        &earned(other, &save.history, &undone),
        usual_pay,
    );
    let local = &mut save.wallet;
    let cloud = &other.wallet;
    let (all_spent, spent_on) = add_up(&spent(local), &spent(cloud), |_| None);
    local.ledger.earned = earned_for;
    local.ledger.spent = spent_on;
    local
        .bag
        .merge(&cloud.bag, [&bought(local), &bought(cloud)]);
    for pet in &cloud.pets {
        if !local.pets.contains(pet) {
            local.pets.push(pet.clone());
        }
    }
    for item in &cloud.items {
        if !local.items.contains(item) {
            local.items.push(item.clone());
        }
    }
    for id in &cloud.claimed {
        if !local.claimed.contains(id) {
            local.claimed.push(id.clone());
        }
    }
    // The same drops spent on both computers: both purchases stay, and nobody
    // owes drops, or the next ones earned would vanish. It's in `claimed` so
    // that it counts once like any reward; it has no price to be claimed for.
    if all_spent > all_earned {
        let id = format!("settled:{all_spent}");
        let owed = all_spent - all_earned;
        *local.ledger.earned.entry(id.clone()).or_default() += owed;
        if !local.claimed.contains(&id) {
            local.claimed.push(id);
        }
        all_earned = all_spent;
    }
    local.earned = all_earned;
    local.drops = all_earned - all_spent;
    local.drop_old_entries();
    // A save from before Mochi had a price: it was theirs.
    if cloud.started && !cloud.mochi_checked {
        local.add_pet("mochi");
    }
    local.started |= cloud.started;
    local.mochi_checked |= cloud.mochi_checked;
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::wallet::EVENT_ENDS_MS;

    /// While the event is on.
    const NOW: u64 = EVENT_ENDS_MS - 1;

    fn save(drinks: &[u64], sessions: &[[u64; 2]], wallet: Wallet) -> SavedData {
        SavedData {
            history: History {
                drinks: drinks.to_vec(),
                sessions: sessions.to_vec(),
                pet_time: HashMap::from([("droplet".to_string(), drinks.len() as u64 * 1000)]),
                ..History::default()
            },
            wallet,
            ..SavedData::default()
        }
    }

    fn wallet(drops: u64, earned: u64, pets: &[&str]) -> Wallet {
        Wallet {
            drops,
            earned,
            pets: pets.iter().map(|pet| pet.to_string()).collect(),
            claimed: vec!["goal-day".into()],
            started: true,
            mochi_checked: true,
            ..Wallet::default()
        }
    }

    #[test]
    fn a_glass_taken_back_stays_taken_back() {
        let mut here = save(&[1, 5], &[], wallet(10, 10, &[]));
        here.history.undone = vec![9];
        let cloud = save(&[1, 5, 9], &[], wallet(15, 15, &[]));
        merge(&mut here, cloud, false, NOW);
        assert_eq!(here.history.drinks, vec![1, 5]);
        assert_eq!(here.history.undone, vec![9]);
        assert_eq!((here.wallet.drops, here.wallet.earned), (10, 10));
    }

    #[test]
    fn a_backup_from_before_mochi_had_a_price_brings_it_along() {
        let mut here = save(&[], &[], wallet(0, 0, &[]));
        let mut cloud = save(&[1], &[], wallet(5, 5, &[]));
        cloud.wallet.mochi_checked = false;
        merge(&mut here, cloud, false, NOW);
        assert!(here.wallet.owns("mochi"));
    }

    #[test]
    fn merging_keeps_everything_from_both_computers() {
        let mut here = save(&[1, 5, 9], &[[0, 10], [50, 60]], wallet(40, 100, &["rock"]));
        let mut cloud = save(&[5, 7], &[[8, 20], [100, 110]], wallet(10, 150, &["frog"]));
        cloud.wallet.items.push("heroscarf".into());
        merge(&mut here, cloud, false, NOW);

        assert_eq!(here.history.drinks, vec![1, 5, 7, 9]);
        assert_eq!(here.history.sessions, vec![[0, 20], [50, 60], [100, 110]]);
        assert_eq!(here.history.pet_time["droplet"], 3000);
        // Most earned (150 in the cloud), plus the two glasses only logged
        // here, minus most spent (140 in the cloud).
        assert_eq!((here.wallet.earned, here.wallet.drops), (160, 20));
        assert_eq!(here.wallet.pets, vec!["rock", "frog"]);
        assert_eq!(here.wallet.items, vec!["heroscarf"]);
        assert_eq!(here.wallet.claimed, vec!["goal-day"]);
    }

    #[test]
    fn merging_again_changes_nothing() {
        let mut here = save(&[1, 2], &[[0, 10]], wallet(5, 50, &[]));
        let cloud = save(&[3], &[[5, 30]], wallet(20, 60, &["ghost"]));
        merge(&mut here, cloud.clone(), false, NOW);
        let once = serde_json::to_value(&here).unwrap();
        merge(&mut here, cloud, false, NOW);
        let pushed = here.clone();
        merge(&mut here, pushed, false, NOW);
        assert_eq!(serde_json::to_value(&here).unwrap(), once);
    }

    #[test]
    fn a_fresh_install_takes_the_accounts_settings_but_not_the_machines() {
        let mut here = SavedData::default();
        here.settings.start_with_windows = false;
        let mut cloud = SavedData::default();
        cloud.settings.character = "frog".into();
        cloud.settings.daily_goal = 11;
        cloud.settings.scale = 90.0;
        cloud.settings.start_with_windows = true;

        merge(&mut here, cloud.clone(), false, NOW);
        assert_eq!(here.settings.character, Settings::default().character);

        merge(&mut here, cloud, true, NOW);
        assert_eq!(here.settings.character, "frog");
        assert_eq!(here.settings.daily_goal, 11);
        assert!(here.settings.scale < 2.0, "never out of its limits");
        assert!(
            !here.settings.start_with_windows,
            "startup stays this computer's choice"
        );
    }

    #[test]
    fn a_cloud_save_from_an_older_version_still_loads() {
        let json = r#"{"settings":{"character":"mochi"},"drinks":[3,4]}"#;
        let cloud: SavedData = serde_json::from_str(json).unwrap();
        let mut here = save(&[1], &[], Wallet::default());
        merge(&mut here, cloud, false, NOW);
        assert_eq!(here.history.drinks, vec![1, 3, 4]);
    }

    /// A synced save with 100 drops in it, from before the ledger or not.
    fn synced(ledger: bool) -> SavedData {
        let mut save = save(&[], &[], wallet(0, 0, &[]));
        save.wallet.claimed.clear();
        claim(&mut save, &["goal:a", "goal:b", "goal:c", "goal:d"]);
        drink(&mut save, 10, 15);
        drink(&mut save, 20, 5);
        if !ledger {
            save.wallet.ledger = crate::wallet::Ledger::default();
        }
        assert_eq!(save.wallet.drops, 100);
        save
    }

    fn claim(save: &mut SavedData, ids: &[&str]) {
        let ids: Vec<String> = ids.iter().map(|id| id.to_string()).collect();
        save.wallet.claim(&ids, NOW, "frog");
    }

    fn drink(save: &mut SavedData, at: u64, paid: u64) {
        save.history.drinks.push(at);
        save.wallet.pay_glass(at, paid);
    }

    fn undo(save: &mut SavedData) {
        let at = save.history.drinks.pop().unwrap();
        save.history.undone.push(at);
        save.wallet.undo_glass(at, DROPS_PER_GLASS);
    }

    /// What a version without the ledger leaves of a save.
    fn older_version(mut save: SavedData) -> SavedData {
        save.wallet.ledger = crate::wallet::Ledger::default();
        save.history.plans.clear();
        save
    }

    /// Merges both ways around and again, always with the same balance.
    fn merged(one: &SavedData, other: &SavedData) -> Wallet {
        let (mut here, mut there) = (one.clone(), other.clone());
        merge(&mut here, other.clone(), false, NOW);
        merge(&mut there, one.clone(), false, NOW);
        let once = here.wallet.clone();
        let same = |save: &SavedData| {
            let wallet = &save.wallet;
            assert_eq!((wallet.drops, wallet.earned), (once.drops, once.earned));
            assert_eq!(wallet.ledger, once.ledger);
        };
        same(&there);
        merge(&mut here, other.clone(), false, NOW);
        same(&here);
        merge(&mut here, there.clone(), false, NOW);
        same(&here);
        merge(&mut there, here, false, NOW);
        same(&there);
        once
    }

    #[test]
    fn drops_earned_on_two_computers_add_up() {
        for ledger in [true, false] {
            let (mut here, mut there) = (synced(ledger), synced(ledger));
            claim(&mut here, &["goal:e", "dailies:e", "trophy:x"]); // 100
            drink(&mut here, 30, 9);
            claim(&mut there, &["goal:f", "level:4"]); // 40
            drink(&mut there, 40, 5);
            drink(&mut there, 50, 0);
            let both = merged(&here, &there);
            assert_eq!(both.drops, 100 + 109 + 45);
            assert_eq!(both.earned, both.drops);
        }
    }

    #[test]
    fn a_reward_claimed_on_both_computers_pays_once() {
        let (mut here, mut there) = (synced(true), synced(false));
        claim(&mut here, &["goal:e", "trophy:x"]);
        claim(&mut there, &["goal:e", "level:4"]);
        assert_eq!(merged(&here, &there).drops, 100 + 20 + 40 + 20);
        // One was already paid before the update that brought the ledger.
        let before = older_version(here);
        let mut after = synced(false);
        claim(&mut after, &["goal:e"]);
        assert_eq!(merged(&before, &after).drops, 160);
    }

    #[test]
    fn purchases_on_two_computers_add_up_and_the_same_one_counts_once() {
        let mut here = synced(true);
        claim(&mut here, &["petlevel:fox:99", "petlevel:elf:99"]);
        let mut there = here.clone(); // 2100 drops.
        here.wallet.buy("frog", NOW).unwrap();
        here.wallet.buy("ghost", NOW).unwrap();
        there.wallet.buy("frog", NOW).unwrap();
        there.wallet.buy_item("heroscarf").unwrap();
        let both = merged(&here, &there);
        assert_eq!(both.drops, 2100 - 400 - 650 - 250);
        assert!(both.owns("frog") && both.owns("ghost") && both.items == ["heroscarf"]);
    }

    #[test]
    fn spending_the_same_drops_twice_leaves_no_debt() {
        let mut here = synced(true);
        claim(&mut here, &["petlevel:fox:50"]);
        let mut there = here.clone(); // 400 drops.
        here.wallet.buy("frog", NOW).unwrap();
        there.wallet.buy("mochi", NOW).unwrap();
        let both = merged(&here, &there);
        assert_eq!(both.drops, 0);
        assert!(both.owns("frog") && both.owns("mochi"));
        // What comes next isn't swallowed, not even after an older version.
        merge(&mut here, there.clone(), false, NOW);
        let old = older_version(here.clone());
        drink(&mut here, 60, 5);
        assert_eq!(merged(&here, &there).drops, 5);
        assert_eq!(merged(&here, &old).drops, 5);
    }

    #[test]
    fn an_undone_glass_takes_its_drops_along_for_good() {
        let mut here = synced(true);
        drink(&mut here, 30, 25);
        drink(&mut here, 40, 5);
        let cloud = here.clone();
        undo(&mut here);
        undo(&mut here);
        assert_eq!(here.wallet.drops, 100);
        assert_eq!(merged(&here, &cloud).drops, 100);
        // Even if the other computer went on from there.
        let mut there = cloud.clone();
        drink(&mut there, 50, 7);
        assert_eq!(merged(&here, &there).drops, 107);
        // And when the cloud has it from an older version.
        let mut old = older_version(cloud);
        undo(&mut old);
        drink(&mut old, 41, 12);
        old.wallet.last_glass = 12;
        old = older_version(old);
        let mut here = old.clone();
        undo(&mut here);
        assert_eq!(here.wallet.drops, old.wallet.drops - 12);
        assert_eq!(merged(&here, &old).drops, here.wallet.drops);
    }

    #[test]
    fn a_save_from_an_older_version_never_counts_twice() {
        let mut here = synced(true);
        claim(&mut here, &["petlevel:fox:50", "goal:e"]);
        drink(&mut here, 30, 25);
        here.wallet.buy("frog", NOW).unwrap();
        let drops = here.wallet.drops;
        // An older version took it all in, and nothing else happened there.
        let mut old = older_version(here.clone());
        for _ in 0..5 {
            assert_eq!(merged(&here, &old).drops, drops);
            merge(&mut here, old, false, NOW);
            old = older_version(here.clone());
        }
        // Then it's updated, and goes on.
        drink(&mut here, 60, 5);
        drink(&mut old, 70, 8);
        assert_eq!(merged(&here, &old).drops, drops + 13);

        // Earned on the older version alone, while this one earned too.
        claim(&mut old, &["goal:g"]);
        assert_eq!(merged(&here, &older_version(old)).drops, drops + 13 + 20);
    }

    #[test]
    fn a_full_history_doesnt_pay_forgotten_glasses_again() {
        let mut here = save(&[], &[], wallet(0, 0, &[]));
        for at in 1..=HISTORY_LIMIT as u64 {
            here.history.drinks.push(at);
            here.wallet.credit(5);
        }
        let cloud = here.clone();
        drink(&mut here, 1_000_000, 5);
        trim(&mut here.history.drinks);
        assert_eq!(merged(&here, &cloud).drops, here.wallet.drops);
    }

    #[test]
    fn the_first_install_and_the_cloud_end_up_the_same() {
        let mut here = SavedData::default();
        let cloud = synced(true);
        merge(&mut here, cloud.clone(), true, NOW);
        assert_eq!(here.wallet.drops, 100);
        assert_eq!(here.wallet.ledger, cloud.wallet.ledger);
    }

    fn with_plans(goal: u32, drinks: &[u64], plans: &[[u64; 3]]) -> SavedData {
        let mut data = save(drinks, &[], Wallet::default());
        data.settings.daily_goal = goal;
        data.history.plans = plans.to_vec();
        data
    }

    #[test]
    fn plans_from_both_computers_are_kept() {
        let mut here = with_plans(8, &[5, 35], &[[0, 6, 250], [30, 8, 250]]);
        let cloud = with_plans(5, &[15, 45], &[[0, 9, 250], [10, 7, 250], [40, 5, 250]]);
        merge(&mut here, cloud.clone(), false, 100);
        let plans = vec![
            [0, 6, 250],
            [10, 7, 250],
            [30, 8, 250],
            [40, 5, 250],
            [100, 8, 250], // What this computer's settings still say.
        ];
        assert_eq!(here.history.plans, plans);
        merge(&mut here, cloud.clone(), false, 200);
        assert_eq!(here.history.plans, plans);

        // The two don't take turns adding theirs back, drinking in between.
        let mut there = cloud;
        for now in 3..20 {
            there.history.drinks.push(now * 100);
            merge(&mut there, here.clone(), false, now * 100 + 1);
            merge(&mut here, there.clone(), false, now * 100 + 2);
        }
        assert_eq!(here.history.plans, plans);
        assert_eq!(there.history.plans.last(), Some(&[40, 5, 250]));
        assert_eq!(there.history.plans[0], [0, 9, 250]);
    }

    #[test]
    fn a_fresh_install_takes_the_plans_of_the_account() {
        let plans = [[0, 6, 250], [30, 11, 250]];
        let mut here = with_plans(8, &[], &[[0, 8, 250]]);
        merge(&mut here, with_plans(11, &[5, 35], &plans), true, 100);
        assert_eq!(here.history.plans, plans);
        // From a version without plans: the goal it has.
        let mut here = with_plans(8, &[], &[[0, 8, 250]]);
        merge(&mut here, with_plans(11, &[5, 35], &[]), true, 100);
        assert_eq!(here.history.plans, vec![[0, 11, 250]]);
        // Not fresh: this computer's own plan stays.
        let mut here = with_plans(8, &[7], &[[0, 8, 250]]);
        merge(&mut here, with_plans(11, &[5], &[]), false, 100);
        assert_eq!(here.history.plans, vec![[0, 8, 250]]);
    }
}

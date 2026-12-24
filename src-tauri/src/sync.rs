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
//! * pets, accessories, chests, items and paid rewards are the union of both; the drops balance keeps
//!   the most ever earned minus the most ever spent.

use std::collections::HashMap;

use crate::settings::{History, SavedData, Settings, trim};
use crate::wallet::Wallet;

/// Folds `cloud` into `local`. Settings stay this computer's, unless
/// `take_settings` (a fresh install signing in to an existing account).
pub fn merge(local: &mut SavedData, cloud: SavedData, take_settings: bool) {
    merge_history(&mut local.history, cloud.history);
    merge_wallet(&mut local.wallet, &cloud.wallet);
    if take_settings {
        local.settings = with_this_computer(cloud.settings, &local.settings).within_limits();
        local.settings.replace_retired_pet();
    }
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

fn merge_wallet(local: &mut Wallet, cloud: &Wallet) {
    let spent = local
        .earned
        .saturating_sub(local.drops)
        .max(cloud.earned.saturating_sub(cloud.drops));
    local.earned = local.earned.max(cloud.earned);
    local.drops = local.earned.saturating_sub(spent);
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
    local.bag.merge(&cloud.bag);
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
        merge(&mut here, cloud, false);
        assert_eq!(here.history.drinks, vec![1, 5]);
        assert_eq!(here.history.undone, vec![9]);
    }

    #[test]
    fn a_backup_from_before_mochi_had_a_price_brings_it_along() {
        let mut here = save(&[], &[], wallet(0, 0, &[]));
        let mut cloud = save(&[1], &[], wallet(5, 5, &[]));
        cloud.wallet.mochi_checked = false;
        merge(&mut here, cloud, false);
        assert!(here.wallet.owns("mochi"));
    }

    #[test]
    fn merging_keeps_everything_from_both_computers() {
        let mut here = save(&[1, 5, 9], &[[0, 10], [50, 60]], wallet(40, 100, &["rock"]));
        let mut cloud = save(&[5, 7], &[[8, 20], [100, 110]], wallet(10, 150, &["frog"]));
        cloud.wallet.items.push("heroscarf".into());
        merge(&mut here, cloud, false);

        assert_eq!(here.history.drinks, vec![1, 5, 7, 9]);
        assert_eq!(here.history.sessions, vec![[0, 20], [50, 60], [100, 110]]);
        assert_eq!(here.history.pet_time["droplet"], 3000);
        // Most earned (150) minus most spent (140 in the cloud).
        assert_eq!((here.wallet.earned, here.wallet.drops), (150, 10));
        assert_eq!(here.wallet.pets, vec!["rock", "frog"]);
        assert_eq!(here.wallet.items, vec!["heroscarf"]);
        assert_eq!(here.wallet.claimed, vec!["goal-day"]);
    }

    #[test]
    fn merging_again_changes_nothing() {
        let mut here = save(&[1, 2], &[[0, 10]], wallet(5, 50, &[]));
        let cloud = save(&[3], &[[5, 30]], wallet(20, 60, &["ghost"]));
        merge(&mut here, cloud.clone(), false);
        let once = serde_json::to_value(&here).unwrap();
        merge(&mut here, cloud, false);
        let pushed = here.clone();
        merge(&mut here, pushed, false);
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

        merge(&mut here, cloud.clone(), false);
        assert_eq!(here.settings.character, Settings::default().character);

        merge(&mut here, cloud, true);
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
        merge(&mut here, cloud, false);
        assert_eq!(here.history.drinks, vec![1, 3, 4]);
    }
}

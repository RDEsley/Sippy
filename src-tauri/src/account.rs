//! Sippy accounts: sign in with an email and a password to back up your
//! progress (levels, drops, pets, history) and carry it to another computer.
//!
//! Accounts are optional and the app works the same without one. The save on
//! this computer stays the real one: the cloud keeps a copy, and syncing
//! merges the two (see [`crate::sync`]), so nothing earned is ever lost.
//!
//! The backend is Neon: Neon Auth (Better Auth) for sign-in, and the Neon
//! Data API (PostgREST) for one `saves` row per user, guarded by row-level
//! security (`user_id = auth.user_id()`). Only public URLs live here: no
//! secret ships with the app. The session token is kept in `account.json`,
//! next to `data.json`, encrypted for this Windows user; the password never is.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::StatusCode;
use reqwest::header::{COOKIE, HeaderMap, ORIGIN, SET_COOKIE};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::settings::{SETTINGS_CHANGED, STATS_CHANGED, SavedData, Store};
use crate::wallet::{WALLET_CHANGED, WalletView};

const AUTH_URL: &str =
    "https://ep-hidden-smoke-b68bqkhh.neonauth.c-2.sa-east-1.aws.neon.tech/sippy/auth";
const DATA_URL: &str =
    "https://ep-hidden-smoke-b68bqkhh.apirest.c-2.sa-east-1.aws.neon.tech/sippy/rest/v1";
/// The app's own origin, trusted by the auth service.
const APP_ORIGIN: &str = "http://tauri.localhost";
const SESSION_COOKIE: &str = "__Secure-neon-auth.session_token";

/// Sent with the new [`AccountView`] whenever the account or its sync changes.
pub const ACCOUNT_CHANGED: &str = "account:changed";

/// How often a signed-in app backs up on its own.
const SYNC_EVERY: Duration = Duration::from_secs(20 * 60);
/// The first backup after launch waits a little, so startup stays quick.
const FIRST_SYNC_AFTER: Duration = Duration::from_secs(45);

/// What is kept on disk about the signed-in account.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Saved {
    email: String,
    name: String,
    /// The session cookie (`name=value`), as the auth service set it.
    session: String,
    /// When this computer last synced, in ms since the Unix epoch (0: never).
    last_sync: u64,
}

/// What the app window shows.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountView {
    pub signed_in: bool,
    pub email: String,
    pub name: String,
    pub last_sync: u64,
    pub syncing: bool,
    /// The last sync failed: why, for the user.
    pub error: Option<String>,
}

pub struct Account {
    path: Option<PathBuf>,
    saved: Mutex<Saved>,
    error: Mutex<Option<String>>,
    syncing: AtomicBool,
    http: reqwest::Client,
}

impl Account {
    pub fn load(app: &AppHandle) -> Self {
        let path = app
            .path()
            .app_config_dir()
            .ok()
            .map(|dir| dir.join("account.json"));
        let mut saved: Saved = path
            .as_ref()
            .and_then(|path| fs::read_to_string(path).ok())
            .and_then(|json| serde_json::from_str(&json).ok())
            .unwrap_or_default();
        let on_disk = std::mem::take(&mut saved.session);
        saved.session = crate::secret::open(&on_disk).unwrap_or_default();
        // Saved by a version that didn't encrypt it: do it now.
        let plain = !on_disk.is_empty() && on_disk == saved.session;
        // reqwest uses rustls without a default crypto provider: install the
        // same `ring` one the updater does, so the app ships one TLS stack.
        #[allow(deprecated)]
        let _ = rustls::crypto::ring::default_provider().install_default();
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(25))
            .user_agent(concat!("Sippy/", env!("CARGO_PKG_VERSION")))
            .build()
            .unwrap_or_default();
        let account = Self {
            path,
            saved: Mutex::new(saved),
            error: Mutex::new(None),
            syncing: AtomicBool::new(false),
            http,
        };
        if plain {
            account.change(|_| {});
        }
        account
    }

    fn view(&self) -> AccountView {
        let saved = self.saved.lock().unwrap();
        AccountView {
            signed_in: !saved.session.is_empty(),
            email: saved.email.clone(),
            name: saved.name.clone(),
            last_sync: saved.last_sync,
            syncing: self.syncing.load(Ordering::SeqCst),
            error: self.error.lock().unwrap().clone(),
        }
    }

    fn signed_in(&self) -> bool {
        !self.saved.lock().unwrap().session.is_empty()
    }

    fn change(&self, update: impl FnOnce(&mut Saved)) {
        let mut saved = self.saved.lock().unwrap();
        update(&mut saved);
        let Some(path) = &self.path else { return };
        let on_disk = Saved {
            session: crate::secret::seal(&saved.session),
            ..saved.clone()
        };
        if let Ok(json) = serde_json::to_string_pretty(&on_disk) {
            let _ = crate::settings::write_whole(path, &json);
        }
    }

    // --- The auth service ----------------------------------------------

    /// Posts to the auth service; returns the JSON and the session cookie it set.
    async fn auth_post(&self, route: &str, body: Value) -> Result<(Value, Option<String>), String> {
        let response = self
            .http
            .post(format!("{AUTH_URL}{route}"))
            .header(ORIGIN, APP_ORIGIN)
            .json(&body)
            .send()
            .await
            .map_err(offline)?;
        let status = response.status();
        let cookie = session_cookie(response.headers());
        let json: Value = response.json().await.unwrap_or(Value::Null);
        if !status.is_success() {
            return Err(auth_error(&json));
        }
        Ok((json, cookie))
    }

    /// A fresh JWT for the Data API, from the stored session.
    async fn token(&self) -> Result<String, String> {
        let session = self.saved.lock().unwrap().session.clone();
        if session.is_empty() {
            return Err("You're not signed in.".into());
        }
        let response = self
            .http
            .get(format!("{AUTH_URL}/get-session"))
            .header(ORIGIN, APP_ORIGIN)
            .header(COOKIE, &session)
            .send()
            .await
            .map_err(offline)?;
        if let Some(cookie) = session_cookie(response.headers()) {
            self.change(|saved| {
                // Unless the user signed out (or switched accounts) meanwhile.
                if saved.session == session {
                    saved.session = cookie;
                }
            });
        }
        let status = response.status();
        let jwt = response
            .headers()
            .get("set-auth-jwt")
            .and_then(|value| value.to_str().ok())
            .map(str::to_string);
        let body: Value = response.json().await.unwrap_or(Value::Null);
        match jwt {
            Some(jwt) if !body.is_null() => Ok(jwt),
            // The servers are having a bad moment: stay signed in, try later.
            _ if !session_ended(status, &body) => {
                Err("Couldn't reach the Sippy servers. Try again later.".into())
            }
            _ => {
                // The session ended (expired or signed out elsewhere).
                self.change(|saved| saved.session.clear());
                Err("Your session ended. Please sign in again.".into())
            }
        }
    }

    // --- The cloud save ------------------------------------------------

    async fn pull(&self, jwt: &str) -> Result<Option<SavedData>, String> {
        let response = self
            .http
            .get(format!("{DATA_URL}/saves?select=data"))
            .bearer_auth(jwt)
            .send()
            .await
            .map_err(offline)?;
        if !response.status().is_success() {
            return Err("The cloud save couldn't be read. Try again later.".into());
        }
        let rows: Vec<Value> = response
            .json()
            .await
            .map_err(|_| "The cloud save couldn't be read.")?;
        cloud_save(rows)
    }

    async fn push(&self, jwt: &str, data: &SavedData) -> Result<(), String> {
        let response = self
            .http
            .post(format!("{DATA_URL}/saves"))
            .bearer_auth(jwt)
            .header("Prefer", "resolution=merge-duplicates,return=minimal")
            .json(&json!({ "data": data, "app_version": env!("CARGO_PKG_VERSION") }))
            .send()
            .await
            .map_err(offline)?;
        if !response.status().is_success() {
            return Err("The backup couldn't be saved. Try again later.".into());
        }
        Ok(())
    }

    /// Merges the cloud save into this one, then backs the result up.
    async fn sync(&self, app: &AppHandle, first_on_this_computer: bool) -> Result<(), String> {
        if self.syncing.swap(true, Ordering::SeqCst) {
            return Ok(()); // Already on it.
        }
        let _ = app.emit(ACCOUNT_CHANGED, self.view());
        let result = async {
            let jwt = self.token().await?;
            let store = app.state::<Store>();
            if let Some(cloud) = self.pull(&jwt).await? {
                bring_in(app, cloud, first_on_this_computer);
            }
            self.push(&jwt, &store.snapshot()).await
        }
        .await;
        self.syncing.store(false, Ordering::SeqCst);
        match &result {
            Ok(()) => {
                *self.error.lock().unwrap() = None;
                self.change(|saved| saved.last_sync = now_ms());
            }
            Err(error) => *self.error.lock().unwrap() = Some(error.clone()),
        }
        let _ = app.emit(ACCOUNT_CHANGED, self.view());
        result
    }

    /// Signs in (or up) and syncs right away.
    async fn start(
        &self,
        app: &AppHandle,
        route: &str,
        body: Value,
    ) -> Result<AccountView, String> {
        let (json, cookie) = self.auth_post(route, body).await?;
        let Some(cookie) = cookie else {
            return Err("Signing in didn't work. Try again later.".into());
        };
        let user = &json["user"];
        self.change(|saved| {
            *saved = Saved {
                email: user["email"].as_str().unwrap_or_default().to_string(),
                name: user["name"].as_str().unwrap_or_default().to_string(),
                session: cookie,
                last_sync: 0,
            }
        });
        // Signed in even if this first sync fails: it's tried again later.
        let _ = self.sync(app, true).await;
        Ok(self.view())
    }
}

/// Merges a save from somewhere else into this one and tells both windows. The
/// first one brought to a fresh install brings its settings too.
pub fn bring_in(app: &AppHandle, save: SavedData, first_on_this_computer: bool) {
    let store = app.state::<Store>();
    let fresh = first_on_this_computer && is_fresh(&store.snapshot());
    if store.merge_in(save, fresh) {
        let settings = store.settings();
        crate::settings::apply(app, &settings);
        let _ = app.emit(SETTINGS_CHANGED, settings);
    }
    let _ = app.emit(STATS_CHANGED, ());
    let wallet = store.wallet(|wallet, _| WalletView::from(wallet));
    let _ = app.emit(WALLET_CHANGED, wallet);
}

/// A new install with nothing worth keeping yet: it takes the account's settings.
fn is_fresh(data: &SavedData) -> bool {
    let minutes: u64 = data.history.pet_time.values().sum::<u64>() / 60_000;
    data.history.drinks.is_empty() && minutes < 30
}

/// Whether an answer without a token means the session is over, and not just
/// that the auth service is struggling.
fn session_ended(status: StatusCode, body: &Value) -> bool {
    match status {
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => true,
        status => status.is_success() && body.is_null(),
    }
}

/// The save among the rows of this user (one at most). One that can't be read
/// is an error, not "no save": backing up would overwrite it.
fn cloud_save(rows: Vec<Value>) -> Result<Option<SavedData>, String> {
    let Some(mut row) = rows.into_iter().next() else {
        return Ok(None);
    };
    serde_json::from_value(row["data"].take())
        .map(Some)
        .map_err(|_| "The cloud save couldn't be read. Update Sippy and try again.".into())
}

/// The `name=value` of the session cookie in a response, if it set one.
fn session_cookie(headers: &HeaderMap) -> Option<String> {
    headers
        .get_all(SET_COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .filter_map(|cookie| cookie.split(';').next())
        .find(|pair| pair.starts_with(SESSION_COOKIE) && pair.len() > SESSION_COOKIE.len() + 1)
        .map(str::to_string)
}

/// A message for the user from an auth service error.
fn auth_error(json: &Value) -> String {
    let code = json["code"].as_str().unwrap_or_default();
    match code {
        "INVALID_EMAIL_OR_PASSWORD" => "Wrong email or password.",
        "USER_ALREADY_EXISTS" | "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" => {
            "There's already an account with this email. Sign in instead."
        }
        "INVALID_EMAIL" => "That email doesn't look right.",
        "PASSWORD_TOO_SHORT" => "Use a password with at least 8 characters.",
        "PASSWORD_TOO_LONG" => "That password is too long.",
        "INVALID_OTP" | "OTP_EXPIRED" | "TOO_MANY_ATTEMPTS" => {
            "That code is wrong or expired. Ask for a new one."
        }
        _ if code.contains("RATE") || code.contains("TOO_MANY") => {
            "Too many tries. Wait a minute and try again."
        }
        _ => "Something went wrong. Try again later.",
    }
    .to_string()
}

fn offline(_: reqwest::Error) -> String {
    "Couldn't reach the Sippy servers. Check your internet connection.".into()
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

/// Backs up now and then while signed in.
pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(FIRST_SYNC_AFTER);
        loop {
            let account = app.state::<Account>();
            if account.signed_in() {
                let _ = tauri::async_runtime::block_on(account.sync(&app, false));
            }
            std::thread::sleep(SYNC_EVERY);
        }
    });
}

// --- Commands ------------------------------------------------------------

fn checked_email(email: &str) -> Result<String, String> {
    let email = email.trim().to_lowercase();
    if email.len() < 5 || !email.contains('@') || !email.contains('.') {
        return Err("That email doesn't look right.".into());
    }
    Ok(email)
}

fn checked_password(password: &str) -> Result<(), String> {
    if password.chars().count() < 8 {
        return Err("Use a password with at least 8 characters.".into());
    }
    Ok(())
}

#[tauri::command]
pub fn account_status(account: State<'_, Account>) -> AccountView {
    account.view()
}

#[tauri::command]
pub async fn sign_up(
    app: AppHandle,
    account: State<'_, Account>,
    email: String,
    password: String,
    name: String,
) -> Result<AccountView, String> {
    let email = checked_email(&email)?;
    checked_password(&password)?;
    let name = match name.trim() {
        "" => email
            .split('@')
            .next()
            .unwrap_or("Sippy friend")
            .to_string(),
        name => name.chars().take(40).collect(),
    };
    let body = json!({ "email": email, "password": password, "name": name });
    account.start(&app, "/sign-up/email", body).await
}

#[tauri::command]
pub async fn sign_in(
    app: AppHandle,
    account: State<'_, Account>,
    email: String,
    password: String,
) -> Result<AccountView, String> {
    let email = checked_email(&email)?;
    let body = json!({ "email": email, "password": password });
    account.start(&app, "/sign-in/email", body).await
}

/// Signs out on this computer. The progress stays here, and in the cloud.
#[tauri::command]
pub async fn sign_out(app: AppHandle, account: State<'_, Account>) -> Result<AccountView, String> {
    let session = account.saved.lock().unwrap().session.clone();
    if !session.is_empty() {
        let _ = account
            .http
            .post(format!("{AUTH_URL}/sign-out"))
            .header(ORIGIN, APP_ORIGIN)
            .header(COOKIE, session)
            .json(&json!({}))
            .send()
            .await;
    }
    account.change(|saved| *saved = Saved::default());
    *account.error.lock().unwrap() = None;
    let view = account.view();
    let _ = app.emit(ACCOUNT_CHANGED, view.clone());
    Ok(view)
}

#[tauri::command]
pub async fn sync_now(app: AppHandle, account: State<'_, Account>) -> Result<AccountView, String> {
    account.sync(&app, false).await?;
    Ok(account.view())
}

/// Emails a code to reset a forgotten password.
#[tauri::command]
pub async fn send_reset_code(account: State<'_, Account>, email: String) -> Result<(), String> {
    let email = checked_email(&email)?;
    account
        .auth_post("/forget-password/email-otp", json!({ "email": email }))
        .await
        .map(|_| ())
}

#[tauri::command]
pub async fn reset_password(
    account: State<'_, Account>,
    email: String,
    code: String,
    password: String,
) -> Result<(), String> {
    let email = checked_email(&email)?;
    checked_password(&password)?;
    let body = json!({ "email": email, "otp": code.trim(), "password": password });
    account
        .auth_post("/email-otp/reset-password", body)
        .await
        .map(|_| ())
}

/// Deletes the account and its cloud save for good. This computer keeps its progress.
#[tauri::command]
pub async fn delete_account(
    app: AppHandle,
    account: State<'_, Account>,
) -> Result<AccountView, String> {
    let jwt = account.token().await?;
    let response = account
        .http
        .post(format!("{DATA_URL}/rpc/delete_my_account"))
        .bearer_auth(jwt)
        .json(&json!({}))
        .send()
        .await
        .map_err(offline)?;
    if !response.status().is_success() {
        return Err("The account couldn't be deleted. Try again later.".into());
    }
    account.change(|saved| *saved = Saved::default());
    *account.error.lock().unwrap() = None;
    let view = account.view();
    let _ = app.emit(ACCOUNT_CHANGED, view.clone());
    Ok(view)
}

#[cfg(test)]
mod tests {
    use super::*;
    use reqwest::header::HeaderValue;

    #[test]
    fn finds_the_session_cookie_among_others() {
        let mut headers = HeaderMap::new();
        headers.append(SET_COOKIE, HeaderValue::from_static("other=1; Path=/"));
        headers.append(
            SET_COOKIE,
            HeaderValue::from_static(
                "__Secure-neon-auth.session_token=abc.def; Max-Age=604800; Path=/; HttpOnly",
            ),
        );
        assert_eq!(
            session_cookie(&headers).as_deref(),
            Some("__Secure-neon-auth.session_token=abc.def")
        );
        // An emptied cookie (signing out) is not a session.
        let mut cleared = HeaderMap::new();
        cleared.append(
            SET_COOKIE,
            HeaderValue::from_static("__Secure-neon-auth.session_token=; Max-Age=0"),
        );
        assert_eq!(session_cookie(&cleared), None);
    }

    #[test]
    fn a_server_hiccup_keeps_you_signed_in() {
        let user = json!({ "user": {} });
        assert!(session_ended(StatusCode::OK, &Value::Null));
        assert!(session_ended(StatusCode::UNAUTHORIZED, &user));
        assert!(!session_ended(StatusCode::BAD_GATEWAY, &Value::Null));
        assert!(!session_ended(StatusCode::TOO_MANY_REQUESTS, &Value::Null));
        assert!(!session_ended(StatusCode::OK, &user));
    }

    #[test]
    fn an_unreadable_cloud_save_is_never_taken_for_none() {
        assert!(cloud_save(vec![]).unwrap().is_none());
        assert!(
            cloud_save(vec![json!({ "data": { "drinks": [1] } })])
                .unwrap()
                .is_some()
        );
        assert!(cloud_save(vec![json!({ "data": { "drinks": "?" } })]).is_err());
        assert!(cloud_save(vec![json!({})]).is_err());
    }

    #[test]
    fn auth_errors_read_well() {
        let wrong = json!({ "code": "INVALID_EMAIL_OR_PASSWORD" });
        assert_eq!(auth_error(&wrong), "Wrong email or password.");
        assert_eq!(
            auth_error(&Value::Null),
            "Something went wrong. Try again later."
        );
    }

    #[test]
    fn a_new_install_is_fresh_until_used() {
        let mut data = SavedData::default();
        assert!(is_fresh(&data));
        data.history.drinks.push(1);
        assert!(!is_fresh(&data));
    }

    #[test]
    fn old_account_files_still_load() {
        let saved: Saved = serde_json::from_str(r#"{"email":"a@b.co"}"#).unwrap();
        assert_eq!(saved.email, "a@b.co");
        assert!(saved.session.is_empty());
    }
}

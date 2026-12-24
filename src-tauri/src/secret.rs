//! Secrets on disk, encrypted by Windows (DPAPI) for the signed-in Windows
//! user: a copy of the file is useless on another computer or account.

/// Marks an encrypted value; anything else is plain text from older versions.
const SEALED: &str = "dpapi:";

/// Encrypts `secret` for the disk. Where that isn't possible it stays as it
/// is, so the user isn't signed out.
pub fn seal(secret: &str) -> String {
    if secret.is_empty() {
        return String::new();
    }
    match protect(secret.as_bytes()) {
        Some(bytes) => {
            let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
            format!("{SEALED}{hex}")
        }
        None => secret.to_string(),
    }
}

/// Reads back what [`seal`] wrote, or a plain value from an older version.
/// `None` when it was encrypted by someone else, or damaged.
pub fn open(stored: &str) -> Option<String> {
    let Some(hex) = stored.strip_prefix(SEALED) else {
        return Some(stored.to_string());
    };
    let bytes: Option<Vec<u8>> = hex
        .as_bytes()
        .chunks(2)
        .map(|pair| u8::from_str_radix(std::str::from_utf8(pair).ok()?, 16).ok())
        .collect();
    String::from_utf8(unprotect(&bytes?)?).ok()
}

#[cfg(windows)]
fn protect(data: &[u8]) -> Option<Vec<u8>> {
    use windows::Win32::Security::Cryptography::{CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData};
    crypt(data, |input, output| unsafe {
        CryptProtectData(
            input,
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            output,
        )
    })
}

#[cfg(windows)]
fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
    use windows::Win32::Security::Cryptography::{CRYPTPROTECT_UI_FORBIDDEN, CryptUnprotectData};
    crypt(data, |input, output| unsafe {
        CryptUnprotectData(
            input,
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            output,
        )
    })
}

#[cfg(windows)]
fn crypt(
    data: &[u8],
    run: impl FnOnce(
        *const windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB,
        *mut windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB,
    ) -> windows::core::Result<()>,
) -> Option<Vec<u8>> {
    use windows::Win32::Foundation::{HLOCAL, LocalFree};
    use windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB;

    let input = CRYPT_INTEGER_BLOB {
        cbData: u32::try_from(data.len()).ok()?,
        pbData: data.as_ptr().cast_mut(),
    };
    let mut output = CRYPT_INTEGER_BLOB::default();
    run(&input, &mut output).ok()?;
    // SAFETY: on success Windows hands over a buffer of `cbData` bytes, ours
    // to free with LocalFree once copied.
    unsafe {
        let bytes = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(Some(HLOCAL(output.pbData.cast())));
        Some(bytes)
    }
}

#[cfg(not(windows))]
fn protect(_: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(not(windows))]
fn unprotect(_: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[cfg(windows)]
    fn a_secret_is_unreadable_on_disk_and_comes_back() {
        let sealed = seal("token=abc.def");
        assert!(sealed.starts_with(SEALED) && !sealed.contains("token="));
        assert_eq!(open(&sealed).as_deref(), Some("token=abc.def"));
    }

    #[test]
    fn plain_values_from_older_versions_still_open() {
        assert_eq!(open("token=abc").as_deref(), Some("token=abc"));
        assert_eq!(open("").as_deref(), Some(""));
        assert_eq!(seal(""), "");
    }

    #[test]
    fn a_damaged_secret_is_refused() {
        assert_eq!(open("dpapi:zz"), None);
        assert_eq!(open("dpapi:0011"), None);
    }
}

# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Report them privately through
[GitHub's private vulnerability reporting](https://github.com/RDEsley/Sippy/security/advisories/new).
You'll get an answer within a few days.

## How releases are protected

- Only builds from this repository's release workflow are published. Each installer ships with
  `SHA256SUMS.txt` and a [build provenance attestation](https://github.com/RDEsley/Sippy/attestations).
- Installed apps only accept updates signed with the project's private key, which lives in the
  repository's secrets and never leaves GitHub Actions.
- `main` can't be force-pushed or deleted, and published version tags can't be moved or removed.

## Supported versions

Only the latest release gets fixes. Installed apps update themselves.
